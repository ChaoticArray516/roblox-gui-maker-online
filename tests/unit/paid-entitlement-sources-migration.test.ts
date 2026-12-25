import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const sql = readFileSync("supabase/migrations/0005_paid_entitlement_sources.sql", "utf8");
const gate = readFileSync("supabase/tests/gate_paid_templates.sql", "utf8");

const fulfillSig = "public.fulfill_creem_template_purchase(\n  text, text, timestamptz, uuid, text, text[], text, boolean, uuid, text\n)";
const partialSig = "public.record_creem_template_partial_refund(\n  text, text, timestamptz, text, text, integer, integer\n)";

test("0005 replaces single-row uniqueness with per-order uniqueness", () => {
  assert(sql.includes("drop constraint if exists unique_user_template"));
  assert(sql.includes("unique (user_id, template_slug, creem_order_id)"));
});

test("0005 fulfill inserts independent order rows without reviving same-order revocations", () => {
  const body = sql.split("create or replace function public.fulfill_creem_template_purchase(")[1]
    .split("create or replace function public.record_creem_template_partial_refund(")[0];
  assert(body.includes("security definer\nset search_path = ''"));
  assert(body.includes("pg_advisory_xact_lock"));
  assert(body.includes("on conflict (provider, event_id) do nothing"));
  assert(body.includes("on conflict (user_id, template_slug, creem_order_id) do nothing"));
  assert(!body.includes("do update set"));
  assert(body.includes("update public.checkout_intents"));
  assert(sql.includes(`revoke execute on function ${fulfillSig} from public, anon, authenticated;`));
  assert(sql.includes(`grant execute on function ${fulfillSig} to service_role;`));
});

test("0005 partial refund accumulates review amounts and soft-revokes only when sum >= amount_paid", () => {
  const body = sql.split("create or replace function public.record_creem_template_partial_refund(")[1];
  assert(body.includes("security definer\nset search_path = ''"));
  assert(body.includes("pg_advisory_xact_lock"));
  assert(body.includes("p_refund_amount >= p_amount_paid"));
  assert(body.includes("sum(refund_amount)"));
  assert(body.includes("where creem_order_id = p_order_id"));
  assert(body.includes("if v_total_refunded >= p_amount_paid then"));
  assert(body.includes("revoked_reason = 'refund'"));
  assert(body.includes("on conflict (provider, event_id) do nothing"));
  assert(!body.includes("subscriptions"));
  assert(sql.includes(`revoke execute on function ${partialSig} from public, anon, authenticated;`));
  assert(sql.includes(`grant execute on function ${partialSig} to service_role;`));
});

test("gate covers multi-order independence, no resurrection, cumulative partial refund and event dedupe", () => {
  assert(gate.trim().endsWith("ROLLBACK;"));
  for (const token of ["ord_pt_multi_1", "ord_pt_multi_2", "ord_pt_cum_1", "evt_pt_cum_1", "evt_pt_cum_2", "evt_pt_cum_3"]) {
    assert(gate.includes(token), token);
  }
});
