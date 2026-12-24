-- QA hardening: close PUBLIC policies/RPC access and add payment idempotency fields.
-- Apply only to an isolated staging project after review. Production requires separate approval.

-- PUBLIC policies with these names granted every role full table access.
drop policy if exists "Service role full access profiles" on public.profiles;
drop policy if exists "Service role full access subscriptions" on public.subscriptions;
drop policy if exists "Service role full access credits_logs" on public.credits_logs;
drop policy if exists "Service role full access projects" on public.projects;
drop policy if exists "Service role full access purchased_templates" on public.purchased_templates;

-- Profile plan, credits and Creem customer ownership are service-only.
drop policy if exists "Users can update own profile" on public.profiles;

revoke execute on function public.deduct_credit(uuid, integer, text) from public, anon, authenticated;
revoke execute on function public.add_credits(uuid, integer, text) from public, anon, authenticated;
revoke execute on function public.handle_new_user() from public, anon, authenticated;
revoke execute on function public.update_updated_at_column() from public, anon, authenticated;
grant execute on function public.deduct_credit(uuid, integer, text) to service_role;
grant execute on function public.add_credits(uuid, integer, text) to service_role;

create unique index if not exists profiles_creem_customer_id_key
  on public.profiles(creem_customer_id) where creem_customer_id is not null;

alter table public.subscriptions
  add column if not exists provider_event_created_at timestamptz;
alter table public.subscriptions
  drop constraint if exists unique_provider_event;
alter table public.subscriptions
  drop constraint if exists subscriptions_status_check;
alter table public.subscriptions
  add constraint subscriptions_status_check
  check (status in ('active', 'trialing', 'past_due', 'canceled', 'expired', 'unpaid', 'paused'));

create table if not exists public.processed_webhook_events (
  provider text not null default 'creem',
  event_id text not null,
  event_type text,
  status text not null default 'processing' check (status in ('processing', 'completed', 'failed')),
  provider_event_created_at timestamptz,
  attempts integer not null default 1 check (attempts > 0),
  last_error text,
  processed_at timestamptz not null default now(),
  primary key (provider, event_id)
);
alter table public.processed_webhook_events enable row level security;

alter table public.generations
  add column if not exists client_request_id text;
create unique index if not exists generations_user_client_req_unique
  on public.generations(user_id, client_request_id)
  where client_request_id is not null;

create table if not exists public.checkout_intents (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  kind text not null check (kind in ('subscription', 'template')),
  product_ref text not null,
  provider_checkout_id text unique,
  checkout_url text,
  status text not null default 'pending' check (status in ('pending', 'completed', 'expired', 'failed')),
  expires_at timestamptz,
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index if not exists checkout_intents_one_pending_per_user_kind
  on public.checkout_intents(user_id, kind) where status = 'pending';
create index if not exists idx_checkout_intents_user_status
  on public.checkout_intents(user_id, status, created_at desc);
alter table public.checkout_intents enable row level security;
drop policy if exists "Users can read own checkout intents" on public.checkout_intents;
create policy "Users can read own checkout intents"
  on public.checkout_intents for select
  using (auth.uid() = user_id);

-- Serialize one subscription event with profile aggregation in a single transaction.
create or replace function public.apply_creem_subscription_event(
  p_user_id uuid,
  p_event_id text,
  p_event_type text,
  p_event_created_at timestamptz,
  p_subscription_id text,
  p_customer_id text,
  p_status text,
  p_period_start timestamptz,
  p_period_end timestamptz
) returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_claimed_event_id text;
  v_previous_event_at timestamptz;
  v_previous_event_id text;
  v_existing_user_id uuid;
  v_customer_owner_id uuid;
  v_is_pro boolean;
begin
  perform pg_advisory_xact_lock(hashtext(p_user_id::text));

  insert into public.processed_webhook_events (
    provider, event_id, event_type, provider_event_created_at
  ) values (
    'creem', p_event_id, p_event_type, p_event_created_at
  )
  on conflict (provider, event_id) do nothing
  returning event_id into v_claimed_event_id;
  if v_claimed_event_id is null then
    return;
  end if;

  if p_status not in ('active', 'trialing', 'past_due', 'canceled', 'expired', 'unpaid', 'paused') then
    raise exception 'unsupported subscription status: %', p_status;
  end if;

  select user_id, provider_event_created_at, provider_event_id
    into v_existing_user_id, v_previous_event_at, v_previous_event_id
    from public.subscriptions
    where provider_subscription_id = p_subscription_id;
  if v_existing_user_id is not null and v_existing_user_id <> p_user_id then
    raise exception 'subscription_owner_mismatch';
  end if;

  select id into v_customer_owner_id
    from public.profiles
    where creem_customer_id = p_customer_id and id <> p_user_id;
  if v_customer_owner_id is not null then
    raise exception 'creem_customer_owner_mismatch';
  end if;

  if v_previous_event_at is not null
    and p_event_created_at is not null
    and (
      p_event_created_at < v_previous_event_at
      or (p_event_created_at = v_previous_event_at and p_event_id <= coalesce(v_previous_event_id, ''))
    ) then
    update public.processed_webhook_events
      set status = 'completed', processed_at = now()
      where provider = 'creem' and event_id = p_event_id;
    return;
  end if;

  insert into public.subscriptions (
    user_id, plan, status, provider, provider_subscription_id,
    provider_customer_id, provider_event_id, provider_event_created_at,
    current_period_start, current_period_end, updated_at
  ) values (
    p_user_id, 'Pro', p_status, 'creem', p_subscription_id,
    p_customer_id, p_event_id, p_event_created_at,
    p_period_start, p_period_end, now()
  )
  on conflict (provider_subscription_id) do update set
    status = excluded.status,
    provider_customer_id = excluded.provider_customer_id,
    provider_event_id = excluded.provider_event_id,
    provider_event_created_at = excluded.provider_event_created_at,
    current_period_start = excluded.current_period_start,
    current_period_end = excluded.current_period_end,
    updated_at = now();

  select coalesce(bool_or(
    (status in ('active', 'trialing') or (status = 'canceled' and current_period_end > now()))
    and (current_period_end is null or current_period_end > now())
  ), false)
    into v_is_pro
    from public.subscriptions
    where user_id = p_user_id;

  update public.profiles
    set plan = case when v_is_pro then 'Pro' else 'Free' end,
        creem_customer_id = coalesce(p_customer_id, creem_customer_id),
        updated_at = now()
    where id = p_user_id;

  update public.processed_webhook_events
    set status = 'completed', processed_at = now()
    where provider = 'creem' and event_id = p_event_id;
end;
$$;

revoke execute on function public.apply_creem_subscription_event(
  uuid, text, text, timestamptz, text, text, text, timestamptz, timestamptz
) from public, anon, authenticated;
grant execute on function public.apply_creem_subscription_event(
  uuid, text, text, timestamptz, text, text, text, timestamptz, timestamptz
) to service_role;

create or replace function public.reserve_generation_credit(
  p_generation_id uuid,
  p_user_id uuid,
  p_is_free_first boolean
) returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_plan text;
  v_credits integer;
  v_inflight integer;
begin
  perform pg_advisory_xact_lock(hashtext(p_user_id::text));

  update public.generations
    set status = 'failed', is_free_first = false
    where user_id = p_user_id
      and status = 'streaming'
      and created_at < now() - interval '15 minutes';

  select plan into v_plan from public.profiles where id = p_user_id for update;
  if p_is_free_first or v_plan = 'Pro' then
    return true;
  end if;

  select credits_remaining into v_credits from public.profiles where id = p_user_id;
  select count(*) into v_inflight
    from public.generations
    where user_id = p_user_id and status = 'streaming';

  if v_credits < v_inflight then
    update public.generations set status = 'failed' where id = p_generation_id;
    return false;
  end if;
  return true;
end;
$$;

revoke execute on function public.reserve_generation_credit(uuid, uuid, boolean) from public, anon, authenticated;
grant execute on function public.reserve_generation_credit(uuid, uuid, boolean) to service_role;

create or replace function public.settle_generation(
  p_generation_id uuid,
  p_user_id uuid,
  p_is_free_first boolean
) returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_generation public.generations%rowtype;
  v_plan text;
  v_charged boolean := false;
begin
  perform pg_advisory_xact_lock(hashtext(p_user_id::text));
  select * into v_generation from public.generations
    where id = p_generation_id and user_id = p_user_id for update;
  if not found then
    return 'not_found';
  end if;
  if v_generation.status in ('cancelled', 'refunded', 'failed', 'completed') then
    return v_generation.status;
  end if;

  select plan into v_plan from public.profiles where id = p_user_id;
  if not p_is_free_first and v_plan <> 'Pro' then
    begin
      perform public.deduct_credit(p_user_id, 1, 'ai_generate');
      v_charged := true;
    exception
      when raise_exception then
        if SQLERRM <> 'insufficient_credits' then
          raise;
        end if;
        update public.generations set status = 'failed', charged = false where id = p_generation_id;
        return 'insufficient_credits';
    end;
  end if;

  update public.generations
    set status = 'completed', charged = v_charged
    where id = p_generation_id;
  return 'completed';
end;
$$;

revoke execute on function public.settle_generation(uuid, uuid, boolean) from public, anon, authenticated;
grant execute on function public.settle_generation(uuid, uuid, boolean) to service_role;

create or replace function public.fail_generation(
  p_generation_id uuid,
  p_user_id uuid
) returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.generations
    set status = 'failed', charged = false, is_free_first = false
    where id = p_generation_id and user_id = p_user_id and status = 'streaming';
end;
$$;

revoke execute on function public.fail_generation(uuid, uuid) from public, anon, authenticated;
grant execute on function public.fail_generation(uuid, uuid) to service_role;

create or replace function public.claim_generation_refund(
  p_generation_id uuid,
  p_user_id uuid,
  p_reason text
) returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_generation public.generations%rowtype;
  v_balance integer;
begin
  perform pg_advisory_xact_lock(hashtext(p_user_id::text));
  select * into v_generation from public.generations
    where id = p_generation_id and user_id = p_user_id for update;
  if not found then
    raise exception 'generation_not_found';
  end if;
  if v_generation.status = 'refunded' then
    select credits_remaining into v_balance from public.profiles where id = p_user_id;
    return v_balance;
  end if;
  if v_generation.status not in ('completed', 'cancelled') or not v_generation.charged then
    raise exception 'refund_not_claimable';
  end if;
  if (select count(*) from public.credits_logs
      where user_id = p_user_id
        and reason in ('ai_generate_cancel', 'ai_generate_parse_failed')
        and created_at > now() - interval '1 day') >= 3 then
    raise exception 'refund_rate_limited';
  end if;

  update public.generations
    set status = 'refunded', charged = false, is_free_first = false
    where id = p_generation_id;
  perform public.add_credits(p_user_id, 1, p_reason);
  select credits_remaining into v_balance from public.profiles where id = p_user_id;
  return v_balance;
end;
$$;

revoke execute on function public.claim_generation_refund(uuid, uuid, text) from public, anon, authenticated;
grant execute on function public.claim_generation_refund(uuid, uuid, text) to service_role;

create or replace function public.cancel_generation(
  p_generation_id uuid,
  p_user_id uuid
) returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_generation public.generations%rowtype;
begin
  perform pg_advisory_xact_lock(hashtext(p_user_id::text));
  select * into v_generation from public.generations
    where id = p_generation_id and user_id = p_user_id for update;
  if not found then
    return 'not_found';
  end if;
  if v_generation.status = 'refunded' then
    return 'refunded';
  end if;
  if v_generation.status = 'cancelled' then
    return 'cancelled';
  end if;
  if v_generation.status = 'streaming' then
    update public.generations
      set status = 'cancelled', charged = false, is_free_first = false
      where id = p_generation_id;
    return 'cancelled';
  end if;
  if v_generation.status = 'completed' and v_generation.charged then
    perform public.claim_generation_refund(p_generation_id, p_user_id, 'ai_generate_cancel');
    return 'refunded';
  end if;
  return 'not_found';
end;
$$;

revoke execute on function public.cancel_generation(uuid, uuid) from public, anon, authenticated;
grant execute on function public.cancel_generation(uuid, uuid) to service_role;

-- A cancellation may arrive before moderation finishes and before a generation row exists.
-- The cancelled row acts as a tombstone; initialization and cancellation share the same user lock.
create or replace function public.initialize_generation(
  p_user_id uuid,
  p_client_request_id text,
  p_prompt text,
  p_gui_type text,
  p_style text,
  p_device text
) returns table (generation_id uuid, claimed_free_first boolean, outcome text)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_generation public.generations%rowtype;
  v_is_free_first boolean;
begin
  if p_client_request_id is null or btrim(p_client_request_id) = '' then
    raise exception 'client_request_id_required';
  end if;

  perform pg_advisory_xact_lock(hashtext(p_user_id::text));
  select * into v_generation from public.generations
    where user_id = p_user_id and client_request_id = p_client_request_id
    for update;
  if found then
    if v_generation.status = 'cancelled' then
      return query select v_generation.id, false, 'cancelled';
    else
      return query select v_generation.id, v_generation.is_free_first, 'duplicate';
    end if;
    return;
  end if;

  v_is_free_first := not exists(
    select 1 from public.generations as g where g.user_id = p_user_id and g.is_free_first
  );
  insert into public.generations (
    user_id, prompt, gui_type, style, device, client_request_id, is_free_first
  ) values (
    p_user_id, p_prompt, p_gui_type, p_style, p_device, p_client_request_id, v_is_free_first
  ) returning * into v_generation;

  return query select v_generation.id, v_generation.is_free_first, 'created';
end;
$$;

revoke execute on function public.initialize_generation(uuid, text, text, text, text, text) from public, anon, authenticated;
grant execute on function public.initialize_generation(uuid, text, text, text, text, text) to service_role;

create or replace function public.cancel_generation_request(
  p_generation_id uuid,
  p_client_request_id text,
  p_user_id uuid
) returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_generation public.generations%rowtype;
begin
  if p_generation_id is null and (p_client_request_id is null or btrim(p_client_request_id) = '') then
    return 'not_found';
  end if;

  perform pg_advisory_xact_lock(hashtext(p_user_id::text));
  if p_generation_id is not null then
    return public.cancel_generation(p_generation_id, p_user_id);
  end if;

  select * into v_generation from public.generations
    where user_id = p_user_id and client_request_id = p_client_request_id
    for update;
  if not found then
    insert into public.generations (
      user_id, prompt, client_request_id, status, charged, is_free_first
    ) values (
      p_user_id, '', p_client_request_id, 'cancelled', false, false
    );
    return 'cancelled';
  end if;

  return public.cancel_generation(v_generation.id, p_user_id);
end;
$$;

revoke execute on function public.cancel_generation_request(uuid, text, uuid) from public, anon, authenticated;
grant execute on function public.cancel_generation_request(uuid, text, uuid) to service_role;
