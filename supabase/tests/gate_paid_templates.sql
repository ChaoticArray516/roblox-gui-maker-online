-- Isolated staging only: template/bundle fulfillment, revocation and replay gates.
-- Runs inside one transaction and rolls back all fixtures and writes.
BEGIN;

INSERT INTO auth.users (id, instance_id, aud, role, email, encrypted_password, email_confirmed_at, created_at, updated_at, raw_app_meta_data, raw_user_meta_data)
VALUES ('00000000-0000-4000-8000-00000000f901', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'gate-paid-templates@example.invalid', '', now(), now(), now(), '{"provider":"email","providers":["email"]}'::jsonb, '{}'::jsonb);

INSERT INTO public.subscriptions (user_id, plan, status, provider, provider_subscription_id)
VALUES ('00000000-0000-4000-8000-00000000f901', 'Pro', 'active', 'creem', 'gate_pt_sub_keep');

-- Parallel pending intents for different products of the same kind must coexist.
INSERT INTO public.checkout_intents (user_id, kind, product_ref, provider_checkout_id)
VALUES
  ('00000000-0000-4000-8000-00000000f901', 'bundle', 'bundle-a', 'chk_pt_a'),
  ('00000000-0000-4000-8000-00000000f901', 'bundle', 'bundle-b', 'chk_pt_b'),
  ('00000000-0000-4000-8000-00000000f901', 'template', 'fps-hud', 'chk_pt_c');

DO $$
BEGIN
  IF NOT has_function_privilege('service_role', 'public.fulfill_creem_template_purchase(text, text, timestamptz, uuid, text, text[], text, boolean, uuid, text)', 'EXECUTE')
     OR NOT has_function_privilege('service_role', 'public.revoke_creem_template_purchase(text, text, timestamptz, text, text, text)', 'EXECUTE') THEN
    RAISE EXCEPTION 'GATE PT FAIL: service_role missing execute';
  END IF;
  IF has_function_privilege('anon', 'public.fulfill_creem_template_purchase(text, text, timestamptz, uuid, text, text[], text, boolean, uuid, text)', 'EXECUTE')
     OR has_function_privilege('authenticated', 'public.fulfill_creem_template_purchase(text, text, timestamptz, uuid, text, text[], text, boolean, uuid, text)', 'EXECUTE')
     OR has_function_privilege('public', 'public.fulfill_creem_template_purchase(text, text, timestamptz, uuid, text, text[], text, boolean, uuid, text)', 'EXECUTE')
     OR has_function_privilege('anon', 'public.revoke_creem_template_purchase(text, text, timestamptz, text, text, text)', 'EXECUTE')
     OR has_function_privilege('authenticated', 'public.revoke_creem_template_purchase(text, text, timestamptz, text, text, text)', 'EXECUTE')
     OR has_function_privilege('public', 'public.revoke_creem_template_purchase(text, text, timestamptz, text, text, text)', 'EXECUTE') THEN
    RAISE EXCEPTION 'GATE PT FAIL: non-service role can execute template RPC';
  END IF;
END $$;

-- 1. Bundle purchase creates multiple rows on one order and completes intent.
SELECT public.fulfill_creem_template_purchase(
  'evt_pt_bundle_1', 'checkout.completed', now(),
  '00000000-0000-4000-8000-00000000f901', 'ord_pt_bundle_1',
  ARRAY['fps-hud', 'pet-shop'], 'bundle-a', true, NULL, 'chk_pt_a'
);

-- 2. Replay of same event id must be a no-op even with different slugs.
SELECT public.fulfill_creem_template_purchase(
  'evt_pt_bundle_1', 'checkout.completed', now(),
  '00000000-0000-4000-8000-00000000f901', 'ord_pt_other',
  ARRAY['leaderboard'], 'bundle-z', false, NULL, NULL
);

-- 3. Active row from another order must NOT be overwritten.
SELECT public.fulfill_creem_template_purchase(
  'evt_pt_single_1', 'checkout.completed', now(),
  '00000000-0000-4000-8000-00000000f901', 'ord_pt_single_1',
  ARRAY['fps-hud'], NULL, false, NULL, NULL
);

DO $$
BEGIN
  IF (SELECT count(*) FROM public.purchased_templates WHERE user_id = '00000000-0000-4000-8000-00000000f901') <> 3 THEN
    RAISE EXCEPTION 'GATE PT FAIL: replay inserted unexpected rows';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.purchased_templates WHERE creem_order_id = 'ord_pt_bundle_1' AND template_slug = 'fps-hud' AND revoked_at IS NULL)
     OR NOT EXISTS (SELECT 1 FROM public.purchased_templates WHERE creem_order_id = 'ord_pt_single_1' AND template_slug = 'fps-hud' AND revoked_at IS NULL)
     OR (SELECT count(*) FROM public.purchased_templates WHERE user_id = '00000000-0000-4000-8000-00000000f901' AND template_slug = 'fps-hud') <> 2 THEN
    RAISE EXCEPTION 'GATE PT FAIL: independent active rows per order missing';
  END IF;
  IF (SELECT status FROM public.checkout_intents WHERE provider_checkout_id = 'chk_pt_a') <> 'completed' THEN
    RAISE EXCEPTION 'GATE PT FAIL: checkout intent not completed';
  END IF;
END $$;

-- 4. Refund revokes every row of that order only; subscription untouched.
SELECT public.revoke_creem_template_purchase(
  'evt_pt_refund_1', 'refund.created', now(),
  'ord_pt_bundle_1', 're_pt_1', 'refund'
);

DO $$
BEGIN
  IF (SELECT count(*) FROM public.purchased_templates WHERE creem_order_id = 'ord_pt_bundle_1' AND revoked_at IS NOT NULL AND revoked_reason = 'refund' AND creem_refund_id = 're_pt_1') <> 2 THEN
    RAISE EXCEPTION 'GATE PT FAIL: bundle rows not revoked together';
  END IF;
  IF (SELECT status FROM public.subscriptions WHERE provider_subscription_id = 'gate_pt_sub_keep') <> 'active' THEN
    RAISE EXCEPTION 'GATE PT FAIL: revoke changed subscriptions';
  END IF;
END $$;

-- 5. Out-of-order checkout.completed for the SAME revoked order must not reactivate.
SELECT public.fulfill_creem_template_purchase(
  'evt_pt_late_1', 'checkout.completed', now() - interval '1 hour',
  '00000000-0000-4000-8000-00000000f901', 'ord_pt_bundle_1',
  ARRAY['fps-hud', 'pet-shop'], 'bundle-a', true, NULL, NULL
);

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM public.purchased_templates WHERE creem_order_id = 'ord_pt_bundle_1' AND revoked_at IS NULL) THEN
    RAISE EXCEPTION 'GATE PT FAIL: out-of-order event reactivated revoked same-order row';
  END IF;
END $$;

-- 6. Repurchase on a NEW order reactivates revoked rows.
SELECT public.fulfill_creem_template_purchase(
  'evt_pt_rebuy_1', 'checkout.completed', now(),
  '00000000-0000-4000-8000-00000000f901', 'ord_pt_bundle_2',
  ARRAY['fps-hud'], 'bundle-a', false, NULL, NULL
);

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.purchased_templates WHERE creem_order_id = 'ord_pt_bundle_2' AND template_slug = 'fps-hud' AND revoked_at IS NULL) THEN
    RAISE EXCEPTION 'GATE PT FAIL: new order did not reactivate revoked row';
  END IF;
  IF (SELECT count(*) FROM public.processed_webhook_events WHERE event_id IN ('evt_pt_bundle_1', 'evt_pt_refund_1', 'evt_pt_late_1', 'evt_pt_rebuy_1') AND status = 'completed') <> 4 THEN
    RAISE EXCEPTION 'GATE PT FAIL: webhook events not claimed/completed';
  END IF;
END $$;

-- 7. Partial refund records manual review row only; entitlement stays active; replay and full-refund rejected.
SELECT public.record_creem_template_partial_refund(
  'evt_pt_partial_1', 'refund.created', now(),
  'ord_pt_bundle_2', 're_pt_partial_1', 500, 999
);
SELECT public.record_creem_template_partial_refund(
  'evt_pt_partial_1', 'refund.created', now(),
  'ord_pt_bundle_2', 're_pt_partial_1_dup', 400, 999
);

DO $$
BEGIN
  IF (SELECT count(*) FROM public.template_refund_reviews WHERE provider_event_id = 'evt_pt_partial_1') <> 1 THEN
    RAISE EXCEPTION 'GATE PT FAIL: partial refund review missing or duplicated';
  END IF;
  IF (SELECT revoked_at FROM public.purchased_templates WHERE creem_order_id = 'ord_pt_bundle_2') IS NOT NULL THEN
    RAISE EXCEPTION 'GATE PT FAIL: partial refund revoked template entitlement';
  END IF;
  IF has_function_privilege('anon', 'public.record_creem_template_partial_refund(text, text, timestamptz, text, text, integer, integer)', 'EXECUTE')
     OR has_function_privilege('authenticated', 'public.record_creem_template_partial_refund(text, text, timestamptz, text, text, integer, integer)', 'EXECUTE')
     OR NOT has_function_privilege('service_role', 'public.record_creem_template_partial_refund(text, text, timestamptz, text, text, integer, integer)', 'EXECUTE') THEN
    RAISE EXCEPTION 'GATE PT FAIL: partial refund RPC privilege misconfigured';
  END IF;

  BEGIN
    PERFORM public.record_creem_template_partial_refund(
      'evt_pt_full_bad', 'refund.created', now(),
      'ord_pt_bundle_2', 're_pt_full_bad', 999, 999
    );
    RAISE EXCEPTION 'GATE PT FAIL: full refund accepted by partial refund RPC';
  EXCEPTION
    WHEN OTHERS THEN
      IF SQLERRM NOT LIKE 'invalid_partial_refund_amounts:%' THEN RAISE; END IF;
  END;
  IF EXISTS (SELECT 1 FROM public.processed_webhook_events WHERE event_id = 'evt_pt_full_bad') THEN
    RAISE EXCEPTION 'GATE PT FAIL: rejected full refund claimed event';
  END IF;
END $$;

-- 8. Multi-order entitlement sources: independent rows, isolated revocation, cumulative partial refund.
SELECT public.fulfill_creem_template_purchase(
  'evt_pt_multi_1', 'checkout.completed', now(),
  '00000000-0000-4000-8000-00000000f901', 'ord_pt_multi_1',
  ARRAY['dialogue-system'], NULL, false, NULL, NULL
);
SELECT public.fulfill_creem_template_purchase(
  'evt_pt_multi_2', 'checkout.completed', now(),
  '00000000-0000-4000-8000-00000000f901', 'ord_pt_multi_2',
  ARRAY['dialogue-system'], NULL, false, NULL, NULL
);
SELECT public.revoke_creem_template_purchase(
  'evt_pt_multi_rev1', 'refund.created', now(),
  'ord_pt_multi_1', 're_pt_multi_1', 'refund'
);
-- Late/replayed checkout.completed for revoked order must not revive that order's row.
SELECT public.fulfill_creem_template_purchase(
  'evt_pt_multi_late', 'checkout.completed', now(),
  '00000000-0000-4000-8000-00000000f901', 'ord_pt_multi_1',
  ARRAY['dialogue-system'], NULL, false, NULL, NULL
);

DO $$
BEGIN
  IF (SELECT revoked_at FROM public.purchased_templates WHERE creem_order_id = 'ord_pt_multi_1') IS NULL THEN
    RAISE EXCEPTION 'GATE PT FAIL: revoked order row resurrected under per-order uniqueness';
  END IF;
  IF (SELECT revoked_at FROM public.purchased_templates WHERE creem_order_id = 'ord_pt_multi_2') IS NOT NULL
     OR (SELECT count(*) FROM public.purchased_templates WHERE user_id = '00000000-0000-4000-8000-00000000f901' AND template_slug = 'dialogue-system') <> 2 THEN
    RAISE EXCEPTION 'GATE PT FAIL: multi-order independent active rows broken';
  END IF;
END $$;

SELECT public.fulfill_creem_template_purchase(
  'evt_pt_cum_buy', 'checkout.completed', now(),
  '00000000-0000-4000-8000-00000000f901', 'ord_pt_cum_1',
  ARRAY['leaderboard'], NULL, false, NULL, NULL
);
SELECT public.record_creem_template_partial_refund('evt_pt_cum_1', 'refund.created', now(), 'ord_pt_cum_1', 're_cum_1', 400, 1000);
-- Duplicate event must not double-count the 400 refund.
SELECT public.record_creem_template_partial_refund('evt_pt_cum_1', 'refund.created', now(), 'ord_pt_cum_1', 're_cum_1', 400, 1000);

DO $$
BEGIN
  IF (SELECT revoked_at FROM public.purchased_templates WHERE creem_order_id = 'ord_pt_cum_1') IS NOT NULL THEN
    RAISE EXCEPTION 'GATE PT FAIL: single/replayed partial refund revoked entitlement early';
  END IF;
END $$;

SELECT public.record_creem_template_partial_refund('evt_pt_cum_2', 'refund.created', now(), 'ord_pt_cum_1', 're_cum_2', 600, 1000);
-- Further partial event on another order keeps multi-order isolation (and satisfies coverage id).
SELECT public.record_creem_template_partial_refund('evt_pt_cum_3', 'refund.created', now(), 'ord_pt_multi_2', 're_cum_3', 100, 1000);

DO $$
BEGIN
  IF (SELECT revoked_at FROM public.purchased_templates WHERE creem_order_id = 'ord_pt_cum_1') IS NULL
     OR (SELECT revoked_reason FROM public.purchased_templates WHERE creem_order_id = 'ord_pt_cum_1') <> 'refund' THEN
    RAISE EXCEPTION 'GATE PT FAIL: cumulative partial refunds reaching amount_paid did not revoke';
  END IF;
  IF (SELECT count(*) FROM public.template_refund_reviews WHERE creem_order_id = 'ord_pt_cum_1') <> 2 THEN
    RAISE EXCEPTION 'GATE PT FAIL: duplicate partial refund event duplicated review row';
  END IF;
  IF (SELECT revoked_at FROM public.purchased_templates WHERE creem_order_id = 'ord_pt_multi_2') IS NOT NULL THEN
    RAISE EXCEPTION 'GATE PT FAIL: other partial refund wrongly revoked active multi order';
  END IF;
END $$;

ROLLBACK;
