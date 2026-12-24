BEGIN;
DO $$
BEGIN
  IF public.cancel_generation('00000000-0000-4000-8000-00000000e002', '00000000-0000-4000-8000-00000000d101') <> 'cancelled' THEN
    RAISE EXCEPTION 'GATE B FAIL: session A cancel did not cancel';
  END IF;
END $$;
SELECT pg_sleep(15);
COMMIT;
