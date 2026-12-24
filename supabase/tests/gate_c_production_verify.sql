-- Read-only production verification after 0003_qa_hardening.sql.
DO $$
DECLARE
  v_required_functions text[] := ARRAY[
    'public.apply_creem_subscription_event(uuid,text,text,timestamp with time zone,text,text,text,timestamp with time zone,timestamp with time zone)',
    'public.reserve_generation_credit(uuid,uuid,boolean)',
    'public.settle_generation(uuid,uuid,boolean)',
    'public.fail_generation(uuid,uuid)',
    'public.claim_generation_refund(uuid,uuid,text)',
    'public.cancel_generation(uuid,uuid)',
    'public.initialize_generation(uuid,text,text,text,text,text)',
    'public.cancel_generation_request(uuid,text,uuid)'
  ];
  v_sig text;
  v_role text;
BEGIN
  FOREACH v_sig IN ARRAY v_required_functions LOOP
    IF to_regprocedure(v_sig) IS NULL THEN
      RAISE EXCEPTION 'GATE C VERIFY FAIL: missing function %', v_sig;
    END IF;
    FOREACH v_role IN ARRAY (ARRAY['public', 'anon', 'authenticated']) LOOP
      IF has_function_privilege(v_role, to_regprocedure(v_sig), 'EXECUTE') THEN
        RAISE EXCEPTION 'GATE C VERIFY FAIL: % retains EXECUTE on %', v_role, v_sig;
      END IF;
    END LOOP;
    IF NOT has_function_privilege('service_role', to_regprocedure(v_sig), 'EXECUTE') THEN
      RAISE EXCEPTION 'GATE C VERIFY FAIL: service_role lacks EXECUTE on %', v_sig;
    END IF;
  END LOOP;

  FOREACH v_sig IN ARRAY (ARRAY[
    'public.deduct_credit(uuid,integer,text)',
    'public.add_credits(uuid,integer,text)',
    'public.handle_new_user()',
    'public.update_updated_at_column()'
  ]) LOOP
    FOREACH v_role IN ARRAY (ARRAY['public', 'anon', 'authenticated']) LOOP
      IF has_function_privilege(v_role, to_regprocedure(v_sig), 'EXECUTE') THEN
        RAISE EXCEPTION 'GATE C VERIFY FAIL: % retains EXECUTE on %', v_role, v_sig;
      END IF;
    END LOOP;
  END LOOP;

  IF EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND policyname IN (
        'Service role full access profiles',
        'Service role full access subscriptions',
        'Service role full access credits_logs',
        'Service role full access projects',
        'Service role full access purchased_templates',
        'Users can update own profile'
      )
  ) THEN
    RAISE EXCEPTION 'GATE C VERIFY FAIL: dangerous policy remains';
  END IF;

  IF EXISTS (
    SELECT 1 FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'public' AND c.relkind = 'r'
      AND c.relname IN ('profiles', 'subscriptions', 'credits_logs', 'projects', 'purchased_templates', 'generations', 'processed_webhook_events', 'checkout_intents')
      AND NOT c.relrowsecurity
  ) THEN
    RAISE EXCEPTION 'GATE C VERIFY FAIL: RLS disabled on a required table';
  END IF;
  RAISE NOTICE 'GATE C VERIFY OK: production RLS and RPC privileges match 0003';
END $$;
