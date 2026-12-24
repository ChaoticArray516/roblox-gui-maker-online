-- Isolated staging only. Exercises RLS and EXECUTE privileges with real database roles.
BEGIN;

INSERT INTO auth.users (id, instance_id, aud, role, email, encrypted_password, email_confirmed_at, created_at, updated_at, raw_app_meta_data, raw_user_meta_data)
VALUES
  ('00000000-0000-4000-8000-00000000d001', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'gate-b-rls-1@example.invalid', '', now(), now(), now(), '{"provider":"email","providers":["email"]}'::jsonb, '{}'::jsonb),
  ('00000000-0000-4000-8000-00000000d002', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'gate-b-rls-2@example.invalid', '', now(), now(), now(), '{"provider":"email","providers":["email"]}'::jsonb, '{}'::jsonb);

SELECT set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-00000000d001', true);
SET LOCAL ROLE authenticated;

DO $$
BEGIN
  IF (SELECT count(*) FROM public.profiles WHERE id = '00000000-0000-4000-8000-00000000d001') <> 1 THEN
    RAISE EXCEPTION 'GATE B FAIL: authenticated user cannot read own profile';
  END IF;
  IF (SELECT count(*) FROM public.profiles WHERE id = '00000000-0000-4000-8000-00000000d002') <> 0 THEN
    RAISE EXCEPTION 'GATE B FAIL: authenticated user can read another profile';
  END IF;

  UPDATE public.profiles SET plan = 'Pro', credits_remaining = 999999
  WHERE id = '00000000-0000-4000-8000-00000000d001';
  IF (SELECT plan FROM public.profiles WHERE id = '00000000-0000-4000-8000-00000000d001') <> 'Free'
     OR (SELECT credits_remaining FROM public.profiles WHERE id = '00000000-0000-4000-8000-00000000d001') <> 50 THEN
    RAISE EXCEPTION 'GATE B FAIL: authenticated user modified plan or credits';
  END IF;

  BEGIN
    PERFORM public.deduct_credit('00000000-0000-4000-8000-00000000d001', 1, 'gate_b_unauthorized');
    RAISE EXCEPTION 'GATE B FAIL: authenticated user executed deduct_credit';
  EXCEPTION
    WHEN insufficient_privilege THEN NULL;
  END;

  BEGIN
    PERFORM public.cancel_generation_request(NULL, 'gate_b_unauthorized', '00000000-0000-4000-8000-00000000d001');
    RAISE EXCEPTION 'GATE B FAIL: authenticated user executed cancel_generation_request';
  EXCEPTION
    WHEN insufficient_privilege THEN NULL;
  END;
END $$;

SELECT set_config('request.jwt.claim.sub', '', true);
SET LOCAL ROLE anon;
DO $$
BEGIN
  IF (SELECT count(*) FROM public.profiles) <> 0 THEN
    RAISE EXCEPTION 'GATE B FAIL: anon role can read profiles';
  END IF;
  IF (SELECT count(*) FROM public.subscriptions) <> 0 THEN
    RAISE EXCEPTION 'GATE B FAIL: anon role can read subscriptions';
  END IF;
END $$;

ROLLBACK;
