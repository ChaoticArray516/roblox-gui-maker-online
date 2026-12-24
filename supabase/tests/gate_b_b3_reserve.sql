DO $$
BEGIN
  IF public.reserve_generation_credit('00000000-0000-4000-8000-00000000e004', '00000000-0000-4000-8000-00000000d102', false) THEN
    RAISE EXCEPTION 'GATE B FAIL: session B second reservation should be rejected after waiting';
  END IF;
END $$;
