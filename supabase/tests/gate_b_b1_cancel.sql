DO $$
BEGIN
  IF public.cancel_generation('00000000-0000-4000-8000-00000000e001', '00000000-0000-4000-8000-00000000d101') <> 'refunded' THEN
    RAISE EXCEPTION 'GATE B FAIL: session B cancel should refund after waiting for settle';
  END IF;
END $$;
