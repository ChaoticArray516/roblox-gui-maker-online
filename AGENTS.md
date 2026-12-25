<!-- BEGIN:nextjs-agent-rules -->
# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` before writing any code. Heed deprecation notices.
<!-- END:nextjs-agent-rules -->

<!-- BEGIN:critical-contracts -->
# Payment and UPG-15 protection

- UPG-F work must preserve the verified payment flow. Changes to `.github/CODEOWNERS` payment paths require explicit owner review and must not be bundled into unrelated homepage, editor UX or SEO changes.
- `subscription.canceled` and `subscription.scheduled_cancel` retain Pro through the paid period. Only a succeeded `refund.created` with a canceled subscription maps to `expired` and immediate revocation.
- Checkout blocks `active`, `trialing`, and future-paid `canceled` subscriptions. `expired` subscriptions must be allowed to create a new checkout. Legacy bare `templateSlug` purchases remain disabled; UPG-E paid items use only `itemType=template&templateSlug=...` or `itemType=bundle&bundleSlug=...`, with server-side product and Pro-discount mapping.
- `PRO_PLAN` has exactly three features: Everything in Free, Unlimited AI generations, Priority email support. All 13 original templates remain free; UPG-E adds 15 separate paid templates and two bundles without changing those free pages. Billing shows `Pro access ends` for paid-through cancellation and `Renews` for active subscriptions.
- UPG-E paid source lives under `private/templates/` and is available only through the entitled download API. Entitlement rows are unique per `(user_id, template_slug, creem_order_id)`: refunding one order must not revoke another paid order for the same template. A succeeded full refund or any dispute revokes the whole order; a partial refund creates a `template_refund_reviews` row for manual review and does not revoke access automatically unless cumulative refunds reach the full amount. Bundle checkout rejects partially owned bundles with `BUNDLE_PARTIALLY_OWNED`; users buy remaining templates individually. Keep the Pro subscription refund path separate from one-time template purchases.
- Run `tests/unit/critical-contracts.test.ts`, `tests/unit/webhook-date.test.ts`, and `tests/unit/billing-access.test.ts` after touching adjacent code. Before deployment, run `pnpm test:all` and `pnpm build`; staging verification must cover both ordinary cancellation and refund before any production payment-state change.

# UPG-15 release lock

- T0 is 2026-12-24. Scheduled reviews are T+7 2026-12-31, T+14 2027-01-07, and T+28 2027-01-21. Baseline values in `prompt/dev_pipeline/global_sop/UPGRADE_PLAN.md` are immutable historical evidence.
- During an active measurement window, Preview changes are allowed. Production changes to `/`, `/templates`, `/templates/rpg-inventory`, `/templates/fps-hud`, `/templates/shop-ui`, `/templates/leaderboard`, or `/use-cases/tycoon-ui` require owner approval and an explicit decision to preserve or restart the measurement baseline.
- Do not change Titles, Meta, FAQ, canonical URLs, sitemap routes, or rendering modes as a side effect of UPG-F. Release UPG-19 and UPG-21 in separate batches from UPG-20, with independent rollback points and production HTML verification.
<!-- END:critical-contracts -->
