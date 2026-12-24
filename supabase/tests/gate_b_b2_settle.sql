DO $$
BEGIN
  IF public.settle_generation('00000000-0000-4000-8000-00000000e002', '00000000-0000-4000-8000-00000000d101', false) <> 'cancelled' THEN
    RAISE EXCEPTION 'GATE B FAIL: session B settle should observe cancelled after waiting';
  END IF;
END $$;
