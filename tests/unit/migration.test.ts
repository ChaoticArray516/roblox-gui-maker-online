import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const sql = readFileSync("supabase/migrations/0003_qa_hardening.sql", "utf8");

test("migration closes PUBLIC table and RPC access", () => {
  assert(!sql.includes('create policy "Service role full access'));
  assert(sql.includes('drop policy if exists "Users can update own profile"'));
  assert(sql.includes("revoke execute on function public.deduct_credit(uuid, integer, text) from public, anon, authenticated"));
  assert(sql.includes("revoke execute on function public.apply_creem_subscription_event"));
  assert(sql.includes("to service_role"));
});

test("migration uses valid exception handling and reservation boundary", () => {
  assert(sql.includes("when raise_exception then"));
  assert(sql.includes("if SQLERRM <> 'insufficient_credits' then"));
  assert(sql.includes("if v_credits < v_inflight then"));
});

test("migration includes idempotency and ownership constraints", () => {
  assert(sql.includes("checkout_intents_one_pending_per_user_kind"));
  assert(sql.includes("generations_user_client_req_unique"));
  assert(sql.includes("on conflict (provider_subscription_id)"));
  assert(sql.includes("subscription_owner_mismatch"));
  assert(sql.includes("refund_rate_limited"));
});

test("early cancellation is persisted and generation initialization is atomic", () => {
  assert(sql.includes("create or replace function public.initialize_generation("));
  assert(sql.includes("create or replace function public.cancel_generation_request("));
  assert(sql.includes("client_request_id_required"));
  assert(sql.includes("return query select v_generation.id, false, 'cancelled'"));

  const cancelFunction = sql.split("create or replace function public.cancel_generation_request(")[1];
  assert(cancelFunction.includes("insert into public.generations"));
  assert(cancelFunction.includes("status, charged, is_free_first"));
  assert(cancelFunction.includes("'cancelled', false, false"));
  assert(cancelFunction.includes("pg_advisory_xact_lock"));
  assert(sql.includes("claimed_free_first boolean"));
  assert(sql.includes("from public.generations as g where g.user_id = p_user_id and g.is_free_first"));
});

test("repeated cancellation is idempotent and model calls check cancellation first", () => {
  const cancelFunction = sql.split("create or replace function public.cancel_generation(")[1]
    .split("revoke execute on function public.cancel_generation(uuid, uuid)")[0];
  assert(cancelFunction.includes("if v_generation.status = 'cancelled' then"));
  assert(cancelFunction.includes("return 'cancelled';"));

  const route = readFileSync("src/app/api/ai/generate/route.ts", "utf8");
  assert(route.includes("if (shouldCancel && (await shouldCancel())) return null;"));
  assert(route.includes("if (aborted || (key && (await shouldCancel())))"));
});
