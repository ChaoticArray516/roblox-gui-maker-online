import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, mkdir, readFile, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import JSZip from "jszip";
import type { TemplateAccess } from "../../src/lib/template-entitlements";
import { handleTemplateDownload } from "../../src/lib/template-assets";

const PAID_SLUG = "steal-egg-raid-kit";

async function callDownload(options: {
  slug?: string;
  format?: string;
  access: TemplateAccess;
  userId?: string | null;
  cwd?: string;
  purchaseDetails?: { orderId: string | null; discountApplied: boolean; bundleSlug?: string | null } | null;
}) {
  const search = options.format ? `?format=${options.format}` : "";
  const response = await handleTemplateDownload(
    new Request(`http://localhost/api/templates/${options.slug ?? PAID_SLUG}/download${search}`),
    { params: Promise.resolve({ slug: options.slug ?? PAID_SLUG }) },
    {
      getUserId: async () => options.userId === undefined ? (options.access === "unauthenticated" ? null : "u1") : options.userId,
      getAccess: async () => options.access,
      isPro: async () => false,
      getPurchaseDetails: async () => options.purchaseDetails ?? null,
      cwd: () => options.cwd ?? process.cwd(),
    },
  );
  assert.equal(response.headers.get("cache-control"), "private, no-store");
  return response;
}

test("download gate enforces 401, 403 PURCHASE_REQUIRED, ACCESS_REVOKED and 200 across formats", async () => {
  for (const format of ["luau", "json", "zip"]) {
    const unauth = await callDownload({ access: "unauthenticated", format });
    assert.equal(unauth.status, 401);
    const unauthBody = await unauth.json();
    assert.equal(unauthBody.code, "UNAUTHORIZED");
    assert.ok(unauthBody.loginUrl);
    assert.equal(unauthBody.codeText, undefined);

    const required = await callDownload({ access: "purchase_required", format });
    assert.equal(required.status, 403);
    const requiredBody = await required.json();
    assert.equal(requiredBody.code, "PURCHASE_REQUIRED");
    assert.equal(
      requiredBody.checkoutUrl,
      `/api/checkout?itemType=template&templateSlug=${PAID_SLUG}`,
    );

    const revoked = await callDownload({ access: "access_revoked", format });
    assert.equal(revoked.status, 403);
    const revokedBody = await revoked.json();
    assert.equal(revokedBody.code, "ACCESS_REVOKED");
    assert.equal(
      revokedBody.checkoutUrl,
      `/api/checkout?itemType=template&templateSlug=${PAID_SLUG}`,
    );
  }
});

test("status format returns owned order details and catalog prices without leaking to others", async () => {
  const standard = await callDownload({
    access: "owned", format: "status", userId: "u1",
    purchaseDetails: { orderId: "ord_std", discountApplied: false },
  });
  assert.equal(standard.status, 200);
  const stdBody = await standard.json();
  assert.equal(stdBody.authenticated, true);
  assert.equal(stdBody.owned, true);
  assert.equal(stdBody.access, "owned");
  assert.equal(stdBody.orderId, "ord_std");
  assert.equal(stdBody.discountApplied, false);
  assert.equal(stdBody.priceCents, 1499);

  const pro = await callDownload({
    access: "owned", format: "status", userId: "u1",
    purchaseDetails: { orderId: "ord_pro", discountApplied: true, bundleSlug: "all-templates" },
  });
  const proBody = await pro.json();
  assert.equal(proBody.bundleSlug, "all-templates");
  assert.equal(proBody.priceCents, 1049);
  assert.equal(proBody.discountApplied, true);

  for (const access of ["unauthenticated", "purchase_required", "access_revoked"] as const) {
    const res = await callDownload({
      access, format: "status", userId: access === "unauthenticated" ? null : "u1",
      purchaseDetails: { orderId: "ord_secret", discountApplied: true },
    });
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.equal("orderId" in body, false);
    assert.equal("priceCents" in body, false);
  }

  const failed = await handleTemplateDownload(
    new Request(`http://localhost/api/templates/${PAID_SLUG}/download?format=status`),
    { params: Promise.resolve({ slug: PAID_SLUG }) },
    {
      getUserId: async () => "u1",
      getAccess: async () => "owned",
      getPurchaseDetails: async () => { throw new Error("db down"); },
    },
  );
  assert.equal(failed.status, 503);
});

test("free templates allow download without purchase and DB failures fail closed", async () => {
  const free = await callDownload({ slug: "rpg-inventory", access: "free", userId: null });
  assert.equal(free.status, 200);
  assert.equal(free.headers.get("content-disposition"), 'attachment; filename="client.lua"');
  assert.match(await free.text(), /local /);

  const failure = await handleTemplateDownload(
    new Request(`http://localhost/api/templates/${PAID_SLUG}/download`),
    { params: Promise.resolve({ slug: PAID_SLUG }) },
    {
      getUserId: async () => "u1",
      getAccess: async () => { throw new Error("db down"); },
    },
  );
  assert.equal(failure.status, 503);
  assert.equal(failure.headers.get("cache-control"), "private, no-store");
});

test("paid assets resolve only inside private catalog directory and missing files return 404", async () => {
  const cwd = await mkdtemp(path.join(tmpdir(), "tpl-dl-"));
  const assetDir = path.join(cwd, "private", "templates", PAID_SLUG);
  await mkdir(assetDir, { recursive: true });
  await writeFile(path.join(assetDir, "client.luau"), "print('paid client full code')");
  await writeFile(path.join(assetDir, "server.luau"), "print('paid server full code')");

  const json = await callDownload({ access: "owned", format: "json", cwd });
  assert.equal(json.status, 200);
  const payload = await json.json();
  assert.equal(payload.files.client, "print('paid client full code')");
  assert.equal(payload.files.server, "print('paid server full code')");

  const luauRes = await callDownload({ access: "owned", format: "luau", cwd });
  assert.equal(luauRes.headers.get("content-disposition"), `attachment; filename="${PAID_SLUG}.luau"`);
  await luauRes.text();

  const zipRes = await callDownload({ access: "owned", format: "zip", cwd });
  assert.equal(zipRes.status, 200);
  assert.equal(zipRes.headers.get("content-disposition"), `attachment; filename="${PAID_SLUG}.zip"`);
  const zip = await JSZip.loadAsync(Buffer.from(await zipRes.arrayBuffer()));
  assert.equal(await zip.file("client.luau")?.async("string"), "print('paid client full code')");

  const missing = await callDownload({
    access: "owned",
    cwd: path.join(cwd, "empty-missing"),
    format: "luau",
  });
  assert.equal(missing.status, 404);
});

test("route handler source contract: nodejs runtime, awaited params, private no-store, catalog whitelist", async () => {
  const source = await readFile(
    path.join(process.cwd(), "src/app/api/templates/[slug]/download/route.ts"),
    "utf8",
  );
  assert.match(source, /runtime\s*=\s*["']nodejs["']/);
  assert.match(source, /await\s+(context\.)?params/);
  assert.doesNotMatch(source, /public\/templates\/.*steal-egg/);
  const assetsSource = await readFile(
    path.join(process.cwd(), "src/lib/template-assets.ts"),
    "utf8",
  );
  assert.match(assetsSource, /private/);
  assert.match(assetsSource, /getPaidTemplateBySlug|PAID_TEMPLATES/);
  assert.doesNotMatch(assetsSource, /public["']\s*,\s*["']templates["']\s*,\s*slug/);
});
