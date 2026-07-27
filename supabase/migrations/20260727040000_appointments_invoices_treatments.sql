-- ============================================================
-- PHASE 5: APPOINTMENTS, TREATMENT PLANS, INVOICES, PAYMENTS
-- ============================================================

-- 1. Create APPOINTMENTS table
CREATE TABLE IF NOT EXISTS public.appointments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  clinic_id UUID NOT NULL REFERENCES public.clinics(id) ON DELETE CASCADE,
  patient_id UUID NOT NULL REFERENCES public.patients(id) ON DELETE CASCADE,
  dentist_id UUID NOT NULL REFERENCES public.dentists(id) ON DELETE CASCADE,
  title TEXT,
  start_time TIMESTAMPTZ NOT NULL,
  end_time TIMESTAMPTZ NOT NULL,
  status TEXT NOT NULL DEFAULT 'scheduled',
  type TEXT NOT NULL DEFAULT 'exam',
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.appointments TO authenticated;
GRANT ALL ON public.appointments TO service_role;
ALTER TABLE public.appointments ENABLE ROW LEVEL SECURITY;

-- 2. Create TREATMENT_PLANS table
CREATE TABLE IF NOT EXISTS public.treatment_plans (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  clinic_id UUID NOT NULL REFERENCES public.clinics(id) ON DELETE CASCADE,
  patient_id UUID NOT NULL REFERENCES public.patients(id) ON DELETE CASCADE,
  visit_id UUID REFERENCES public.visits(id) ON DELETE SET NULL,
  title TEXT NOT NULL,
  description TEXT,
  status TEXT NOT NULL DEFAULT 'draft',
  total_estimated NUMERIC NOT NULL DEFAULT 0,
  discount_percent NUMERIC NOT NULL DEFAULT 0,
  discount_amount NUMERIC NOT NULL DEFAULT 0,
  grand_total NUMERIC NOT NULL DEFAULT 0,
  notes TEXT,
  created_by UUID NOT NULL REFERENCES public.dentists(id) ON DELETE RESTRICT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.treatment_plans TO authenticated;
GRANT ALL ON public.treatment_plans TO service_role;
ALTER TABLE public.treatment_plans ENABLE ROW LEVEL SECURITY;

-- 3. Create TREATMENT_PLAN_ITEMS table
CREATE TABLE IF NOT EXISTS public.treatment_plan_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  treatment_plan_id UUID NOT NULL REFERENCES public.treatment_plans(id) ON DELETE CASCADE,
  tooth_id UUID REFERENCES public.teeth(id) ON DELETE SET NULL,
  cdt_code_id UUID REFERENCES public.cdt_codes(id) ON DELETE SET NULL,
  description TEXT NOT NULL,
  tooth_number INT,
  quantity INT NOT NULL DEFAULT 1,
  unit_price NUMERIC NOT NULL DEFAULT 0,
  total_price NUMERIC NOT NULL DEFAULT 0,
  notes TEXT,
  sort_order INT NOT NULL DEFAULT 0
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.treatment_plan_items TO authenticated;
GRANT ALL ON public.treatment_plan_items TO service_role;
ALTER TABLE public.treatment_plan_items ENABLE ROW LEVEL SECURITY;

-- 4. Create INVOICES table with auto-generated invoice number
CREATE SEQUENCE IF NOT EXISTS public.invoice_number_seq START 1;

CREATE TABLE IF NOT EXISTS public.invoices (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  clinic_id UUID NOT NULL REFERENCES public.clinics(id) ON DELETE CASCADE,
  patient_id UUID NOT NULL REFERENCES public.patients(id) ON DELETE CASCADE,
  visit_id UUID REFERENCES public.visits(id) ON DELETE SET NULL,
  invoice_number TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'draft',
  subtotal NUMERIC NOT NULL DEFAULT 0,
  discount_percent NUMERIC NOT NULL DEFAULT 0,
  discount_amount NUMERIC NOT NULL DEFAULT 0,
  tax_percent NUMERIC NOT NULL DEFAULT 0,
  tax_amount NUMERIC NOT NULL DEFAULT 0,
  total NUMERIC NOT NULL DEFAULT 0,
  amount_paid NUMERIC NOT NULL DEFAULT 0,
  balance_due NUMERIC NOT NULL DEFAULT 0,
  due_date DATE,
  notes TEXT,
  created_by UUID NOT NULL REFERENCES public.dentists(id) ON DELETE RESTRICT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(clinic_id, invoice_number)
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.invoices TO authenticated;
GRANT ALL ON public.invoices TO service_role;
ALTER TABLE public.invoices ENABLE ROW LEVEL SECURITY;

-- 5. Create INVOICE_ITEMS table
CREATE TABLE IF NOT EXISTS public.invoice_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  invoice_id UUID NOT NULL REFERENCES public.invoices(id) ON DELETE CASCADE,
  treatment_plan_item_id UUID REFERENCES public.treatment_plan_items(id) ON DELETE SET NULL,
  description TEXT NOT NULL,
  quantity INT NOT NULL DEFAULT 1,
  unit_price NUMERIC NOT NULL DEFAULT 0,
  total_price NUMERIC NOT NULL DEFAULT 0,
  sort_order INT NOT NULL DEFAULT 0
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.invoice_items TO authenticated;
GRANT ALL ON public.invoice_items TO service_role;
ALTER TABLE public.invoice_items ENABLE ROW LEVEL SECURITY;

-- 6. Create PAYMENTS table
CREATE TABLE IF NOT EXISTS public.payments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  clinic_id UUID NOT NULL REFERENCES public.clinics(id) ON DELETE CASCADE,
  invoice_id UUID NOT NULL REFERENCES public.invoices(id) ON DELETE CASCADE,
  patient_id UUID NOT NULL REFERENCES public.patients(id) ON DELETE CASCADE,
  amount NUMERIC NOT NULL,
  method TEXT NOT NULL DEFAULT 'cash',
  reference TEXT,
  payment_date TIMESTAMPTZ NOT NULL DEFAULT now(),
  notes TEXT,
  received_by UUID NOT NULL REFERENCES public.dentists(id) ON DELETE RESTRICT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.payments TO authenticated;
GRANT ALL ON public.payments TO service_role;
ALTER TABLE public.payments ENABLE ROW LEVEL SECURITY;

-- 7. Function to auto-generate invoice numbers
CREATE OR REPLACE FUNCTION public.generate_invoice_number(p_clinic_id UUID)
RETURNS TEXT LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  year_num TEXT := to_char(now(), 'YYYY');
  seq_num INT;
BEGIN
  SELECT nextval('public.invoice_number_seq') INTO seq_num;
  RETURN 'INV-' || year_num || '-' || LPAD(seq_num::TEXT, 5, '0');
END;
$$;

-- 8. Function to update invoice balance on payment
CREATE OR REPLACE FUNCTION public.update_invoice_balance()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  UPDATE public.invoices
  SET amount_paid = (
    SELECT COALESCE(SUM(amount), 0)
    FROM public.payments
    WHERE invoice_id = COALESCE(NEW.invoice_id, OLD.invoice_id)
  ),
  balance_due = total - (
    SELECT COALESCE(SUM(amount), 0)
    FROM public.payments
    WHERE invoice_id = COALESCE(NEW.invoice_id, OLD.invoice_id)
  )
  WHERE id = COALESCE(NEW.invoice_id, OLD.invoice_id);
  RETURN COALESCE(NEW, OLD);
END;
$$;

DROP TRIGGER IF EXISTS update_invoice_balance_on_payment ON public.payments;
CREATE TRIGGER update_invoice_balance_on_payment
AFTER INSERT OR UPDATE OR DELETE ON public.payments
FOR EACH ROW EXECUTE FUNCTION public.update_invoice_balance();

-- 9. RLS Policies for appointments
CREATE POLICY "appointments_select" ON public.appointments FOR SELECT TO authenticated
  USING (public.is_clinic_member(auth.uid(), clinic_id));

CREATE POLICY "appointments_insert" ON public.appointments FOR INSERT TO authenticated
  WITH CHECK (public.is_clinic_member(auth.uid(), clinic_id) AND (
    public.has_clinic_role(auth.uid(), clinic_id, 'admin') OR
    public.has_clinic_role(auth.uid(), clinic_id, 'dentist')
  ));

CREATE POLICY "appointments_update" ON public.appointments FOR UPDATE TO authenticated
  USING (public.is_clinic_member(auth.uid(), clinic_id) AND (
    public.has_clinic_role(auth.uid(), clinic_id, 'admin') OR dentist_id = auth.uid()
  ))
  WITH CHECK (public.is_clinic_member(auth.uid(), clinic_id) AND (
    public.has_clinic_role(auth.uid(), clinic_id, 'admin') OR dentist_id = auth.uid()
  ));

CREATE POLICY "appointments_delete" ON public.appointments FOR DELETE TO authenticated
  USING (public.is_clinic_member(auth.uid(), clinic_id) AND public.has_clinic_role(auth.uid(), clinic_id, 'admin'));

-- 10. RLS Policies for treatment_plans
CREATE POLICY "treatment_plans_select" ON public.treatment_plans FOR SELECT TO authenticated
  USING (public.is_clinic_member(auth.uid(), clinic_id));

CREATE POLICY "treatment_plans_insert" ON public.treatment_plans FOR INSERT TO authenticated
  WITH CHECK (public.is_clinic_member(auth.uid(), clinic_id) AND created_by = auth.uid());

CREATE POLICY "treatment_plans_update" ON public.treatment_plans FOR UPDATE TO authenticated
  USING (public.is_clinic_member(auth.uid(), clinic_id) AND (
    public.has_clinic_role(auth.uid(), clinic_id, 'admin') OR created_by = auth.uid()
  ))
  WITH CHECK (public.is_clinic_member(auth.uid(), clinic_id) AND (
    public.has_clinic_role(auth.uid(), clinic_id, 'admin') OR created_by = auth.uid()
  ));

CREATE POLICY "treatment_plans_delete" ON public.treatment_plans FOR DELETE TO authenticated
  USING (public.is_clinic_member(auth.uid(), clinic_id) AND public.has_clinic_role(auth.uid(), clinic_id, 'admin'));

-- 11. RLS Policies for treatment_plan_items (transitive via treatment_plan)
CREATE POLICY "treatment_plan_items_select" ON public.treatment_plan_items FOR SELECT TO authenticated
  USING (EXISTS (
    SELECT 1 FROM public.treatment_plans tp WHERE tp.id = treatment_plan_items.treatment_plan_id AND public.is_clinic_member(auth.uid(), tp.clinic_id)
  ));

CREATE POLICY "treatment_plan_items_insert" ON public.treatment_plan_items FOR INSERT TO authenticated
  WITH CHECK (EXISTS (
    SELECT 1 FROM public.treatment_plans tp WHERE tp.id = treatment_plan_items.treatment_plan_id AND public.is_clinic_member(auth.uid(), tp.clinic_id)
  ));

CREATE POLICY "treatment_plan_items_update" ON public.treatment_plan_items FOR UPDATE TO authenticated
  USING (EXISTS (
    SELECT 1 FROM public.treatment_plans tp WHERE tp.id = treatment_plan_items.treatment_plan_id AND public.is_clinic_member(auth.uid(), tp.clinic_id)
  ))
  WITH CHECK (EXISTS (
    SELECT 1 FROM public.treatment_plans tp WHERE tp.id = treatment_plan_items.treatment_plan_id AND public.is_clinic_member(auth.uid(), tp.clinic_id)
  ));

CREATE POLICY "treatment_plan_items_delete" ON public.treatment_plan_items FOR DELETE TO authenticated
  USING (EXISTS (
    SELECT 1 FROM public.treatment_plans tp WHERE tp.id = treatment_plan_items.treatment_plan_id AND public.is_clinic_member(auth.uid(), tp.clinic_id) AND public.has_clinic_role(auth.uid(), tp.clinic_id, 'admin')
  ));

-- 12. RLS Policies for invoices
CREATE POLICY "invoices_select" ON public.invoices FOR SELECT TO authenticated
  USING (public.is_clinic_member(auth.uid(), clinic_id));

CREATE POLICY "invoices_insert" ON public.invoices FOR INSERT TO authenticated
  WITH CHECK (public.is_clinic_member(auth.uid(), clinic_id) AND created_by = auth.uid());

CREATE POLICY "invoices_update" ON public.invoices FOR UPDATE TO authenticated
  USING (public.is_clinic_member(auth.uid(), clinic_id) AND (
    public.has_clinic_role(auth.uid(), clinic_id, 'admin') OR created_by = auth.uid()
  ))
  WITH CHECK (public.is_clinic_member(auth.uid(), clinic_id) AND (
    public.has_clinic_role(auth.uid(), clinic_id, 'admin') OR created_by = auth.uid()
  ));

CREATE POLICY "invoices_delete" ON public.invoices FOR DELETE TO authenticated
  USING (public.is_clinic_member(auth.uid(), clinic_id) AND public.has_clinic_role(auth.uid(), clinic_id, 'admin'));

-- 13. RLS Policies for invoice_items (transitive via invoice)
CREATE POLICY "invoice_items_select" ON public.invoice_items FOR SELECT TO authenticated
  USING (EXISTS (
    SELECT 1 FROM public.invoices i WHERE i.id = invoice_items.invoice_id AND public.is_clinic_member(auth.uid(), i.clinic_id)
  ));

CREATE POLICY "invoice_items_insert" ON public.invoice_items FOR INSERT TO authenticated
  WITH CHECK (EXISTS (
    SELECT 1 FROM public.invoices i WHERE i.id = invoice_items.invoice_id AND public.is_clinic_member(auth.uid(), i.clinic_id)
  ));

CREATE POLICY "invoice_items_update" ON public.invoice_items FOR UPDATE TO authenticated
  USING (EXISTS (
    SELECT 1 FROM public.invoices i WHERE i.id = invoice_items.invoice_id AND public.is_clinic_member(auth.uid(), i.clinic_id)
  ))
  WITH CHECK (EXISTS (
    SELECT 1 FROM public.invoices i WHERE i.id = invoice_items.invoice_id AND public.is_clinic_member(auth.uid(), i.clinic_id)
  ));

CREATE POLICY "invoice_items_delete" ON public.invoice_items FOR DELETE TO authenticated
  USING (EXISTS (
    SELECT 1 FROM public.invoices i WHERE i.id = invoice_items.invoice_id AND public.is_clinic_member(auth.uid(), i.clinic_id) AND public.has_clinic_role(auth.uid(), i.clinic_id, 'admin')
  ));

-- 14. RLS Policies for payments
CREATE POLICY "payments_select" ON public.payments FOR SELECT TO authenticated
  USING (public.is_clinic_member(auth.uid(), clinic_id));

CREATE POLICY "payments_insert" ON public.payments FOR INSERT TO authenticated
  WITH CHECK (public.is_clinic_member(auth.uid(), clinic_id) AND received_by = auth.uid());

CREATE POLICY "payments_update" ON public.payments FOR UPDATE TO authenticated
  USING (public.is_clinic_member(auth.uid(), clinic_id) AND public.has_clinic_role(auth.uid(), clinic_id, 'admin'))
  WITH CHECK (public.is_clinic_member(auth.uid(), clinic_id) AND public.has_clinic_role(auth.uid(), clinic_id, 'admin'));

CREATE POLICY "payments_delete" ON public.payments FOR DELETE TO authenticated
  USING (public.is_clinic_member(auth.uid(), clinic_id) AND public.has_clinic_role(auth.uid(), clinic_id, 'admin'));
