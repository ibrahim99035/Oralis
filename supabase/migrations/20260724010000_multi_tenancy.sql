-- ============================================================
-- MULTI-TENANCY MIGRATION (Phase 1A)
-- ============================================================

-- 1. Create CLINICS table
CREATE TABLE IF NOT EXISTS public.clinics (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  plan_tier TEXT NOT NULL DEFAULT 'trial',
  subscription_status TEXT NOT NULL DEFAULT 'active',
  trial_ends_at TIMESTAMPTZ NOT NULL DEFAULT (now() + interval '14 days'),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.clinics TO authenticated;
GRANT ALL ON public.clinics TO service_role;
ALTER TABLE public.clinics ENABLE ROW LEVEL SECURITY;

-- 2. Create CLINIC_MEMBERS table
CREATE TABLE IF NOT EXISTS public.clinic_members (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  clinic_id UUID NOT NULL REFERENCES public.clinics(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES public.dentists(id) ON DELETE CASCADE,
  role public.app_role NOT NULL DEFAULT 'dentist',
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (clinic_id, user_id)
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.clinic_members TO authenticated;
GRANT ALL ON public.clinic_members TO service_role;
ALTER TABLE public.clinic_members ENABLE ROW LEVEL SECURITY;

-- 3. Add clinic_id to patients, visits, documents, audit_logs
ALTER TABLE public.patients ADD COLUMN IF NOT EXISTS clinic_id UUID REFERENCES public.clinics(id) ON DELETE CASCADE;
ALTER TABLE public.visits ADD COLUMN IF NOT EXISTS clinic_id UUID REFERENCES public.clinics(id) ON DELETE CASCADE;
ALTER TABLE public.documents ADD COLUMN IF NOT EXISTS clinic_id UUID REFERENCES public.clinics(id) ON DELETE CASCADE;
ALTER TABLE public.audit_logs ADD COLUMN IF NOT EXISTS clinic_id UUID REFERENCES public.clinics(id) ON DELETE CASCADE;

-- 4. Default Clinic Backfill for existing data (if any)
DO $$
DECLARE
  default_clinic_id UUID;
  dentist_rec RECORD;
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.clinics LIMIT 1) THEN
    INSERT INTO public.clinics (name, plan_tier, subscription_status)
    VALUES ('Default Clinic', 'enterprise', 'active')
    RETURNING id INTO default_clinic_id;

    FOR dentist_rec IN SELECT id, role FROM public.dentists LOOP
      INSERT INTO public.clinic_members (clinic_id, user_id, role)
      VALUES (default_clinic_id, dentist_rec.id, dentist_rec.role)
      ON CONFLICT DO NOTHING;
    END LOOP;

    UPDATE public.patients SET clinic_id = default_clinic_id WHERE clinic_id IS NULL;
    UPDATE public.visits SET clinic_id = default_clinic_id WHERE clinic_id IS NULL;
    UPDATE public.documents SET clinic_id = default_clinic_id WHERE clinic_id IS NULL;
    UPDATE public.audit_logs SET clinic_id = default_clinic_id WHERE clinic_id IS NULL;
  END IF;
END $$;

-- 5. Tenancy helper functions
CREATE OR REPLACE FUNCTION public.is_clinic_member(_user_id UUID, _clinic_id UUID)
RETURNS BOOLEAN LANGUAGE SQL STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.clinic_members
    WHERE user_id = _user_id AND clinic_id = _clinic_id AND is_active = true
  );
$$;

CREATE OR REPLACE FUNCTION public.get_user_clinic_ids(_user_id UUID)
RETURNS SETOF UUID LANGUAGE SQL STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT clinic_id FROM public.clinic_members WHERE user_id = _user_id AND is_active = true;
$$;

CREATE OR REPLACE FUNCTION public.has_clinic_role(_user_id UUID, _clinic_id UUID, _role public.app_role)
RETURNS BOOLEAN LANGUAGE SQL STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.clinic_members
    WHERE user_id = _user_id AND clinic_id = _clinic_id AND role = _role AND is_active = true
  );
$$;

REVOKE ALL ON FUNCTION public.is_clinic_member(UUID, UUID) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.get_user_clinic_ids(UUID) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.has_clinic_role(UUID, UUID, public.app_role) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_clinic_member(UUID, UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_user_clinic_ids(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.has_clinic_role(UUID, UUID, public.app_role) TO authenticated;

-- 6. RLS Policies for Clinics & Clinic Members
DROP POLICY IF EXISTS "clinics_select_members" ON public.clinics;
CREATE POLICY "clinics_select_members" ON public.clinics FOR SELECT TO authenticated
  USING (public.is_clinic_member(auth.uid(), id));

DROP POLICY IF EXISTS "clinics_insert_authenticated" ON public.clinics;
CREATE POLICY "clinics_insert_authenticated" ON public.clinics FOR INSERT TO authenticated
  WITH CHECK (true);

DROP POLICY IF EXISTS "clinics_update_owner" ON public.clinics;
CREATE POLICY "clinics_update_owner" ON public.clinics FOR UPDATE TO authenticated
  USING (public.has_clinic_role(auth.uid(), id, 'admin'))
  WITH CHECK (public.has_clinic_role(auth.uid(), id, 'admin'));

DROP POLICY IF EXISTS "clinic_members_select" ON public.clinic_members;
CREATE POLICY "clinic_members_select" ON public.clinic_members FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR public.is_clinic_member(auth.uid(), clinic_id));

DROP POLICY IF EXISTS "clinic_members_insert" ON public.clinic_members;
CREATE POLICY "clinic_members_insert" ON public.clinic_members FOR INSERT TO authenticated
  WITH CHECK (user_id = auth.uid() OR public.has_clinic_role(auth.uid(), clinic_id, 'admin'));

DROP POLICY IF EXISTS "clinic_members_update" ON public.clinic_members;
CREATE POLICY "clinic_members_update" ON public.clinic_members FOR UPDATE TO authenticated
  USING (public.has_clinic_role(auth.uid(), clinic_id, 'admin'))
  WITH CHECK (public.has_clinic_role(auth.uid(), clinic_id, 'admin'));

-- 7. Update RLS Policies for PATIENTS
DROP POLICY IF EXISTS "patients_select" ON public.patients;
DROP POLICY IF EXISTS "patients_insert" ON public.patients;
DROP POLICY IF EXISTS "patients_update" ON public.patients;
DROP POLICY IF EXISTS "patients_delete" ON public.patients;

CREATE POLICY "patients_select" ON public.patients FOR SELECT TO authenticated
  USING (public.is_clinic_member(auth.uid(), clinic_id));

CREATE POLICY "patients_insert" ON public.patients FOR INSERT TO authenticated
  WITH CHECK (public.is_clinic_member(auth.uid(), clinic_id) AND (
    public.has_clinic_role(auth.uid(), clinic_id, 'admin') OR
    public.has_clinic_role(auth.uid(), clinic_id, 'dentist') OR
    dentist_id = auth.uid()
  ));

CREATE POLICY "patients_update" ON public.patients FOR UPDATE TO authenticated
  USING (public.is_clinic_member(auth.uid(), clinic_id) AND (
    public.has_clinic_role(auth.uid(), clinic_id, 'admin') OR dentist_id = auth.uid()
  ))
  WITH CHECK (public.is_clinic_member(auth.uid(), clinic_id) AND (
    public.has_clinic_role(auth.uid(), clinic_id, 'admin') OR dentist_id = auth.uid()
  ));

CREATE POLICY "patients_delete" ON public.patients FOR DELETE TO authenticated
  USING (public.is_clinic_member(auth.uid(), clinic_id) AND public.has_clinic_role(auth.uid(), clinic_id, 'admin'));

-- 8. Update RLS Policies for TEETH (transitive check via patient's clinic_id)
DROP POLICY IF EXISTS "teeth_select" ON public.teeth;
DROP POLICY IF EXISTS "teeth_insert" ON public.teeth;
DROP POLICY IF EXISTS "teeth_update" ON public.teeth;
DROP POLICY IF EXISTS "teeth_delete" ON public.teeth;

CREATE POLICY "teeth_select" ON public.teeth FOR SELECT TO authenticated
  USING (EXISTS (
    SELECT 1 FROM public.patients p WHERE p.id = teeth.patient_id AND public.is_clinic_member(auth.uid(), p.clinic_id)
  ));

CREATE POLICY "teeth_insert" ON public.teeth FOR INSERT TO authenticated
  WITH CHECK (EXISTS (
    SELECT 1 FROM public.patients p WHERE p.id = teeth.patient_id AND public.is_clinic_member(auth.uid(), p.clinic_id)
  ));

CREATE POLICY "teeth_update" ON public.teeth FOR UPDATE TO authenticated
  USING (EXISTS (
    SELECT 1 FROM public.patients p WHERE p.id = teeth.patient_id AND public.is_clinic_member(auth.uid(), p.clinic_id) AND (
      public.has_clinic_role(auth.uid(), p.clinic_id, 'admin') OR p.dentist_id = auth.uid() OR public.has_clinic_role(auth.uid(), p.clinic_id, 'dentist')
    )
  ))
  WITH CHECK (EXISTS (
    SELECT 1 FROM public.patients p WHERE p.id = teeth.patient_id AND public.is_clinic_member(auth.uid(), p.clinic_id) AND (
      public.has_clinic_role(auth.uid(), p.clinic_id, 'admin') OR p.dentist_id = auth.uid() OR public.has_clinic_role(auth.uid(), p.clinic_id, 'dentist')
    )
  ));

CREATE POLICY "teeth_delete" ON public.teeth FOR DELETE TO authenticated
  USING (EXISTS (
    SELECT 1 FROM public.patients p WHERE p.id = teeth.patient_id AND public.is_clinic_member(auth.uid(), p.clinic_id) AND public.has_clinic_role(auth.uid(), p.clinic_id, 'admin')
  ));

-- 9. Update RLS Policies for VISITS
DROP POLICY IF EXISTS "visits_select" ON public.visits;
DROP POLICY IF EXISTS "visits_insert" ON public.visits;
DROP POLICY IF EXISTS "visits_update" ON public.visits;
DROP POLICY IF EXISTS "visits_delete" ON public.visits;

CREATE POLICY "visits_select" ON public.visits FOR SELECT TO authenticated
  USING (public.is_clinic_member(auth.uid(), clinic_id));

CREATE POLICY "visits_insert" ON public.visits FOR INSERT TO authenticated
  WITH CHECK (public.is_clinic_member(auth.uid(), clinic_id) AND (
    public.has_clinic_role(auth.uid(), clinic_id, 'admin') OR
    (public.has_clinic_role(auth.uid(), clinic_id, 'dentist') AND dentist_id = auth.uid())
  ));

CREATE POLICY "visits_update" ON public.visits FOR UPDATE TO authenticated
  USING (public.is_clinic_member(auth.uid(), clinic_id) AND (
    public.has_clinic_role(auth.uid(), clinic_id, 'admin') OR dentist_id = auth.uid()
  ))
  WITH CHECK (public.is_clinic_member(auth.uid(), clinic_id) AND (
    public.has_clinic_role(auth.uid(), clinic_id, 'admin') OR dentist_id = auth.uid()
  ));

CREATE POLICY "visits_delete" ON public.visits FOR DELETE TO authenticated
  USING (public.is_clinic_member(auth.uid(), clinic_id) AND public.has_clinic_role(auth.uid(), clinic_id, 'admin'));

-- 10. Update RLS Policies for TREATMENTS (transitive check via visit's clinic_id)
DROP POLICY IF EXISTS "treatments_select" ON public.treatments;
DROP POLICY IF EXISTS "treatments_insert" ON public.treatments;
DROP POLICY IF EXISTS "treatments_update" ON public.treatments;
DROP POLICY IF EXISTS "treatments_delete" ON public.treatments;

CREATE POLICY "treatments_select" ON public.treatments FOR SELECT TO authenticated
  USING (EXISTS (
    SELECT 1 FROM public.visits v WHERE v.id = treatments.visit_id AND public.is_clinic_member(auth.uid(), v.clinic_id)
  ));

CREATE POLICY "treatments_insert" ON public.treatments FOR INSERT TO authenticated
  WITH CHECK (EXISTS (
    SELECT 1 FROM public.visits v WHERE v.id = treatments.visit_id AND public.is_clinic_member(auth.uid(), v.clinic_id) AND (
      public.has_clinic_role(auth.uid(), v.clinic_id, 'admin') OR v.dentist_id = auth.uid() OR public.has_clinic_role(auth.uid(), v.clinic_id, 'dentist')
    )
  ));

CREATE POLICY "treatments_update" ON public.treatments FOR UPDATE TO authenticated
  USING (EXISTS (
    SELECT 1 FROM public.visits v WHERE v.id = treatments.visit_id AND public.is_clinic_member(auth.uid(), v.clinic_id) AND (
      public.has_clinic_role(auth.uid(), v.clinic_id, 'admin') OR v.dentist_id = auth.uid() OR public.has_clinic_role(auth.uid(), v.clinic_id, 'dentist')
    )
  ))
  WITH CHECK (EXISTS (
    SELECT 1 FROM public.visits v WHERE v.id = treatments.visit_id AND public.is_clinic_member(auth.uid(), v.clinic_id) AND (
      public.has_clinic_role(auth.uid(), v.clinic_id, 'admin') OR v.dentist_id = auth.uid() OR public.has_clinic_role(auth.uid(), v.clinic_id, 'dentist')
    )
  ));

CREATE POLICY "treatments_delete" ON public.treatments FOR DELETE TO authenticated
  USING (EXISTS (
    SELECT 1 FROM public.visits v WHERE v.id = treatments.visit_id AND public.is_clinic_member(auth.uid(), v.clinic_id) AND public.has_clinic_role(auth.uid(), v.clinic_id, 'admin')
  ));

-- 11. Update RLS Policies for TOOTH NOTES (append-only)
DROP POLICY IF EXISTS "tooth_notes_select" ON public.tooth_notes;
DROP POLICY IF EXISTS "tooth_notes_insert" ON public.tooth_notes;

CREATE POLICY "tooth_notes_select" ON public.tooth_notes FOR SELECT TO authenticated
  USING (EXISTS (
    SELECT 1 FROM public.teeth t JOIN public.patients p ON p.id = t.patient_id WHERE t.id = tooth_notes.tooth_id AND public.is_clinic_member(auth.uid(), p.clinic_id)
  ));

CREATE POLICY "tooth_notes_insert" ON public.tooth_notes FOR INSERT TO authenticated
  WITH CHECK (author_id = auth.uid() AND EXISTS (
    SELECT 1 FROM public.teeth t JOIN public.patients p ON p.id = t.patient_id WHERE t.id = tooth_notes.tooth_id AND public.is_clinic_member(auth.uid(), p.clinic_id)
  ));

-- 12. Update RLS Policies for TOOTH CONDITION HISTORY
DROP POLICY IF EXISTS "Dentists can view history" ON public.tooth_condition_history;
DROP POLICY IF EXISTS "Dentists can insert history" ON public.tooth_condition_history;

CREATE POLICY "tooth_condition_history_select" ON public.tooth_condition_history FOR SELECT TO authenticated
  USING (EXISTS (
    SELECT 1 FROM public.teeth t JOIN public.patients p ON t.patient_id = p.id WHERE t.id = tooth_condition_history.tooth_id AND public.is_clinic_member(auth.uid(), p.clinic_id)
  ));

CREATE POLICY "tooth_condition_history_insert" ON public.tooth_condition_history FOR INSERT TO authenticated
  WITH CHECK (changed_by = auth.uid() AND EXISTS (
    SELECT 1 FROM public.teeth t JOIN public.patients p ON t.patient_id = p.id WHERE t.id = tooth_condition_history.tooth_id AND public.is_clinic_member(auth.uid(), p.clinic_id)
  ));

-- 13. Update RLS Policies for DOCUMENTS
DROP POLICY IF EXISTS "select_documents" ON public.documents;
DROP POLICY IF EXISTS "insert_documents" ON public.documents;
DROP POLICY IF EXISTS "delete_documents" ON public.documents;

CREATE POLICY "select_documents" ON public.documents FOR SELECT TO authenticated
  USING (public.is_clinic_member(auth.uid(), clinic_id));

CREATE POLICY "insert_documents" ON public.documents FOR INSERT TO authenticated
  WITH CHECK (public.is_clinic_member(auth.uid(), clinic_id));

CREATE POLICY "delete_documents" ON public.documents FOR DELETE TO authenticated
  USING (public.is_clinic_member(auth.uid(), clinic_id) AND (
    uploaded_by = auth.uid() OR public.has_clinic_role(auth.uid(), clinic_id, 'admin')
  ));

-- 14. Update RLS Policies for AUDIT LOGS
DROP POLICY IF EXISTS "select_audit_logs" ON public.audit_logs;
CREATE POLICY "select_audit_logs" ON public.audit_logs FOR SELECT TO authenticated
  USING (public.is_clinic_member(auth.uid(), clinic_id) AND public.has_clinic_role(auth.uid(), clinic_id, 'admin'));

-- 15. Update Storage policies for patient-documents bucket
DROP POLICY IF EXISTS "Dentists can read their patient documents" ON storage.objects;
DROP POLICY IF EXISTS "Dentists can upload patient documents" ON storage.objects;
DROP POLICY IF EXISTS "Owner or admin can delete documents" ON storage.objects;
DROP POLICY IF EXISTS "Clinic members can read patient documents" ON storage.objects;
DROP POLICY IF EXISTS "Clinic members can upload patient documents" ON storage.objects;
DROP POLICY IF EXISTS "Clinic members can delete patient documents" ON storage.objects;

CREATE POLICY "Clinic members can read patient documents" ON storage.objects FOR SELECT TO authenticated
  USING (bucket_id = 'patient-documents' AND EXISTS (
    SELECT 1 FROM public.patients p WHERE p.id = public.get_patient_id_from_path(name) AND public.is_clinic_member(auth.uid(), p.clinic_id)
  ));

CREATE POLICY "Clinic members can upload patient documents" ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'patient-documents' AND EXISTS (
    SELECT 1 FROM public.patients p WHERE p.id = public.get_patient_id_from_path(name) AND public.is_clinic_member(auth.uid(), p.clinic_id)
  ));

CREATE POLICY "Clinic members can delete patient documents" ON storage.objects FOR DELETE TO authenticated
  USING (bucket_id = 'patient-documents' AND EXISTS (
    SELECT 1 FROM public.patients p WHERE p.id = public.get_patient_id_from_path(name) AND public.is_clinic_member(auth.uid(), p.clinic_id) AND (
      owner = auth.uid() OR public.has_clinic_role(auth.uid(), p.clinic_id, 'admin')
    )
  ));
