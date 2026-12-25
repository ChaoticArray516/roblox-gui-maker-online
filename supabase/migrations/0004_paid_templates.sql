-- Migration: 0004_paid_templates
-- Paid template / bundle fulfillment and revocation.
-- Apply on staging first; service_role-only RPCs execute atomically.

alter table public.purchased_templates
  add column if not exists bundle_slug text;
alter table public.purchased_templates
  add column if not exists discount_applied boolean not null default false;
alter table public.purchased_templates
  add column if not exists revoked_at timestamptz;
alter table public.purchased_templates
  add column if not exists revoked_reason text;
alter table public.purchased_templates
  add column if not exists revoked_event_id text;
alter table public.purchased_templates
  add column if not exists creem_refund_id text;

alter table public.purchased_templates
  drop constraint if exists purchased_templates_revoked_reason_check;
alter table public.purchased_templates
  add constraint purchased_templates_revoked_reason_check
  check (revoked_reason is null or revoked_reason in ('refund', 'dispute'));

create index if not exists idx_purchased_templates_creem_order_id
  on public.purchased_templates(creem_order_id);

alter table public.purchased_templates enable row level security;
drop policy if exists "Users can read own purchased templates" on public.purchased_templates;
create policy "Users can read own purchased templates"
  on public.purchased_templates for select
  using (auth.uid() = user_id);

alter table public.checkout_intents
  drop constraint if exists checkout_intents_kind_check;
alter table public.checkout_intents
  add constraint checkout_intents_kind_check
  check (kind in ('subscription', 'template', 'bundle'));

drop index if exists public.checkout_intents_one_pending_per_user_kind;
create unique index if not exists checkout_intents_one_pending_per_user_kind_product
  on public.checkout_intents(user_id, kind, product_ref) where status = 'pending';

create or replace function public.fulfill_creem_template_purchase(
  p_event_id text,
  p_event_type text,
  p_event_created_at timestamptz,
  p_user_id uuid,
  p_order_id text,
  p_slugs text[],
  p_bundle_slug text default null,
  p_discount_applied boolean default false,
  p_checkout_intent_id uuid default null,
  p_provider_checkout_id text default null
) returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_claimed_event_id text;
begin
  perform pg_advisory_xact_lock(hashtext('template-order:' || p_order_id));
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

  insert into public.purchased_templates (
    user_id, template_slug, creem_order_id, bundle_slug, discount_applied
  )
  select distinct p_user_id, s.slug, p_order_id, p_bundle_slug, coalesce(p_discount_applied, false)
    from unnest(p_slugs) as s(slug)
   where s.slug is not null and btrim(s.slug) <> ''
  on conflict (user_id, template_slug) do update set
    creem_order_id = excluded.creem_order_id,
    bundle_slug = excluded.bundle_slug,
    discount_applied = excluded.discount_applied,
    purchased_at = now(),
    revoked_at = null,
    revoked_reason = null,
    revoked_event_id = null,
    creem_refund_id = null
  where purchased_templates.revoked_at is not null
    and purchased_templates.creem_order_id is distinct from p_order_id;

  if p_checkout_intent_id is not null or p_provider_checkout_id is not null then
    update public.checkout_intents
       set status = 'completed', completed_at = now(), updated_at = now()
     where (p_checkout_intent_id is not null and id = p_checkout_intent_id)
        or (p_provider_checkout_id is not null and provider_checkout_id = p_provider_checkout_id);
  end if;

  update public.processed_webhook_events
     set status = 'completed', processed_at = now()
   where provider = 'creem' and event_id = p_event_id;
end;
$$;

revoke execute on function public.fulfill_creem_template_purchase(
  text, text, timestamptz, uuid, text, text[], text, boolean, uuid, text
) from public, anon, authenticated;
grant execute on function public.fulfill_creem_template_purchase(
  text, text, timestamptz, uuid, text, text[], text, boolean, uuid, text
) to service_role;

create or replace function public.revoke_creem_template_purchase(
  p_event_id text,
  p_event_type text,
  p_event_created_at timestamptz,
  p_order_id text,
  p_refund_id text default null,
  p_reason text default 'refund'
) returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_claimed_event_id text;
begin
  if p_reason not in ('refund', 'dispute') then
    raise exception 'invalid_revoke_reason: %', p_reason;
  end if;

  perform pg_advisory_xact_lock(hashtext('template-order:' || p_order_id));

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

  update public.purchased_templates
     set revoked_at = coalesce(revoked_at, now()),
         revoked_reason = p_reason,
         revoked_event_id = p_event_id,
         creem_refund_id = coalesce(p_refund_id, creem_refund_id)
   where creem_order_id = p_order_id
     and revoked_at is null;

  update public.processed_webhook_events
     set status = 'completed', processed_at = now()
   where provider = 'creem' and event_id = p_event_id;
end;
$$;

revoke execute on function public.revoke_creem_template_purchase(
  text, text, timestamptz, text, text, text
) from public, anon, authenticated;
grant execute on function public.revoke_creem_template_purchase(
  text, text, timestamptz, text, text, text
) to service_role;

create table if not exists public.template_refund_reviews (
  id uuid default gen_random_uuid() primary key,
  provider_event_id text unique not null,
  creem_order_id text not null,
  creem_refund_id text,
  refund_amount integer not null check (refund_amount > 0),
  amount_paid integer not null check (amount_paid > 0),
  status text not null default 'pending' check (status in ('pending', 'resolved')),
  review_notes text,
  created_at timestamptz default now(),
  resolved_at timestamptz
);

create index if not exists idx_template_refund_reviews_order
  on public.template_refund_reviews(creem_order_id);
create index if not exists idx_template_refund_reviews_status
  on public.template_refund_reviews(status);

alter table public.template_refund_reviews enable row level security;
revoke insert, update, delete on public.template_refund_reviews from public, anon, authenticated;

create or replace function public.record_creem_template_partial_refund(
  p_event_id text,
  p_event_type text,
  p_event_created_at timestamptz,
  p_order_id text,
  p_refund_id text,
  p_refund_amount integer,
  p_amount_paid integer
) returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_claimed_event_id text;
begin
  if p_refund_amount is null or p_refund_amount <= 0
     or p_amount_paid is null or p_amount_paid <= 0
     or p_refund_amount >= p_amount_paid then
    raise exception 'invalid_partial_refund_amounts: refund=% paid=%', p_refund_amount, p_amount_paid
      using errcode = '22023';
  end if;

  perform pg_advisory_xact_lock(hashtext('template-order:' || p_order_id));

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

  insert into public.template_refund_reviews (
    provider_event_id, creem_order_id, creem_refund_id, refund_amount, amount_paid
  ) values (
    p_event_id, p_order_id, p_refund_id, p_refund_amount, p_amount_paid
  );

  update public.processed_webhook_events
     set status = 'completed', processed_at = now()
   where provider = 'creem' and event_id = p_event_id;
end;
$$;

revoke execute on function public.record_creem_template_partial_refund(
  text, text, timestamptz, text, text, integer, integer
) from public, anon, authenticated;
grant execute on function public.record_creem_template_partial_refund(
  text, text, timestamptz, text, text, integer, integer
) to service_role;
