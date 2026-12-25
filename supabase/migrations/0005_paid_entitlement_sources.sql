-- Migration: 0005_paid_entitlement_sources
-- Multi-order entitlement sources and cumulative partial-refund revocation.

alter table public.purchased_templates
  drop constraint if exists unique_user_template;
alter table public.purchased_templates
  drop constraint if exists unique_user_template_order;
alter table public.purchased_templates
  add constraint unique_user_template_order unique (user_id, template_slug, creem_order_id);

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
  on conflict (user_id, template_slug, creem_order_id) do nothing;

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
  v_total_refunded bigint;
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

  select coalesce(sum(refund_amount), 0) into v_total_refunded
    from public.template_refund_reviews
   where creem_order_id = p_order_id;

  if v_total_refunded >= p_amount_paid then
    update public.purchased_templates
       set revoked_at = coalesce(revoked_at, now()),
           revoked_reason = 'refund',
           revoked_event_id = p_event_id,
           creem_refund_id = coalesce(p_refund_id, creem_refund_id)
     where creem_order_id = p_order_id
       and revoked_at is null;
  end if;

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
