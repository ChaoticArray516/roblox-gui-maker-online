-- Gate B verification for an ISOLATED Supabase staging project only.
-- Prerequisites: migrations 0001, 0002, 0003 already applied; run as postgres
-- (Supabase Dashboard -> SQL Editor runs as postgres, which can insert auth.users
-- and bypass RLS). Never run against production without separate approval.
--
-- Safety: everything runs in ONE transaction and ends with ROLLBACK by default.
-- All rows use fixed UUIDs and the marker 'gate_b_' and are rolled back anyway.
-- Do NOT wrap execution in psql ON_ERROR_STOP off: any failed assertion raises
-- an exception and aborts the transaction so nothing partial can be committed.
-- To persist on disposable staging only, manually replace the final ROLLBACK
-- with COMMIT (and clean up afterwards). Do NOT use "create if not exists" here:
-- missing migrations or objects must fail loudly.

BEGIN;

-- ── 0. Fail fast if required objects / signatures are missing ──────────────
DO $$
DECLARE
  v_missing text[] := '{}';
  v_sig text;
  v_required_sigs text[] := ARRAY[
    'public.deduct_credit(uuid,integer,text)',
    'public.add_credits(uuid,integer,text)',
    'public.handle_new_user()',
    'public.update_updated_at_column()',
    'public.apply_creem_subscription_event(uuid,text,text,timestamp with time zone,text,text,text,timestamp with time zone,timestamp with time zone)',
    'public.reserve_generation_credit(uuid,uuid,boolean)',
    'public.settle_generation(uuid,uuid,boolean)',
    'public.fail_generation(uuid,uuid)',
    'public.claim_generation_refund(uuid,uuid,text)',
    'public.cancel_generation(uuid,uuid)',
    'public.initialize_generation(uuid,text,text,text,text,text)',
    'public.cancel_generation_request(uuid,text,uuid)'
  ];
  v_tables text[] := ARRAY[
    'public.profiles', 'public.subscriptions', 'public.credits_logs',
    'public.projects', 'public.purchased_templates', 'public.generations',
    'public.processed_webhook_events', 'public.checkout_intents'
  ];
  v_table text;
BEGIN
  FOREACH v_sig IN ARRAY v_required_sigs LOOP
    IF to_regprocedure(v_sig) IS NULL THEN
      v_missing := array_append(v_missing, v_sig);
    END IF;
  END LOOP;
  FOREACH v_table IN ARRAY v_tables LOOP
    IF to_regclass(v_table) IS NULL THEN
      v_missing := array_append(v_missing, v_table);
    END IF;
  END LOOP;
  IF array_length(v_missing, 1) IS NOT NULL THEN
    RAISE EXCEPTION 'GATE B FAIL: missing required migrations/objects: %', v_missing;
  END IF;

  -- Direct metadata assertions on 0002/0003 columns
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'generations'
      AND column_name IN ('client_request_id', 'is_free_first', 'charged')
    GROUP BY table_name HAVING count(*) = 3
  ) THEN
    RAISE EXCEPTION 'GATE B FAIL: generations columns from 0002/0003 incomplete';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'subscriptions'
      AND column_name = 'provider_event_created_at'
  ) THEN
    RAISE EXCEPTION 'GATE B FAIL: subscriptions.provider_event_created_at missing (0003 not applied)';
  END IF;
END $$;

-- ── 1. RLS enabled + dangerous PUBLIC policies absent ─────────────────────
DO $$
DECLARE
  v_bad text[] := '{}';
  r record;
BEGIN
  FOR r IN
    SELECT c.relname
    FROM pg_class c
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'public' AND c.relkind = 'r'
      AND c.relname IN (
        'profiles', 'subscriptions', 'credits_logs', 'projects',
        'purchased_templates', 'generations', 'processed_webhook_events',
        'checkout_intents'
      )
      AND NOT c.relrowsecurity
  LOOP
    v_bad := array_append(v_bad, r.relname);
  END LOOP;
  IF array_length(v_bad, 1) IS NOT NULL THEN
    RAISE EXCEPTION 'GATE B FAIL: RLS disabled on tables: %', v_bad;
  END IF;

  IF EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND (
        policyname IN (
          'Service role full access profiles',
          'Service role full access subscriptions',
          'Service role full access credits_logs',
          'Service role full access projects',
          'Service role full access purchased_templates',
          'Users can update own profile'
        )
        -- Also reject any public-role ALL policy with USING (true) left over
        OR (
          tablename IN ('profiles', 'subscriptions', 'credits_logs', 'projects', 'purchased_templates')
          AND cmd = 'ALL'
          AND 'public' = ANY(roles)
          AND qual = 'true'
        )
      )
  ) THEN
    RAISE EXCEPTION 'GATE B FAIL: dangerous PUBLIC/service-full-access policy still present: %',
      (SELECT string_agg(policyname || ' on ' || tablename, ', ')
       FROM pg_policies
       WHERE schemaname = 'public'
         AND policyname IN (
           'Service role full access profiles',
           'Service role full access subscriptions',
           'Service role full access credits_logs',
           'Service role full access projects',
           'Service role full access purchased_templates',
           'Users can update own profile'
         ));
  END IF;
  RAISE NOTICE 'GATE B OK: RLS enabled and dangerous PUBLIC policies absent';
END $$;

-- ── 2. EXECUTE privileges on privileged RPCs ──────────────────────────────
DO $$
DECLARE
  -- Functions that 0003 explicitly grants to service_role
  v_granted_sigs text[] := ARRAY[
    'public.deduct_credit(uuid,integer,text)',
    'public.add_credits(uuid,integer,text)',
    'public.apply_creem_subscription_event(uuid,text,text,timestamp with time zone,text,text,text,timestamp with time zone,timestamp with time zone)',
    'public.reserve_generation_credit(uuid,uuid,boolean)',
    'public.settle_generation(uuid,uuid,boolean)',
    'public.fail_generation(uuid,uuid)',
    'public.claim_generation_refund(uuid,uuid,text)',
    'public.cancel_generation(uuid,uuid)',
    'public.initialize_generation(uuid,text,text,text,text,text)',
    'public.cancel_generation_request(uuid,text,uuid)'
  ];
  -- Also revoked from PUBLIC/anon/authenticated by 0003 (trigger helpers)
  v_revoked_only_sigs text[] := ARRAY[
    'public.handle_new_user()',
    'public.update_updated_at_column()'
  ];
  v_sig text;
  v_role text;
BEGIN
  FOREACH v_sig IN ARRAY v_granted_sigs LOOP
    FOREACH v_role IN ARRAY (ARRAY['public', 'anon', 'authenticated']) LOOP
      IF has_function_privilege(v_role, to_regprocedure(v_sig), 'EXECUTE') THEN
        RAISE EXCEPTION 'GATE B FAIL: % still has EXECUTE on %', v_role, v_sig;
      END IF;
    END LOOP;
    IF NOT has_function_privilege('service_role', to_regprocedure(v_sig), 'EXECUTE') THEN
      RAISE EXCEPTION 'GATE B FAIL: service_role lacks EXECUTE on %', v_sig;
    END IF;
  END LOOP;

  FOREACH v_sig IN ARRAY v_revoked_only_sigs LOOP
    FOREACH v_role IN ARRAY (ARRAY['public', 'anon', 'authenticated']) LOOP
      IF has_function_privilege(v_role, to_regprocedure(v_sig), 'EXECUTE') THEN
        RAISE EXCEPTION 'GATE B FAIL: % still has EXECUTE on trigger helper %', v_role, v_sig;
      END IF;
    END LOOP;
  END LOOP;
  RAISE NOTICE 'GATE B OK: RPC EXECUTE privileges match 0003';
END $$;

-- ── 3. Behavioral tests (service_role path: postgres calls SECURITY DEFINER) ─
-- Fixed test users (distinct per scenario so streaming rows/advisory locks never
-- bleed across cases):
--   U1 00000000-0000-4000-8000-00000000b001 : first-free uniqueness
--   U2 00000000-0000-4000-8000-00000000b002 : 1-credit reservation boundary
--   U3 00000000-0000-4000-8000-00000000b003 : early-cancel tombstone + idempotent cancel
--   U4 00000000-0000-4000-8000-00000000b004 : settle-after-cancel (cancel wins, no charge)
--   U5 00000000-0000-4000-8000-00000000b005 : duplicate refund does not double-credit

DO $$
DECLARE
  u1 uuid := '00000000-0000-4000-8000-00000000b001';
  u2 uuid := '00000000-0000-4000-8000-00000000b002';
  u3 uuid := '00000000-0000-4000-8000-00000000b003';
  u4 uuid := '00000000-0000-4000-8000-00000000b004';
  u5 uuid := '00000000-0000-4000-8000-00000000b005';
  u uuid;
  v_gid uuid;
  v_gid2 uuid;
  v_free boolean;
  v_outcome text;
  v_ret text;
  v_ret2 text;
  v_reserved boolean;
  v_balance integer;
  v_count integer;
BEGIN
  -- Safe auth.users construction: minimal columns with explicit timestamps and
  -- metadata; on_auth_user_created trigger (0001) auto-creates profiles.
  FOREACH u IN ARRAY (ARRAY[u1, u2, u3, u4, u5]) LOOP
    INSERT INTO auth.users (
      id, instance_id, aud, role, email, encrypted_password,
      email_confirmed_at, created_at, updated_at,
      raw_app_meta_data, raw_user_meta_data
    ) VALUES (
      u,
      '00000000-0000-0000-0000-000000000000',
      'authenticated', 'authenticated',
      'gate-b-' || u::text || '@example.invalid',
      '', now(), now(), now(),
      '{"provider":"email","providers":["email"]}'::jsonb, '{}'::jsonb
    );
  END LOOP;

  -- Verify trigger-created profiles exist (or create explicitly as fallback check)
  IF (SELECT count(*) FROM public.profiles WHERE id IN (u1, u2, u3, u4, u5)) <> 5 THEN
    RAISE EXCEPTION 'GATE B FAIL: handle_new_user trigger did not create 5 profiles';
  END IF;

  -- ── 3a. First-free uniqueness ──────────────────────────────────────────
  SELECT generation_id, claimed_free_first, outcome
    INTO v_gid, v_free, v_outcome
    FROM public.initialize_generation(u1, 'gate_b_ff_req1', 'gate_b prompt', 'hud', 'dark', 'desktop');
  IF v_outcome <> 'created' OR v_free IS NOT TRUE THEN
    RAISE EXCEPTION 'GATE B FAIL: first initialize expected created/true, got %/%', v_outcome, v_free;
  END IF;

  SELECT generation_id, claimed_free_first, outcome
    INTO v_gid2, v_free, v_outcome
    FROM public.initialize_generation(u1, 'gate_b_ff_req2', 'gate_b prompt 2', 'hud', 'dark', 'desktop');
  IF v_outcome <> 'created' OR v_free IS NOT FALSE OR v_gid2 = v_gid THEN
    RAISE EXCEPTION 'GATE B FAIL: second initialize expected created/false with new id, got %/%', v_outcome, v_free;
  END IF;

  -- Same client_request_id replays as duplicate, same id, no extra row
  SELECT generation_id, claimed_free_first, outcome
    INTO v_gid2, v_free, v_outcome
    FROM public.initialize_generation(u1, 'gate_b_ff_req1', 'gate_b changed prompt', NULL, NULL, NULL);
  IF v_outcome <> 'duplicate' OR v_gid2 IS DISTINCT FROM v_gid OR v_free IS NOT TRUE THEN
    RAISE EXCEPTION 'GATE B FAIL: duplicate initialize expected duplicate/same id/true, got %/%/%', v_outcome, v_gid2, v_free;
  END IF;

  -- Partial unique index must reject a second raw is_free_first=true row (23505)
  BEGIN
    INSERT INTO public.generations (user_id, prompt, is_free_first)
    VALUES (u1, 'gate_b_raw_second_free', true);
    RAISE EXCEPTION 'GATE B FAIL: unique index generations_free_first_once did not fire';
  EXCEPTION
    WHEN unique_violation THEN
      NULL; -- expected SQLSTATE 23505
  END;

  IF (SELECT count(*) FROM public.generations WHERE user_id = u1 AND is_free_first) <> 1 THEN
    RAISE EXCEPTION 'GATE B FAIL: expected exactly one is_free_first row for u1';
  END IF;
  RAISE NOTICE 'GATE B OK: first-free uniqueness + duplicate request replay';

  -- ── 3b. 1-credit reservation boundary (single-session state simulation) ─
  UPDATE public.profiles SET credits_remaining = 1, plan = 'Free' WHERE id = u2;

  SELECT generation_id INTO v_gid
    FROM public.initialize_generation(u2, 'gate_b_rsv_1', 'gate_b r1', NULL, NULL, NULL);
  -- initialize marks req1 is_free_first=true; settle/reserve treat free-first as bypass.
  -- To exercise the paid path, clear is_free_first on these two rows (unique index allows clearing).
  UPDATE public.generations SET is_free_first = false WHERE id = v_gid;
  IF NOT public.reserve_generation_credit(v_gid, u2, false) THEN
    RAISE EXCEPTION 'GATE B FAIL: first 1-credit reservation should be admitted';
  END IF;

  SELECT generation_id INTO v_gid2
    FROM public.initialize_generation(u2, 'gate_b_rsv_2', 'gate_b r2', NULL, NULL, NULL);
  v_reserved := public.reserve_generation_credit(v_gid2, u2, false);
  IF v_reserved THEN
    RAISE EXCEPTION 'GATE B FAIL: second streaming generation with 1 credit should be rejected (plan=%, credits=%, first=(%,%), second=(%,%))',
      (SELECT plan FROM public.profiles WHERE id = u2),
      (SELECT credits_remaining FROM public.profiles WHERE id = u2),
      (SELECT status FROM public.generations WHERE id = v_gid),
      (SELECT is_free_first FROM public.generations WHERE id = v_gid),
      (SELECT status FROM public.generations WHERE id = v_gid2),
      (SELECT is_free_first FROM public.generations WHERE id = v_gid2);
  END IF;
  IF (SELECT status FROM public.generations WHERE id = v_gid2) <> 'failed' THEN
    RAISE EXCEPTION 'GATE B FAIL: rejected generation must be marked failed';
  END IF;
  IF (SELECT credits_remaining FROM public.profiles WHERE id = u2) <> 1 THEN
    RAISE EXCEPTION 'GATE B FAIL: reserve_generation_credit must not deduct credits';
  END IF;

  -- With 0 credits even a single streaming row is rejected
  UPDATE public.profiles SET credits_remaining = 0 WHERE id = u2;
  UPDATE public.generations SET status = 'failed' WHERE id = v_gid;
  SELECT generation_id INTO v_gid
    FROM public.initialize_generation(u2, 'gate_b_rsv_3', 'gate_b r3', NULL, NULL, NULL);
  UPDATE public.generations SET is_free_first = false WHERE id = v_gid;
  IF public.reserve_generation_credit(v_gid, u2, false) THEN
    RAISE EXCEPTION 'GATE B FAIL: reservation with 0 credits must return false';
  END IF;
  RAISE NOTICE 'GATE B OK: 1-credit / 0-credit reservation boundaries (single-session state)';

  -- ── 3c. Early cancel tombstone + repeated cancel idempotency ───────────
  v_ret := public.cancel_generation_request(NULL, 'gate_b_early_req', u3);
  IF v_ret <> 'cancelled' THEN
    RAISE EXCEPTION 'GATE B FAIL: early cancel_generation_request expected cancelled, got %', v_ret;
  END IF;
  SELECT id INTO v_gid FROM public.generations
    WHERE user_id = u3 AND client_request_id = 'gate_b_early_req';
  IF v_gid IS NULL OR (SELECT status FROM public.generations WHERE id = v_gid) <> 'cancelled' THEN
    RAISE EXCEPTION 'GATE B FAIL: tombstone row missing or not cancelled';
  END IF;

  SELECT generation_id, claimed_free_first, outcome
    INTO v_gid2, v_free, v_outcome
    FROM public.initialize_generation(u3, 'gate_b_early_req', 'gate_b after cancel', NULL, NULL, NULL);
  IF v_outcome <> 'cancelled' OR v_free IS NOT FALSE OR v_gid2 IS DISTINCT FROM v_gid THEN
    RAISE EXCEPTION 'GATE B FAIL: initialize after tombstone expected cancelled/false/same id, got %/%', v_outcome, v_free;
  END IF;

  -- Repeat both cancel entry points; state and credits must stay unchanged
  IF public.cancel_generation_request(NULL, 'gate_b_early_req', u3) <> 'cancelled'
     OR public.cancel_generation_request(v_gid, NULL, u3) <> 'cancelled'
     OR public.cancel_generation(v_gid, u3) <> 'cancelled'
     OR public.cancel_generation(v_gid, u3) <> 'cancelled' THEN
    RAISE EXCEPTION 'GATE B FAIL: repeated cancel is not idempotent';
  END IF;
  IF (SELECT count(*) FROM public.generations WHERE user_id = u3 AND client_request_id = 'gate_b_early_req') <> 1
     OR (SELECT credits_remaining FROM public.profiles WHERE id = u3) <> 50 THEN
    RAISE EXCEPTION 'GATE B FAIL: repeated cancel changed row count or credits';
  END IF;
  RAISE NOTICE 'GATE B OK: early-cancel tombstone + repeated cancel idempotency';

  -- ── 3d. Cancel-then-settle: no charge after cancellation ───────────────
  -- Complete u4's free-first generation so the next request exercises the paid path.
  SELECT generation_id INTO v_gid FROM public.initialize_generation(u4, 'gate_b_u4_seed', 'gate_b seed', NULL, NULL, NULL);
  IF public.settle_generation(v_gid, u4, true) <> 'completed' THEN
    RAISE EXCEPTION 'GATE B FAIL: u4 free-first setup should complete';
  END IF;
  SELECT generation_id INTO v_gid FROM public.initialize_generation(u4, 'gate_b_u4_req', 'gate_b cancel race', NULL, NULL, NULL);
  IF (SELECT is_free_first FROM public.generations WHERE id = v_gid) THEN
    RAISE EXCEPTION 'GATE B FAIL: expected u4 paid generation (is_free_first=false)';
  END IF;

  IF public.cancel_generation(v_gid, u4) <> 'cancelled' THEN
    RAISE EXCEPTION 'GATE B FAIL: streaming generation cancel should succeed';
  END IF;
  v_ret := public.settle_generation(v_gid, u4, false);
  IF v_ret <> 'cancelled' THEN
    RAISE EXCEPTION 'GATE B FAIL: settle after cancel must return cancelled, got %', v_ret;
  END IF;
  IF (SELECT credits_remaining FROM public.profiles WHERE id = u4) <> 50
     OR (SELECT charged FROM public.generations WHERE id = v_gid) THEN
    RAISE EXCEPTION 'GATE B FAIL: settle-after-cancel deducted credits or set charged=true';
  END IF;
  RAISE NOTICE 'GATE B OK: cancel-then-settle sequential ordering charges nothing';

  -- ── 3e. Duplicate refund does not credit twice ─────────────────────────
  UPDATE public.profiles SET credits_remaining = 10, plan = 'Free' WHERE id = u5;
  SELECT generation_id INTO v_gid FROM public.initialize_generation(u5, 'gate_b_u5_req', 'gate_b refund', NULL, NULL, NULL);
  UPDATE public.generations SET is_free_first = false WHERE id = v_gid;
  IF public.settle_generation(v_gid, u5, false) <> 'completed' THEN
    RAISE EXCEPTION 'GATE B FAIL: settle_generation expected completed';
  END IF;
  IF (SELECT credits_remaining FROM public.profiles WHERE id = u5) <> 9 THEN
    RAISE EXCEPTION 'GATE B FAIL: paid settle should deduct 1 credit (10 -> 9)';
  END IF;

  v_balance := public.claim_generation_refund(v_gid, u5, 'ai_generate_parse_failed');
  IF v_balance <> 10 THEN
    RAISE EXCEPTION 'GATE B FAIL: first refund expected balance 10, got %', v_balance;
  END IF;
  v_balance := public.claim_generation_refund(v_gid, u5, 'ai_generate_parse_failed');
  IF v_balance <> 10
     OR (SELECT credits_remaining FROM public.profiles WHERE id = u5) <> 10
     OR (SELECT status FROM public.generations WHERE id = v_gid) <> 'refunded' THEN
    RAISE EXCEPTION 'GATE B FAIL: repeated refund changed balance/status (balance=%)', v_balance;
  END IF;
  SELECT count(*) INTO v_count FROM public.credits_logs
    WHERE user_id = u5 AND delta = 1 AND reason = 'ai_generate_parse_failed';
  IF v_count <> 1 THEN
    RAISE EXCEPTION 'GATE B FAIL: expected exactly 1 refund credit log row, got %', v_count;
  END IF;
  RAISE NOTICE 'GATE B OK: duplicate refund is idempotent';
END $$;

-- ── All single-session checks passed. Default: discard everything. ─────────
ROLLBACK;

-- ═══════════════════════════════════════════════════════════════════════════
-- Items NOT proven by this single-session script (do not mark them passed):
--
-- 1. True cross-session concurrency of settle vs cancel (and duplicate reserve).
--    The functions take pg_advisory_xact_lock(hashtext(user_id)) FOR the whole
--    transaction, so two concurrent RPC calls serialize per user. Verify with
--    two separate psql sessions connected to isolated staging (as postgres or
--    service_role JWT via PostgREST), with a disposable test user $UID that has
--    50 credits and a paid streaming generation $GID:
--
--      -- psql session A (terminal 1):
--      BEGIN;
--      SELECT public.settle_generation('$GID', '$UID', false);
--      -- keep transaction OPEN (holds advisory lock); run session B now
--      -- then COMMIT;
--
--      -- psql session B (terminal 2, start while A is open):
--      \timing on
--      SELECT public.cancel_generation('$GID', '$UID');
--      -- Expected: B blocks until A commits, then returns 'refunded' and balance
--      -- returns to 50 (settle won then cancel refunded) — never two charges or
--      -- double refund. Reverse lock order test: hold cancel_generation in A's
--      -- open transaction and call settle_generation in B: B blocks, then returns
--      -- 'cancelled' with balance unchanged and charged=false.
--
--      -- Duplicate reserve race: two sessions each insert a streaming row for a
--      -- user with credits_remaining=1 and call reserve_generation_credit in an
--      -- open transaction concurrently; after both commit, assert
--      -- credits_remaining=1 and at most 1 streaming row remains reserved.
--
-- 2. End-to-end PostgREST role enforcement (JWT anon/authenticated hitting /rpc).
--    Section 2 checks ACLs via has_function_privilege; optionally also confirm
--    with Supabase anon key via PostgREST that POST /rest/v1/rpc/reserve_generation_credit
--    returns 42501 / PGRST301 permission denied, while service_role key succeeds.
-- ═══════════════════════════════════════════════════════════════════════════
