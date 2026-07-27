-- ============================================================
-- PHASE 4: CLINICAL DEPTH MIGRATION
-- ============================================================

-- 1. Create PERIO_CHARTS table (6-point probing & bleeding-on-probing)
CREATE TABLE IF NOT EXISTS public.perio_charts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  patient_id UUID NOT NULL REFERENCES public.patients(id) ON DELETE CASCADE,
  visit_id UUID NOT NULL REFERENCES public.visits(id) ON DELETE CASCADE,
  tooth_id UUID NOT NULL REFERENCES public.teeth(id) ON DELETE CASCADE,
  fdi_number INT NOT NULL,
  probing_depths INT[] NOT NULL DEFAULT '{3,3,3,3,3,3}', -- 6 points: MB, B, DB, ML, L, DL
  bleeding_on_probing BOOLEAN[] NOT NULL DEFAULT '{false,false,false,false,false,false}',
  recorded_by UUID NOT NULL REFERENCES public.dentists(id) ON DELETE RESTRICT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(visit_id, tooth_id)
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.perio_charts TO authenticated;
GRANT ALL ON public.perio_charts TO service_role;
ALTER TABLE public.perio_charts ENABLE ROW LEVEL SECURITY;

CREATE POLICY "perio_charts_select" ON public.perio_charts FOR SELECT TO authenticated
  USING (EXISTS (
    SELECT 1 FROM public.patients p WHERE p.id = perio_charts.patient_id AND public.is_clinic_member(auth.uid(), p.clinic_id)
  ));

CREATE POLICY "perio_charts_insert" ON public.perio_charts FOR INSERT TO authenticated
  WITH CHECK (EXISTS (
    SELECT 1 FROM public.patients p WHERE p.id = perio_charts.patient_id AND public.is_clinic_member(auth.uid(), p.clinic_id)
  ));

CREATE POLICY "perio_charts_update" ON public.perio_charts FOR UPDATE TO authenticated
  USING (EXISTS (
    SELECT 1 FROM public.patients p WHERE p.id = perio_charts.patient_id AND public.is_clinic_member(auth.uid(), p.clinic_id)
  ));

-- 2. Create CDT_CODES reference table
CREATE TABLE IF NOT EXISTS public.cdt_codes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code TEXT UNIQUE NOT NULL,
  description TEXT NOT NULL,
  category TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

GRANT SELECT ON public.cdt_codes TO authenticated;
GRANT ALL ON public.cdt_codes TO service_role;
ALTER TABLE public.cdt_codes ENABLE ROW LEVEL SECURITY;

CREATE POLICY "cdt_codes_read_all" ON public.cdt_codes FOR SELECT TO authenticated
  USING (true);

-- Seed standard CDT codes
INSERT INTO public.cdt_codes (code, description, category) VALUES
  ('D0120', 'Periodic oral evaluation - established patient', 'Diagnostic'),
  ('D0150', 'Comprehensive oral evaluation - new or established patient', 'Diagnostic'),
  ('D0210', 'Intraoral - comprehensive series of radiographic images', 'Diagnostic'),
  ('D1110', 'Prophylaxis - adult', 'Preventive'),
  ('D1206', 'Topical application of fluoride varnish', 'Preventive'),
  ('D2140', 'Amalgam - one surface, primary or permanent', 'Restorative'),
  ('D2391', 'Resin-based composite - one surface, posterior', 'Restorative'),
  ('D2750', 'Crown - porcelain fused to high noble metal', 'Restorative'),
  ('D3310', 'Endodontic therapy, anterior tooth', 'Endodontics'),
  ('D4210', 'Gingivectomy or gingivoplasty - four or more contiguous teeth', 'Periodontics'),
  ('D4341', 'Periodontal scaling and root planing - four or more teeth per quadrant', 'Periodontics'),
  ('D6010', 'Surgical placement of implant body: endosteal implant', 'Implants'),
  ('D7140', 'Extraction, erupted tooth or exposed root', 'Oral Surgery')
ON CONFLICT (code) DO NOTHING;

-- 3. Add CDT Code FK to TREATMENTS
ALTER TABLE public.treatments ADD COLUMN IF NOT EXISTS cdt_code_id UUID REFERENCES public.cdt_codes(id) ON DELETE SET NULL;

-- 4. Add Insurance fields to PATIENTS
ALTER TABLE public.patients ADD COLUMN IF NOT EXISTS insurance_provider TEXT;
ALTER TABLE public.patients ADD COLUMN IF NOT EXISTS insurance_member_id TEXT;
ALTER TABLE public.patients ADD COLUMN IF NOT EXISTS insurance_group_number TEXT;

-- 5. Create TREATMENT_PLAN_SIGNATURES table for E-Signature
CREATE TABLE IF NOT EXISTS public.treatment_plan_signatures (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  patient_id UUID NOT NULL REFERENCES public.patients(id) ON DELETE CASCADE,
  visit_id UUID NOT NULL REFERENCES public.visits(id) ON DELETE CASCADE,
  signature_data_url TEXT NOT NULL,
  signed_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT ON public.treatment_plan_signatures TO authenticated;
GRANT ALL ON public.treatment_plan_signatures TO service_role;
ALTER TABLE public.treatment_plan_signatures ENABLE ROW LEVEL SECURITY;

CREATE POLICY "signatures_select" ON public.treatment_plan_signatures FOR SELECT TO authenticated
  USING (EXISTS (
    SELECT 1 FROM public.patients p WHERE p.id = treatment_plan_signatures.patient_id AND public.is_clinic_member(auth.uid(), p.clinic_id)
  ));

CREATE POLICY "signatures_insert" ON public.treatment_plan_signatures FOR INSERT TO authenticated
  WITH CHECK (EXISTS (
    SELECT 1 FROM public.patients p WHERE p.id = treatment_plan_signatures.patient_id AND public.is_clinic_member(auth.uid(), p.clinic_id)
  ));
