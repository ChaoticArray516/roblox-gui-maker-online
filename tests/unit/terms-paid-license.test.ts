import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const terms = readFileSync("src/app/terms/page.tsx", "utf8");
const single = readFileSync("src/components/templates/PaidTemplateExperience.tsx", "utf8");
const bundle = readFileSync("src/components/templates/BundlePurchasePanel.tsx", "utf8");

test("Terms inserts numbered Section 3, renumbers old 3-7 to 4-8 and keeps Pro refund terms", () => {
  const titles = [...terms.matchAll(/<Section title="(\d+\. [^"]+)"/g)].map((m) => m[1]);
  assert.deepEqual(titles, [
    "1. The Service",
    "2. Accounts &amp; Plans",
    "3. Paid Templates, Bundles & Commercial License",
    "4. Refunds",
    "5. Acceptable Use",
    "6. Intellectual Property",
    "7. Disclaimers &amp; Limitation of Liability",
    "8. Changes &amp; Contact",
  ]);
  assert(terms.indexOf("3. Paid Templates") > terms.indexOf("2. Accounts"));
  assert(terms.indexOf("3. Paid Templates") < terms.indexOf("4. Refunds"));
  assert(terms.includes("Pro subscriptions come with a 14-day money-back guarantee"));
  assert(terms.includes("SUPPORT_EMAIL"));
  assert(!terms.includes("archtorrent017@aliyun.com"));
});

test("Section 3 carries exact paid license, bundle, client work, refund and statutory terms", () => {
  for (const token of [
    "only the 15 paid templates",
    "does not include future template releases",
    "finished, playable Roblox experience built for a client",
    "complete game",
    "14 days of purchase",
    "5 business days",
    "within 7 days",
    "final and non-refundable",
    "does not apply to one-time paid template",
    "A partial refund does not automatically revoke your license",
    "Statutory Rights",
    "non-waivable consumer rights",
  ]) {
    assert(terms.includes(token), `missing Terms clause: ${token}`);
  }
});

test("both purchase components render full Digital License notice before Buy card with /terms link", () => {
  for (const source of [single, bundle]) {
    const noticeIndex = source.indexOf("Digital License &amp; Refund Notice");
    const noticeFallback = source.indexOf("Digital License & Refund Notice");
    const index = noticeIndex >= 0 ? noticeIndex : noticeFallback;
    assert(index >= 0, "missing notice heading");
    assert(index < source.indexOf("Buy "), "notice must precede Buy button");
    assert(source.includes('href="/terms"'));
    const lower = source.toLowerCase();
    for (const phrase of [
      "digital license",
      "final and non-refundable",
      "pro 14-day guarantee does not apply",
      "full refund or chargeback revokes",
    ]) {
      assert(lower.includes(phrase), `missing disclosure phrase: ${phrase}`);
    }
  }
});
