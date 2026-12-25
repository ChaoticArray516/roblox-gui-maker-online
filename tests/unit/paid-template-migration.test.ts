import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const sql = readFileSync("supabase/migrations/0004_paid_templates.sql", "utf8");
const gate = readFileSync("supabase/tests/gate_paid_templates.sql", "utf8");

const fulfillSig = "public.fulfill_creem_template_purchase(\n  text, text, timestamptz, uuid, text, text[], text, boolean, uuid, text\n)";
const revokeSig = "public.revoke_creem_template_purchase(\n  text, text, timestamptz, text, text, text\n)";

test("0004 extends purchased_templates and checkout_intents without weakening RLS", () => {
  assert(sql.includes("add column if not exists bundle_slug text"));
  assert(sql.includes("add column if not exists discount_applied boolean not null default false"));
  assert(sql.includes("add column if not exists revoked_at timestamptz"));
  assert(sql.includes("add column if not exists revoked_reason text"));
  assert(sql.includes("add column if not exists revoked_event_id text"));
  assert(sql.includes("add column if not exists creem_refund_id text"));
  assert(sql.includes("revoked_reason in ('refund', 'dispute')"));
  assert(sql.includes("on public.purchased_templates(creem_order_id)"));
  assert(!sql.includes("Users can read own purchased templates\"\n  on public.purchased_templates for select\n  using (false"));
  assert(sql.includes('drop policy if exists "Users can read own purchased templates"'));
  assert(sql.includes("using (auth.uid() = user_id)"));
  assert(!sql.includes("for insert\n  with check (auth.uid()"));
  assert(sql.includes("drop constraint if exists checkout_intents_kind_check"));
  assert(sql.includes("check (kind in ('subscription', 'template', 'bundle'))"));
  assert(sql.includes("drop index if exists public.checkout_intents_one_pending_per_user_kind"));
  assert(sql.includes("on public.checkout_intents(user_id, kind, product_ref) where status = 'pending'"));
});

test("fulfill is security definer, claims events, preserves active and same-order revoked rows", () => {
  const body = sql.split("create or replace function public.fulfill_creem_template_purchase(")[1]
    .split("create or replace function public.revoke_creem_template_purchase(")[0];
  assert(body.includes("security definer\nset search_path = ''"));
  assert(body.includes("pg_advisory_xact_lock"));
  assert(body.includes("insert into public.processed_webhook_events"));
  assert(body.includes("on conflict (provider, event_id) do nothing"));
  assert(body.includes("on conflict (user_id, template_slug) do update"));
  assert(body.includes("where purchased_templates.revoked_at is not null"));
  assert(body.includes("purchased_templates.creem_order_id is distinct from p_order_id"));
  assert(body.includes("update public.checkout_intents"));
  assert(body.includes("set status = 'completed'"));
});

test("revoke soft-revokes by order and both RPCs are service_role only", () => {
  const body = sql.split("create or replace function public.revoke_creem_template_purchase(")[1];
  assert(body.includes("security definer\nset search_path = ''"));
  assert(body.includes("revoked_at = coalesce(revoked_at, now())"));
  assert(!body.includes("delete from"));
  assert(!body.includes("update public.subscriptions"));
  for (const sig of [fulfillSig, revokeSig]) {
    assert(sql.includes(`revoke execute on function ${sig} from public, anon, authenticated;`), sig);
    assert(sql.includes(`grant execute on function ${sig} to service_role;`), sig);
  }
});

test("partial refund review table and RPC quarantine partial refunds without touching entitlements", () => {
  assert(sql.includes("create table if not exists public.template_refund_reviews"));
  assert(sql.includes("provider_event_id text unique not null"));
  assert(sql.includes("refund_amount integer not null check (refund_amount > 0)"));
  assert(sql.includes("amount_paid integer not null check (amount_paid > 0)"));
  assert(sql.includes("check (status in ('pending', 'resolved'))"));
  assert(sql.includes("alter table public.template_refund_reviews enable row level security"));
  assert(!/policy[\s\S]{0,120}on public\.template_refund_reviews[\s\S]{0,40}for (insert|update|delete|all)/i.test(sql));

  const body = sql.split("create or replace function public.record_creem_template_partial_refund(")[1]
    .split("revoke execute on function public.record_creem_template_partial_refund(")[0];
  assert(body.includes("security definer\nset search_path = ''"));
  assert(body.includes("pg_advisory_xact_lock"));
  assert(body.includes("on conflict (provider, event_id) do nothing"));
  assert(body.includes("p_refund_amount >= p_amount_paid"));
  assert(body.includes("insert into public.template_refund_reviews"));
  assert(!body.includes("update public.purchased_templates"));
  assert(!body.includes("update public.subscriptions"));
  assert(!body.includes("delete from"));
  const sig = "public.record_creem_template_partial_refund(\n  text, text, timestamptz, text, text, integer, integer\n)";
  assert(sql.includes(`revoke execute on function ${sig} from public, anon, authenticated;`));
  assert(sql.includes(`grant execute on function ${sig} to service_role;`));

  assert(gate.includes("record_creem_template_partial_refund"));
  assert(gate.includes("template_refund_reviews"));
});

test("staging gate script runs in BEGIN/ROLLBACK and covers lifecycle and permissions", () => {
  assert(gate.split("\n").find((line) => line.trim() && !line.trim().startsWith("--")) === "BEGIN;");
  assert(gate.trim().endsWith("ROLLBACK;"));
  for (const token of [
    "fulfill_creem_template_purchase",
    "revoke_creem_template_purchase",
    "has_function_privilege",
    "service_role",
    "anon",
    "authenticated",
    "subscriptions",
    "checkout_intents",
    "ROLLBACK",
  ]) {
    assert(gate.includes(token), token);
  }
});
