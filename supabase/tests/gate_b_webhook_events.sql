-- Isolated staging only. Webhook replay, timestamp ordering and multi-subscription aggregation.
BEGIN;
INSERT INTO auth.users (id, instance_id, aud, role, email, encrypted_password, email_confirmed_at, created_at, updated_at, raw_app_meta_data, raw_user_meta_data)
VALUES ('00000000-0000-4000-8000-00000000f001', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'gate-b-webhook@example.invalid', '', now(), now(), now(), '{"provider":"email","providers":["email"]}'::jsonb, '{}'::jsonb);

SELECT public.apply_creem_subscription_event(
  '00000000-0000-4000-8000-00000000f001', 'gate_b_evt_b', 'subscription.active',
  '2026-12-24T04:00:00Z', 'gate_b_sub_1', 'gate_b_customer_1', 'active',
  '2026-12-24T04:00:00Z', '2027-01-24T04:00:00Z'
);

DO $$
BEGIN
  IF (SELECT plan FROM public.profiles WHERE id = '00000000-0000-4000-8000-00000000f001') <> 'Pro' THEN
    RAISE EXCEPTION 'GATE B FAIL: active webhook did not enable Pro';
  END IF;
END $$;

-- Exact replay must no-op even when the payload differs.
SELECT public.apply_creem_subscription_event(
  '00000000-0000-4000-8000-00000000f001', 'gate_b_evt_b', 'subscription.canceled',
  '2026-12-24T04:00:00Z', 'gate_b_sub_1', 'gate_b_customer_1', 'canceled',
  '2026-12-24T04:00:00Z', '2027-01-24T04:00:00Z'
);
-- Older and same-second lower event IDs must not replace the newer state.
SELECT public.apply_creem_subscription_event(
  '00000000-0000-4000-8000-00000000f001', 'gate_b_evt_older', 'subscription.canceled',
  '2026-12-24T03:59:59Z', 'gate_b_sub_1', 'gate_b_customer_1', 'canceled',
  '2026-12-24T04:00:00Z', '2027-01-24T04:00:00Z'
);
SELECT public.apply_creem_subscription_event(
  '00000000-0000-4000-8000-00000000f001', 'gate_b_evt_a', 'subscription.canceled',
  '2026-12-24T04:00:00Z', 'gate_b_sub_1', 'gate_b_customer_1', 'canceled',
  '2026-12-24T04:00:00Z', '2027-01-24T04:00:00Z'
);

DO $$
BEGIN
  IF (SELECT status FROM public.subscriptions WHERE provider_subscription_id = 'gate_b_sub_1') <> 'active' THEN
    RAISE EXCEPTION 'GATE B FAIL: replay/older/lower event changed active subscription';
  END IF;
  IF (SELECT count(*) FROM public.processed_webhook_events WHERE provider = 'creem' AND event_id LIKE 'gate_b_evt_%') <> 3 THEN
    RAISE EXCEPTION 'GATE B FAIL: replay must be claimed exactly once';
  END IF;
END $$;

-- A same-second higher event ID wins; canceled before period end retains Pro.
SELECT public.apply_creem_subscription_event(
  '00000000-0000-4000-8000-00000000f001', 'gate_b_evt_z', 'subscription.scheduled_cancel',
  '2026-12-24T04:00:00Z', 'gate_b_sub_1', 'gate_b_customer_1', 'canceled',
  '2026-12-24T04:00:00Z', '2027-01-24T04:00:00Z'
);
-- A second expired subscription must not downgrade the still-valid canceled one.
SELECT public.apply_creem_subscription_event(
  '00000000-0000-4000-8000-00000000f001', 'gate_b_evt_z2', 'subscription.expired',
  '2026-12-24T04:00:01Z', 'gate_b_sub_2', 'gate_b_customer_1', 'expired',
  '2026-11-24T04:00:00Z', '2026-12-24T04:00:00Z'
);

DO $$
BEGIN
  IF (SELECT status FROM public.subscriptions WHERE provider_subscription_id = 'gate_b_sub_1') <> 'canceled' THEN
    RAISE EXCEPTION 'GATE B FAIL: same-second higher event did not win';
  END IF;
  IF (SELECT plan FROM public.profiles WHERE id = '00000000-0000-4000-8000-00000000f001') <> 'Pro' THEN
    RAISE EXCEPTION 'GATE B FAIL: expired second subscription downgraded valid Pro access';
  END IF;
  IF (SELECT count(*) FROM public.processed_webhook_events WHERE provider = 'creem' AND event_id LIKE 'gate_b_evt_%' AND status = 'completed') <> 5 THEN
    RAISE EXCEPTION 'GATE B FAIL: processed webhook event count/status mismatch';
  END IF;
END $$;

ROLLBACK;
