-- Verify all three two-session outcomes, then remove every fixture.
DO $$
BEGIN
  IF (SELECT status FROM public.generations WHERE id = '00000000-0000-4000-8000-00000000e001') <> 'refunded'
     OR (SELECT charged FROM public.generations WHERE id = '00000000-0000-4000-8000-00000000e001')
     OR (SELECT credits_remaining FROM public.profiles WHERE id = '00000000-0000-4000-8000-00000000d101') <> 50 THEN
    RAISE EXCEPTION 'GATE B FAIL: settle/cancel final state is not refunded with balance 50';
  END IF;
  IF (SELECT count(*) FROM public.credits_logs WHERE user_id = '00000000-0000-4000-8000-00000000d101' AND reason = 'ai_generate') <> 1
     OR (SELECT count(*) FROM public.credits_logs WHERE user_id = '00000000-0000-4000-8000-00000000d101' AND reason = 'ai_generate_cancel') <> 1 THEN
    RAISE EXCEPTION 'GATE B FAIL: settle/cancel should have exactly one charge and one refund log';
  END IF;
  IF (SELECT status FROM public.generations WHERE id = '00000000-0000-4000-8000-00000000e002') <> 'cancelled'
     OR (SELECT charged FROM public.generations WHERE id = '00000000-0000-4000-8000-00000000e002') THEN
    RAISE EXCEPTION 'GATE B FAIL: cancel/settle final state is not cancelled and uncharged';
  END IF;
  IF (SELECT status FROM public.generations WHERE id = '00000000-0000-4000-8000-00000000e003') <> 'streaming'
     OR (SELECT status FROM public.generations WHERE id = '00000000-0000-4000-8000-00000000e004') <> 'failed'
     OR (SELECT credits_remaining FROM public.profiles WHERE id = '00000000-0000-4000-8000-00000000d102') <> 1 THEN
    RAISE EXCEPTION 'GATE B FAIL: concurrent reserve boundary did not preserve one streaming row and one credit';
  END IF;
END $$;
DELETE FROM auth.users WHERE id IN ('00000000-0000-4000-8000-00000000d101', '00000000-0000-4000-8000-00000000d102');
