-- ============================================================
-- DOCUMENTS, AUDIT LOGS, AND DEACTIVATION ENFORCEMENT
-- ============================================================

-- Helper to extract patient_id from storage path (first folder name)
CREATE OR REPLACE FUNCTION public.get_patient_id_from_path(path text)
RETURNS uuid LANGUAGE plpgsql AS $$
BEGIN
  RETURN split_part(path, '/', 1)::uuid;
EXCEPTION WHEN OTHERS THEN
  RETURN NULL;
END;
$$;

-- Create storage bucket if not exists
INSERT INTO storage.buckets (id, name, public) 
VALUES ('patient-documents', 'patient-documents', false)
ON CONFLICT (id) DO NOTHING;

-- Storage policies for the bucket
CREATE POLICY "Dentists can read their patient documents" ON storage.objects
    FOR SELECT TO authenticated
    USING (
        bucket_id = 'patient-documents' AND (
            public.has_role(auth.uid(), 'admin') OR
            public.has_role(auth.uid(), 'assistant') OR
            (public.has_role(auth.uid(), 'dentist') AND EXISTS (
                SELECT 1 FROM public.patients p
                WHERE p.id = public.get_patient_id_from_path(name) AND p.dentist_id = auth.uid()
            ))
        )
    );

CREATE POLICY "Dentists can upload patient documents" ON storage.objects
    FOR INSERT TO authenticated
    WITH CHECK (
        bucket_id = 'patient-documents' AND (
            public.has_role(auth.uid(), 'admin') OR
            (public.has_role(auth.uid(), 'dentist') AND EXISTS (
                SELECT 1 FROM public.patients p
                WHERE p.id = public.get_patient_id_from_path(name) AND p.dentist_id = auth.uid()
            ))
        )
    );

CREATE POLICY "Owner or admin can delete documents" ON storage.objects
    FOR DELETE TO authenticated
    USING (
        bucket_id = 'patient-documents' AND (
            public.has_role(auth.uid(), 'admin') OR
            (public.has_role(auth.uid(), 'dentist') AND owner = auth.uid() AND EXISTS (
                SELECT 1 FROM public.patients p
                WHERE p.id = public.get_patient_id_from_path(name) AND p.dentist_id = auth.uid()
            ))
        )
    );

-- Documents table
CREATE TABLE public.documents (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    patient_id UUID NOT NULL REFERENCES public.patients(id) ON DELETE CASCADE,
    tooth_id UUID REFERENCES public.teeth(id) ON DELETE CASCADE,
    uploaded_by UUID NOT NULL REFERENCES public.dentists(id) ON DELETE RESTRICT,
    file_path TEXT NOT NULL,
    file_name TEXT NOT NULL,
    mime_type TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.documents ENABLE ROW LEVEL SECURITY;

CREATE POLICY "select_documents" ON public.documents
    FOR SELECT TO authenticated
    USING (
        public.has_role(auth.uid(), 'admin') OR
        public.has_role(auth.uid(), 'assistant') OR
        (public.has_role(auth.uid(), 'dentist') AND EXISTS (
            SELECT 1 FROM public.patients p
            WHERE p.id = documents.patient_id AND p.dentist_id = auth.uid()
        ))
    );

CREATE POLICY "insert_documents" ON public.documents
    FOR INSERT TO authenticated
    WITH CHECK (
        public.has_role(auth.uid(), 'admin') OR
        (public.has_role(auth.uid(), 'dentist') AND EXISTS (
            SELECT 1 FROM public.patients p
            WHERE p.id = documents.patient_id AND p.dentist_id = auth.uid()
        ))
    );

CREATE POLICY "delete_documents" ON public.documents
    FOR DELETE TO authenticated
    USING (
        public.has_role(auth.uid(), 'admin') OR
        (uploaded_by = auth.uid() AND EXISTS (
            SELECT 1 FROM public.patients p
            WHERE p.id = documents.patient_id AND p.dentist_id = auth.uid()
        ))
    );

GRANT SELECT, INSERT, DELETE ON public.documents TO authenticated;
GRANT ALL ON public.documents TO service_role;

-- Audit Logs table
CREATE TABLE public.audit_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    actor_id UUID REFERENCES public.dentists(id) ON DELETE SET NULL,
    action TEXT NOT NULL,
    entity_type TEXT NOT NULL,
    entity_id UUID NOT NULL,
    metadata JSONB DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "select_audit_logs" ON public.audit_logs
    FOR SELECT TO authenticated
    USING (
        public.has_role(auth.uid(), 'admin')
    );

GRANT SELECT ON public.audit_logs TO authenticated;
GRANT ALL ON public.audit_logs TO service_role;

-- Triggers for Audit Logs
-- 1. Patient updates & archives
CREATE OR REPLACE FUNCTION public.audit_patient_changes()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER AS $$
DECLARE
  meta jsonb;
BEGIN
  IF TG_OP = 'UPDATE' THEN
    meta = jsonb_build_object(
      'before', jsonb_build_object(
        'full_name', OLD.full_name,
        'phone', OLD.phone,
        'dob', OLD.dob,
        'sex', OLD.sex,
        'medical_alerts', OLD.medical_alerts,
        'referral_source', OLD.referral_source,
        'is_archived', OLD.is_archived
      ),
      'after', jsonb_build_object(
        'full_name', NEW.full_name,
        'phone', NEW.phone,
        'dob', NEW.dob,
        'sex', NEW.sex,
        'medical_alerts', NEW.medical_alerts,
        'referral_source', NEW.referral_source,
        'is_archived', NEW.is_archived
      )
    );
    INSERT INTO public.audit_logs (actor_id, action, entity_type, entity_id, metadata)
    VALUES (
      auth.uid(),
      CASE 
        WHEN OLD.is_archived = false AND NEW.is_archived = true THEN 'patient.archive'
        WHEN OLD.is_archived = true AND NEW.is_archived = false THEN 'patient.unarchive'
        ELSE 'patient.update'
      END,
      'patient',
      NEW.id,
      meta
    );
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER audit_patient_changes_trg
AFTER UPDATE ON public.patients
FOR EACH ROW EXECUTE FUNCTION public.audit_patient_changes();

-- 2. Patient creation
CREATE OR REPLACE FUNCTION public.audit_patient_creation()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER AS $$
BEGIN
  INSERT INTO public.audit_logs (actor_id, action, entity_type, entity_id, metadata)
  VALUES (
    auth.uid(),
    'patient.create',
    'patient',
    NEW.id,
    jsonb_build_object('full_name', NEW.full_name)
  );
  RETURN NEW;
END;
$$;

CREATE TRIGGER audit_patient_creation_trg
AFTER INSERT ON public.patients
FOR EACH ROW EXECUTE FUNCTION public.audit_patient_creation();

-- 3. Visit open/close
CREATE OR REPLACE FUNCTION public.audit_visit_changes()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER AS $$
BEGIN
  IF TG_OP = 'INSERT' AND NEW.status = 'open' THEN
    INSERT INTO public.audit_logs (actor_id, action, entity_type, entity_id, metadata)
    VALUES (
      auth.uid(),
      'visit.open',
      'visit',
      NEW.id,
      jsonb_build_object('patient_id', NEW.patient_id, 'chief_complaint', NEW.chief_complaint)
    );
  ELSIF TG_OP = 'UPDATE' AND OLD.status = 'open' AND NEW.status = 'closed' THEN
    INSERT INTO public.audit_logs (actor_id, action, entity_type, entity_id, metadata)
    VALUES (
      auth.uid(),
      'visit.close',
      'visit',
      NEW.id,
      jsonb_build_object('patient_id', NEW.patient_id, 'closed_at', NEW.closed_at)
    );
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER audit_visit_changes_trg
AFTER INSERT OR UPDATE ON public.visits
FOR EACH ROW EXECUTE FUNCTION public.audit_visit_changes();

-- 4. Treatment status change
CREATE OR REPLACE FUNCTION public.audit_treatment_changes()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER AS $$
BEGIN
  IF TG_OP = 'UPDATE' AND OLD.status IS DISTINCT FROM NEW.status THEN
    INSERT INTO public.audit_logs (actor_id, action, entity_type, entity_id, metadata)
    VALUES (
      auth.uid(),
      'treatment.status_change',
      'treatment',
      NEW.id,
      jsonb_build_object(
        'tooth_id', NEW.tooth_id,
        'visit_id', NEW.visit_id,
        'type', NEW.type,
        'before_status', OLD.status,
        'after_status', NEW.status
      )
    );
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER audit_treatment_changes_trg
AFTER UPDATE ON public.treatments
FOR EACH ROW EXECUTE FUNCTION public.audit_treatment_changes();

-- 5. Dentist deactivation/activation
CREATE OR REPLACE FUNCTION public.audit_dentist_changes()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER AS $$
BEGIN
  IF TG_OP = 'UPDATE' AND OLD.is_active = true AND NEW.is_active = false THEN
    INSERT INTO public.audit_logs (actor_id, action, entity_type, entity_id, metadata)
    VALUES (
      auth.uid(),
      'dentist.deactivate',
      'dentist',
      NEW.id,
      jsonb_build_object('email', NEW.email, 'full_name', NEW.full_name)
    );
  ELSIF TG_OP = 'UPDATE' AND OLD.is_active = false AND NEW.is_active = true THEN
    INSERT INTO public.audit_logs (actor_id, action, entity_type, entity_id, metadata)
    VALUES (
      auth.uid(),
      'dentist.activate',
      'dentist',
      NEW.id,
      jsonb_build_object('email', NEW.email, 'full_name', NEW.full_name)
    );
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER audit_dentist_changes_trg
AFTER UPDATE ON public.dentists
FOR EACH ROW EXECUTE FUNCTION public.audit_dentist_changes();

-- Deactivation Sync Trigger to ban/unban the user in auth.users
CREATE OR REPLACE FUNCTION public.sync_dentist_active_status()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER AS $$
BEGIN
  IF NEW.is_active = false THEN
    UPDATE auth.users 
    SET banned_until = '3000-01-01 00:00:00+00'::timestamptz 
    WHERE id = NEW.id;
  ELSE
    UPDATE auth.users 
    SET banned_until = NULL 
    WHERE id = NEW.id;
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER sync_dentist_active_status_trg
AFTER UPDATE OF is_active ON public.dentists
FOR EACH ROW EXECUTE FUNCTION public.sync_dentist_active_status();

-- View for condition stats, restricted to admins
CREATE OR REPLACE VIEW public.condition_stats AS
SELECT condition, COUNT(*) as count
FROM public.teeth
WHERE public.has_role(auth.uid(), 'admin')
GROUP BY condition
ORDER BY count DESC;

GRANT SELECT ON public.condition_stats TO authenticated;

