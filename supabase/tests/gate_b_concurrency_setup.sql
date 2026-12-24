-- Isolated staging only. Creates persistent fixtures for two-session tests; cleanup afterwards.
BEGIN;
INSERT INTO auth.users (id, instance_id, aud, role, email, encrypted_password, email_confirmed_at, created_at, updated_at, raw_app_meta_data, raw_user_meta_data)
VALUES
  ('00000000-0000-4000-8000-00000000d101', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'gate-b-concurrency-1@example.invalid', '', now(), now(), now(), '{"provider":"email","providers":["email"]}'::jsonb, '{}'::jsonb),
  ('00000000-0000-4000-8000-00000000d102', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'gate-b-concurrency-2@example.invalid', '', now(), now(), now(), '{"provider":"email","providers":["email"]}'::jsonb, '{}'::jsonb);
UPDATE public.profiles SET credits_remaining = 1 WHERE id = '00000000-0000-4000-8000-00000000d102';
INSERT INTO public.generations (id, user_id, prompt, status, charged, is_free_first, client_request_id)
VALUES
  ('00000000-0000-4000-8000-00000000e001', '00000000-0000-4000-8000-00000000d101', 'gate_b settle then cancel', 'streaming', false, false, 'gate_b_e001'),
  ('00000000-0000-4000-8000-00000000e002', '00000000-0000-4000-8000-00000000d101', 'gate_b cancel then settle', 'streaming', false, false, 'gate_b_e002'),
  ('00000000-0000-4000-8000-00000000e003', '00000000-0000-4000-8000-00000000d102', 'gate_b reserve first', 'streaming', false, false, 'gate_b_e003'),
  ('00000000-0000-4000-8000-00000000e004', '00000000-0000-4000-8000-00000000d102', 'gate_b reserve second', 'streaming', false, false, 'gate_b_e004');
COMMIT;
