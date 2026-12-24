BEGIN;
DO $$
BEGIN
  IF public.settle_generation('00000000-0000-4000-8000-00000000e001', '00000000-0000-4000-8000-00000000d101', false) <> 'completed' THEN
    RAISE EXCEPTION 'GATE B FAIL: session A settle did not complete';
  END IF;
END $$;
SELECT pg_sleep(15);
COMMIT;
