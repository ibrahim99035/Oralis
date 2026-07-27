-- ============================================================
-- ORALIS / DentalViz 3D — Full Database Setup
-- Run this in Supabase Dashboard → SQL Editor on a fresh project
-- ============================================================

-- ============ MIGRATION 1: Core schema ============

-- Role enum
CREATE TYPE public.app_role AS ENUM ('admin', 'dentist', 'assistant');

-- DENTISTS (profile table, id == auth.users.id)
CREATE TABLE public.dentists (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT NOT NULL,
  full_name TEXT NOT NULL,
  role public.app_role NOT NULL DEFAULT 'dentist',
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.dentists TO authenticated;
GRANT ALL ON public.dentists TO service_role;
ALTER TABLE public.dentists ENABLE ROW LEVEL SECURITY;

-- Security definer helpers (avoid RLS recursion)
CREATE OR REPLACE FUNCTION public.has_role(_user_id UUID, _role public.app_role)
RETURNS BOOLEAN LANGUAGE SQL STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.dentists WHERE id = _user_id AND role = _role AND is_active = true);
$$;

CREATE OR REPLACE FUNCTION public.current_role()
RETURNS public.app_role LANGUAGE SQL STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT role FROM public.dentists WHERE id = auth.uid() AND is_active = true;
$$;

-- Dentists policies
CREATE POLICY "dentists_select_self_or_admin" ON public.dentists FOR SELECT TO authenticated
  USING (id = auth.uid() OR public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'assistant') OR public.has_role(auth.uid(), 'dentist'));
CREATE POLICY "dentists_insert_admin" ON public.dentists FOR INSERT TO authenticated
  WITH CHECK (public.has_role(auth.uid(), 'admin') OR id = auth.uid());
CREATE POLICY "dentists_update_admin_or_self" ON public.dentists FOR UPDATE TO authenticated
  USING (public.has_role(auth.uid(), 'admin') OR id = auth.uid())
  WITH CHECK (public.has_role(auth.uid(), 'admin') OR id = auth.uid());
CREATE POLICY "dentists_delete_admin" ON public.dentists FOR DELETE TO authenticated
  USING (public.has_role(auth.uid(), 'admin'));

-- Auto-create dentist row on new auth user
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  INSERT INTO public.dentists (id, email, full_name, role)
  VALUES (
    NEW.id,
    NEW.email,
    COALESCE(NEW.raw_user_meta_data->>'full_name', NEW.email),
    COALESCE((NEW.raw_user_meta_data->>'role')::public.app_role, 'dentist')
  );
  RETURN NEW;
END; $$;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- PATIENTS
CREATE TABLE public.patients (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  full_name TEXT NOT NULL,
  phone TEXT,
  dob DATE,
  sex TEXT,
  medical_alerts TEXT,
  referral_source TEXT,
  dentist_id UUID NOT NULL REFERENCES public.dentists(id) ON DELETE RESTRICT,
  is_archived BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.patients TO authenticated;
GRANT ALL ON public.patients TO service_role;
ALTER TABLE public.patients ENABLE ROW LEVEL SECURITY;

CREATE POLICY "patients_select" ON public.patients FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'assistant') OR dentist_id = auth.uid());
CREATE POLICY "patients_insert" ON public.patients FOR INSERT TO authenticated
  WITH CHECK (public.has_role(auth.uid(), 'admin') OR (public.has_role(auth.uid(), 'dentist') AND dentist_id = auth.uid()));
CREATE POLICY "patients_update" ON public.patients FOR UPDATE TO authenticated
  USING (public.has_role(auth.uid(), 'admin') OR dentist_id = auth.uid())
  WITH CHECK (public.has_role(auth.uid(), 'admin') OR dentist_id = auth.uid());
CREATE POLICY "patients_delete" ON public.patients FOR DELETE TO authenticated
  USING (public.has_role(auth.uid(), 'admin'));

-- TEETH (includes shade, surfaces_affected, mobility_grade)
CREATE TABLE public.teeth (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  patient_id UUID NOT NULL REFERENCES public.patients(id) ON DELETE CASCADE,
  fdi_number INT NOT NULL,
  condition TEXT NOT NULL DEFAULT 'healthy',
  severity INT NOT NULL DEFAULT 0,
  shade TEXT,
  surfaces_affected TEXT[] NOT NULL DEFAULT '{}',
  mobility_grade INT DEFAULT 0,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (patient_id, fdi_number)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.teeth TO authenticated;
GRANT ALL ON public.teeth TO service_role;
ALTER TABLE public.teeth ENABLE ROW LEVEL SECURITY;

CREATE POLICY "teeth_select" ON public.teeth FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'assistant')
         OR EXISTS (SELECT 1 FROM public.patients p WHERE p.id = teeth.patient_id AND p.dentist_id = auth.uid()));
CREATE POLICY "teeth_insert" ON public.teeth FOR INSERT TO authenticated
  WITH CHECK (public.has_role(auth.uid(), 'admin')
              OR EXISTS (SELECT 1 FROM public.patients p WHERE p.id = teeth.patient_id AND p.dentist_id = auth.uid()));
CREATE POLICY "teeth_update" ON public.teeth FOR UPDATE TO authenticated
  USING (public.has_role(auth.uid(), 'admin')
         OR EXISTS (SELECT 1 FROM public.patients p WHERE p.id = teeth.patient_id AND p.dentist_id = auth.uid()))
  WITH CHECK (public.has_role(auth.uid(), 'admin')
              OR EXISTS (SELECT 1 FROM public.patients p WHERE p.id = teeth.patient_id AND p.dentist_id = auth.uid()));
CREATE POLICY "teeth_delete" ON public.teeth FOR DELETE TO authenticated
  USING (public.has_role(auth.uid(), 'admin'));

-- VISITS
CREATE TABLE public.visits (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  patient_id UUID NOT NULL REFERENCES public.patients(id) ON DELETE CASCADE,
  dentist_id UUID NOT NULL REFERENCES public.dentists(id) ON DELETE RESTRICT,
  chief_complaint TEXT,
  status TEXT NOT NULL DEFAULT 'open',
  opened_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  closed_at TIMESTAMPTZ
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.visits TO authenticated;
GRANT ALL ON public.visits TO service_role;
ALTER TABLE public.visits ENABLE ROW LEVEL SECURITY;

CREATE POLICY "visits_select" ON public.visits FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'assistant') OR dentist_id = auth.uid()
         OR EXISTS (SELECT 1 FROM public.patients p WHERE p.id = visits.patient_id AND p.dentist_id = auth.uid()));
CREATE POLICY "visits_insert" ON public.visits FOR INSERT TO authenticated
  WITH CHECK (public.has_role(auth.uid(), 'admin')
              OR (public.has_role(auth.uid(), 'dentist') AND dentist_id = auth.uid()));
CREATE POLICY "visits_update" ON public.visits FOR UPDATE TO authenticated
  USING (public.has_role(auth.uid(), 'admin') OR dentist_id = auth.uid())
  WITH CHECK (public.has_role(auth.uid(), 'admin') OR dentist_id = auth.uid());
CREATE POLICY "visits_delete" ON public.visits FOR DELETE TO authenticated
  USING (public.has_role(auth.uid(), 'admin'));

-- TREATMENTS
CREATE TABLE public.treatments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tooth_id UUID NOT NULL REFERENCES public.teeth(id) ON DELETE CASCADE,
  visit_id UUID NOT NULL REFERENCES public.visits(id) ON DELETE CASCADE,
  type TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'planned',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.treatments TO authenticated;
GRANT ALL ON public.treatments TO service_role;
ALTER TABLE public.treatments ENABLE ROW LEVEL SECURITY;

CREATE POLICY "treatments_select" ON public.treatments FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'assistant')
         OR EXISTS (
           SELECT 1 FROM public.visits v JOIN public.patients p ON p.id = v.patient_id
           WHERE v.id = treatments.visit_id AND (v.dentist_id = auth.uid() OR p.dentist_id = auth.uid())
         ));
CREATE POLICY "treatments_insert" ON public.treatments FOR INSERT TO authenticated
  WITH CHECK (public.has_role(auth.uid(), 'admin')
              OR (public.has_role(auth.uid(), 'dentist') AND EXISTS (
                SELECT 1 FROM public.visits v WHERE v.id = treatments.visit_id AND v.dentist_id = auth.uid()
              )));
CREATE POLICY "treatments_update" ON public.treatments FOR UPDATE TO authenticated
  USING (public.has_role(auth.uid(), 'admin')
         OR (public.has_role(auth.uid(), 'dentist') AND EXISTS (
           SELECT 1 FROM public.visits v WHERE v.id = treatments.visit_id AND v.dentist_id = auth.uid()
         )))
  WITH CHECK (public.has_role(auth.uid(), 'admin')
              OR (public.has_role(auth.uid(), 'dentist') AND EXISTS (
                SELECT 1 FROM public.visits v WHERE v.id = treatments.visit_id AND v.dentist_id = auth.uid()
              )));
CREATE POLICY "treatments_delete" ON public.treatments FOR DELETE TO authenticated
  USING (public.has_role(auth.uid(), 'admin'));

-- TOOTH NOTES (append-only)
CREATE TABLE public.tooth_notes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tooth_id UUID NOT NULL REFERENCES public.teeth(id) ON DELETE CASCADE,
  visit_id UUID REFERENCES public.visits(id) ON DELETE SET NULL,
  author_id UUID NOT NULL REFERENCES public.dentists(id) ON DELETE RESTRICT,
  content TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT ON public.tooth_notes TO authenticated;
GRANT ALL ON public.tooth_notes TO service_role;
ALTER TABLE public.tooth_notes ENABLE ROW LEVEL SECURITY;

CREATE POLICY "tooth_notes_select" ON public.tooth_notes FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'assistant')
         OR EXISTS (
           SELECT 1 FROM public.teeth t JOIN public.patients p ON p.id = t.patient_id
           WHERE t.id = tooth_notes.tooth_id AND p.dentist_id = auth.uid()
         ));
CREATE POLICY "tooth_notes_insert" ON public.tooth_notes FOR INSERT TO authenticated
  WITH CHECK (author_id = auth.uid() AND (
    public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'assistant') OR public.has_role(auth.uid(), 'dentist')
  ));
-- No UPDATE/DELETE policies → blocked by RLS (append-only)

-- Auto-create 32 teeth on patient insert
CREATE OR REPLACE FUNCTION public.create_default_teeth()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  quadrant INT;
  position INT;
BEGIN
  FOR quadrant IN 1..4 LOOP
    FOR position IN 1..8 LOOP
      INSERT INTO public.teeth (patient_id, fdi_number, condition)
      VALUES (NEW.id, quadrant * 10 + position, 'healthy');
    END LOOP;
  END LOOP;
  RETURN NEW;
END; $$;
CREATE TRIGGER patients_create_default_teeth
  AFTER INSERT ON public.patients
  FOR EACH ROW EXECUTE FUNCTION public.create_default_teeth();

-- updated_at triggers
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER LANGUAGE plpgsql SET search_path = public AS $$
BEGIN NEW.updated_at = now(); RETURN NEW; END; $$;
CREATE TRIGGER teeth_set_updated_at BEFORE UPDATE ON public.teeth
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER treatments_set_updated_at BEFORE UPDATE ON public.treatments
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ============ MIGRATION 2: Lock down trigger functions ============

-- Trigger-only functions: revoke from all roles (triggers run as table owner anyway)
REVOKE ALL ON FUNCTION public.handle_new_user() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.create_default_teeth() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.set_updated_at() FROM PUBLIC, anon, authenticated;

-- RLS helpers: only authenticated needs them (used inside policies)
REVOKE ALL ON FUNCTION public.has_role(UUID, public.app_role) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.current_role() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.has_role(UUID, public.app_role) TO authenticated;
GRANT EXECUTE ON FUNCTION public.current_role() TO authenticated;

-- ============ MIGRATION 3: Condition history + visit guard ============

CREATE TABLE public.tooth_condition_history (
    id uuid NOT NULL DEFAULT gen_random_uuid(),
    tooth_id uuid NOT NULL REFERENCES public.teeth(id) ON DELETE CASCADE,
    visit_id uuid NOT NULL REFERENCES public.visits(id) ON DELETE CASCADE,
    changed_by uuid NOT NULL REFERENCES public.dentists(id) ON DELETE CASCADE,
    condition text,
    severity integer,
    shade text,
    surfaces_affected text[],
    mobility_grade integer,
    changed_at timestamp with time zone NOT NULL DEFAULT timezone('utc'::text, now()),
    CONSTRAINT tooth_condition_history_pkey PRIMARY KEY (id)
);

ALTER TABLE public.tooth_condition_history ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Dentists can view history" ON public.tooth_condition_history
    FOR SELECT USING (
        has_role(auth.uid(), 'admin') OR
        has_role(auth.uid(), 'assistant') OR
        (has_role(auth.uid(), 'dentist') AND EXISTS (
            SELECT 1 FROM public.teeth t
            JOIN public.patients p ON t.patient_id = p.id
            WHERE t.id = tooth_condition_history.tooth_id AND p.dentist_id = auth.uid()
        ))
    );

CREATE POLICY "Dentists can insert history" ON public.tooth_condition_history
    FOR INSERT WITH CHECK (
        has_role(auth.uid(), 'admin') OR
        (has_role(auth.uid(), 'dentist') AND EXISTS (
            SELECT 1 FROM public.teeth t
            JOIN public.patients p ON t.patient_id = p.id
            WHERE t.id = tooth_condition_history.tooth_id AND p.dentist_id = auth.uid()
        ))
    );

GRANT SELECT, INSERT ON public.tooth_condition_history TO authenticated;
GRANT ALL ON public.tooth_condition_history TO service_role;

-- Only one open visit per patient at a time
CREATE UNIQUE INDEX single_open_visit_per_patient 
    ON public.visits (patient_id) 
    WHERE status = 'open';

-- ============ MIGRATION 4: Multi-Tenancy (Clinics & Clinic Members) ============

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

ALTER TABLE public.patients ADD COLUMN IF NOT EXISTS clinic_id UUID REFERENCES public.clinics(id) ON DELETE CASCADE;
ALTER TABLE public.visits ADD COLUMN IF NOT EXISTS clinic_id UUID REFERENCES public.clinics(id) ON DELETE CASCADE;
ALTER TABLE public.documents ADD COLUMN IF NOT EXISTS clinic_id UUID REFERENCES public.clinics(id) ON DELETE CASCADE;
ALTER TABLE public.audit_logs ADD COLUMN IF NOT EXISTS clinic_id UUID REFERENCES public.clinics(id) ON DELETE CASCADE;

CREATE OR REPLACE FUNCTION public.is_clinic_member(_user_id UUID, _clinic_id UUID)
RETURNS BOOLEAN LANGUAGE SQL STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.clinic_members
    WHERE user_id = _user_id AND clinic_id = _clinic_id AND is_active = true
  );
$$;

CREATE OR REPLACE FUNCTION public.has_clinic_role(_user_id UUID, _clinic_id UUID, _role public.app_role)
RETURNS BOOLEAN LANGUAGE SQL STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.clinic_members
    WHERE user_id = _user_id AND clinic_id = _clinic_id AND role = _role AND is_active = true
  );
$$;

