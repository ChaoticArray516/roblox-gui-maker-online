-- Read-only production preflight for 0003_qa_hardening.sql.
DO $$
DECLARE
  v_required_tables text[] := ARRAY[
    'public.profiles', 'public.subscriptions', 'public.credits_logs',
    'public.projects', 'public.purchased_templates', 'public.generations'
  ];
  v_required_functions text[] := ARRAY[
    'public.deduct_credit(uuid,integer,text)',
    'public.add_credits(uuid,integer,text)',
    'public.handle_new_user()',
    'public.update_updated_at_column()'
  ];
  v_name text;
BEGIN
  FOREACH v_name IN ARRAY v_required_tables LOOP
    IF to_regclass(v_name) IS NULL THEN
      RAISE EXCEPTION 'GATE C PREFLIGHT FAIL: missing table %', v_name;
    END IF;
  END LOOP;
  FOREACH v_name IN ARRAY v_required_functions LOOP
    IF to_regprocedure(v_name) IS NULL THEN
      RAISE EXCEPTION 'GATE C PREFLIGHT FAIL: missing function %', v_name;
    END IF;
  END LOOP;
  IF to_regclass('public.generations_free_first_once') IS NULL THEN
    RAISE EXCEPTION 'GATE C PREFLIGHT FAIL: generations_free_first_once missing';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'generations'
      AND column_name IN ('id', 'user_id', 'prompt', 'status', 'charged', 'is_free_first', 'created_at')
    GROUP BY table_name HAVING count(*) = 7
  ) THEN
    RAISE EXCEPTION 'GATE C PREFLIGHT FAIL: generations base columns incomplete';
  END IF;
  RAISE NOTICE 'GATE C PREFLIGHT OK: 0001/0002 schema is compatible with 0003';
END $$;
