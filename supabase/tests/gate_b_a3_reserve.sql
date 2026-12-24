BEGIN;
DO $$
BEGIN
  IF NOT public.reserve_generation_credit('00000000-0000-4000-8000-00000000e003', '00000000-0000-4000-8000-00000000d102', false) THEN
    RAISE EXCEPTION 'GATE B FAIL: session A first reservation should succeed';
  END IF;
END $$;
SELECT pg_sleep(15);
COMMIT;
