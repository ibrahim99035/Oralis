-- ============================================================
-- PHASE 2: SAAS BILLING & ONBOARDING MIGRATION
-- ============================================================

-- 1. Add Stripe & Seat Limit columns to CLINICS
ALTER TABLE public.clinics ADD COLUMN IF NOT EXISTS stripe_customer_id TEXT;
ALTER TABLE public.clinics ADD COLUMN IF NOT EXISTS stripe_subscription_id TEXT;
ALTER TABLE public.clinics ADD COLUMN IF NOT EXISTS seat_limit INT NOT NULL DEFAULT 5;

-- 2. Create CLINIC_INVITES table
CREATE TABLE IF NOT EXISTS public.clinic_invites (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  clinic_id UUID NOT NULL REFERENCES public.clinics(id) ON DELETE CASCADE,
  email TEXT NOT NULL,
  role public.app_role NOT NULL DEFAULT 'dentist',
  token TEXT UNIQUE NOT NULL DEFAULT encode(gen_random_bytes(24), 'hex'),
  expires_at TIMESTAMPTZ NOT NULL DEFAULT (now() + interval '7 days'),
  created_by UUID NOT NULL REFERENCES public.dentists(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.clinic_invites TO authenticated;
GRANT ALL ON public.clinic_invites TO service_role;
ALTER TABLE public.clinic_invites ENABLE ROW LEVEL SECURITY;

-- 3. RLS Policies for clinic_invites
DROP POLICY IF EXISTS "clinic_invites_select" ON public.clinic_invites;
CREATE POLICY "clinic_invites_select" ON public.clinic_invites FOR SELECT TO authenticated
  USING (public.is_clinic_member(auth.uid(), clinic_id));

DROP POLICY IF EXISTS "clinic_invites_insert" ON public.clinic_invites;
CREATE POLICY "clinic_invites_insert" ON public.clinic_invites FOR INSERT TO authenticated
  WITH CHECK (public.has_clinic_role(auth.uid(), clinic_id, 'admin'));

DROP POLICY IF EXISTS "clinic_invites_delete" ON public.clinic_invites;
CREATE POLICY "clinic_invites_delete" ON public.clinic_invites FOR DELETE TO authenticated
  USING (public.has_clinic_role(auth.uid(), clinic_id, 'admin'));

-- 4. Function & Trigger for Seat Limit Enforcement in Postgres
CREATE OR REPLACE FUNCTION public.check_clinic_seat_limit()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER AS $$
DECLARE
  current_seats INT;
  max_seats INT;
BEGIN
  SELECT COUNT(*) INTO current_seats
  FROM public.clinic_members
  WHERE clinic_id = NEW.clinic_id AND is_active = true;

  SELECT seat_limit INTO max_seats
  FROM public.clinics
  WHERE id = NEW.clinic_id;

  IF current_seats >= max_seats THEN
    RAISE EXCEPTION 'Clinic seat limit reached (% seats max for active tier). Upgrade plan to invite more members.', max_seats;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS enforce_clinic_seat_limit_trg ON public.clinic_members;
CREATE TRIGGER enforce_clinic_seat_limit_trg
BEFORE INSERT ON public.clinic_members
FOR EACH ROW EXECUTE FUNCTION public.check_clinic_seat_limit();

-- 5. Function to check active subscription / non-expired trial
CREATE OR REPLACE FUNCTION public.is_clinic_active(_clinic_id UUID)
RETURNS BOOLEAN LANGUAGE SQL STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.clinics
    WHERE id = _clinic_id AND (
      subscription_status IN ('active', 'trialing') OR trial_ends_at > now()
    )
  );
$$;

REVOKE ALL ON FUNCTION public.is_clinic_active(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_clinic_active(UUID) TO authenticated;

-- 6. Self-Serve Clinic Creation Function
CREATE OR REPLACE FUNCTION public.create_clinic_with_owner(clinic_name TEXT)
RETURNS JSONB LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  new_clinic_id UUID;
  result JSONB;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Unauthenticated user cannot create a clinic.';
  END IF;

  INSERT INTO public.clinics (name, plan_tier, subscription_status)
  VALUES (clinic_name, 'trial', 'trialing')
  RETURNING id INTO new_clinic_id;

  INSERT INTO public.clinic_members (clinic_id, user_id, role)
  VALUES (new_clinic_id, auth.uid(), 'admin');

  SELECT jsonb_build_object(
    'clinic_id', new_clinic_id,
    'name', clinic_name,
    'role', 'admin'
  ) INTO result;

  RETURN result;
END;
$$;

REVOKE ALL ON FUNCTION public.create_clinic_with_owner(TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.create_clinic_with_owner(TEXT) TO authenticated;

-- 7. Accept Invite Function
CREATE OR REPLACE FUNCTION public.accept_clinic_invite(invite_token TEXT)
RETURNS JSONB LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  inv_rec RECORD;
  result JSONB;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Unauthenticated user cannot accept invite.';
  END IF;

  SELECT * INTO inv_rec FROM public.clinic_invites
  WHERE token = invite_token AND expires_at > now();

  IF inv_rec.id IS NULL THEN
    RAISE EXCEPTION 'Invalid or expired invite token.';
  END IF;

  INSERT INTO public.clinic_members (clinic_id, user_id, role)
  VALUES (inv_rec.clinic_id, auth.uid(), inv_rec.role)
  ON CONFLICT (clinic_id, user_id) DO UPDATE SET is_active = true, role = EXCLUDED.role;

  DELETE FROM public.clinic_invites WHERE id = inv_rec.id;

  SELECT jsonb_build_object(
    'clinic_id', inv_rec.clinic_id,
    'role', inv_rec.role
  ) INTO result;

  RETURN result;
END;
$$;

REVOKE ALL ON FUNCTION public.accept_clinic_invite(TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.accept_clinic_invite(TEXT) TO authenticated;
