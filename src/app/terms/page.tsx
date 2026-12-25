import type { Metadata } from "next";

import { SITE_NAME, SUPPORT_EMAIL } from "@/lib/site-config";

export const metadata: Metadata = {
  title: `${SITE_NAME} — Terms of Service`,
  description:
    "Terms of Service for Roblox GUI Maker — accounts, subscriptions, refunds, acceptable use, and intellectual property.",
  alternates: { canonical: "/terms" },
};

function Section({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section className="flex flex-col gap-3">
      <h2 className="font-display text-xl font-semibold text-text">{title}</h2>
      {children}
    </section>
  );
}

export default function TermsPage() {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-8 px-6 py-24 text-sm leading-7 text-text-muted">
      <header className="flex flex-col gap-2">
        <h1 className="font-display text-4xl font-semibold tracking-tight text-text">
          Terms of Service
        </h1>
        <p>Last updated: December 2026</p>
      </header>

      <Section title="1. The Service">
        <p>
          {SITE_NAME} provides a browser-based visual editor for designing
          Roblox game interfaces, AI-assisted GUI generation, and export of
          ready-to-use Luau code. {SITE_NAME} is an unofficial third-party tool
          and is not affiliated with, sponsored, or endorsed by Roblox
          Corporation. By using the service you agree to these terms.
        </p>
      </Section>

      <Section title="2. Accounts &amp; Plans">
        <ul className="list-disc space-y-2 pl-5">
          <li>
            <strong className="text-text">Free plan ($0)</strong> — 50 AI
            generation credits per month, full editor access.
          </li>
          <li>
            <strong className="text-text">Pro subscription ($9.99/month)</strong>{" "}
            — unlimited AI generation. You can cancel anytime; access continues
            until the end of the current paid period, and no further charges
            occur.
          </li>
        </ul>
        <p>
          Payments are processed by Creem. You are responsible for keeping your
          account credentials confidential.
        </p>
      </Section>

      <Section title="3. Paid Templates, Bundles & Commercial License">
        <ul className="list-disc space-y-2 pl-5">
          <li>
            <strong className="text-text">One-Time Purchase, License Nature &amp; Scope</strong>: Paid templates—whether purchased individually, in the Simulation 3-Pack, or in the All-Access Bundle—are offered for a one-time fee per Roblox GUI Maker account. Completing a paid template order grants you a perpetual (subject to compliance with these Terms), revocable-for-breach-or-refund license to download and use the included digital files; it does not transfer ownership of the underlying copyrights, which remain the exclusive property of Roblox GUI Maker and its licensors.
            <ul className="mt-2 list-disc space-y-2 pl-5">
              <li>
                <strong className="text-text">Bundle Contents</strong>: The Simulation 3-Pack includes only the three specific templates identified on the product and checkout pages at the time of purchase. The All-Access Bundle includes only the 15 paid templates published and listed as part of the bundle on the checkout page as of your purchase date, and does not include future template releases. Bundles grant the same commercial license rights for each included template as an individual purchase.
              </li>
              <li>
                <strong className="text-text">Pro Subscription &amp; 30% Discount</strong>: Paid templates are not included in the Pro monthly subscription. Active Pro subscribers receive a 30% discount on eligible paid template and bundle orders, verified automatically at checkout at the time of payment. Discounts do not apply retroactively to prior orders. Canceling a Pro subscription does not revoke licenses for paid templates you have already paid for in full. We reserve the right to modify or discontinue subscriber discounts for future purchases.
              </li>
            </ul>
          </li>
          <li>
            <strong className="text-text">Commercial Usage Rights &amp; Permitted Team Access</strong>: Upon completed payment, Roblox GUI Maker grants you a non-exclusive, worldwide, non-transferable (except as expressly stated below) license to download, use, modify, and integrate the licensed Luau scripts and GUI assets into unlimited personal or commercial Roblox experiences (including monetized experiences) owned or operated by you or your studio/Roblox Group.
            <ul className="mt-2 list-disc space-y-2 pl-5">
              <li>
                <strong className="text-text">Permitted Collaborators</strong>: You may share the licensed template files with employees, Roblox Group team members, or independent contractors solely to build, maintain, or update your own licensed Roblox experiences, provided they do not reuse the files for any other project or third party and you remain responsible for their compliance with these Terms.
              </li>
              <li>
                <strong className="text-text">Client Work &amp; Experience Transfers</strong>: You may integrate the modified GUI into a finished, playable Roblox experience built for a client or transferred as a complete game, provided the template files are not distributed as standalone reusable assets and you do not separately resell the raw template.
              </li>
              <li>
                <strong className="text-text">Your Original Content</strong>: You retain all rights to your own original game code, designs, and assets, excluding the underlying Roblox GUI Maker template files and scripts.
              </li>
            </ul>
          </li>
          <li>
            <strong className="text-text">Restrictions (No Redistribution or Resale)</strong>: You may not resell, redistribute, sublicense, rent, lend, publicly share, or publish the raw or modified Luau source code, template files, or GUI assets as a standalone product, UI kit, template pack, asset library, freebie, or competing GUI tool—whether for free or for a fee. Specifically, you may not upload any template files to the Roblox Creator Store/Marketplace, include them in an &quot;uncopylocked&quot; or open-source Roblox place file, or distribute them in any product whose primary value is reusable UI or script assets. Normal client-side execution and display of the integrated GUI to players inside a published Roblox experience is permitted.
          </li>
          <li>
            <strong className="text-text">No General Refunds, Defective-File Remedy &amp; License Revocation</strong>:
            <ul className="mt-2 list-disc space-y-2 pl-5">
              <li>
                <strong className="text-text">All Sales Final (Digital Goods)</strong>: Because paid templates and bundles provide immediate digital access to downloadable source files, all paid template and bundle sales are final and non-refundable once download or source access is made available. The Pro subscription&apos;s 14-day refund guarantee applies solely to Pro subscriptions and does not apply to one-time paid template or bundle purchases.
              </li>
              <li>
                <strong className="text-text">Defective or Non-Conforming Files</strong>: If a paid template file is corrupted, fails to deliver, or is materially non-functional as described on its product page, contact us at{" "}
                <a href={`mailto:${SUPPORT_EMAIL}`} className="text-cyan-accent underline hover:opacity-80">{SUPPORT_EMAIL}</a>{" "}
                within 14 days of purchase with your order ID and a description of the issue. We will work to provide a working replacement or fix within 5 business days; if we cannot resolve a verified material defect, we will issue a refund for the affected item.
              </li>
              <li>
                <strong className="text-text">Statutory Rights</strong>: Nothing in this Section limits any non-waivable consumer rights or remedies you may have under applicable federal, state, or international law.
              </li>
              <li>
                <strong className="text-text">Effect of Refunds &amp; Chargebacks</strong>:
                <ul className="mt-2 list-disc space-y-2 pl-5">
                  <li>
                    <strong className="text-text">Full Refund or Payment Dispute/Chargeback</strong>: A full refund or an initiated payment dispute/chargeback immediately revokes your license and download/source access for all template(s) in that order. If a dispute is resolved in your favor, we may restore access.
                  </li>
                  <li>
                    <strong className="text-text">Partial Refunds</strong>: A partial refund does not automatically revoke your license. We review partial refunds manually to identify the affected item(s) and any appropriate license adjustment. A partial refund issued solely as a pricing adjustment, billing correction, or goodwill credit does not change your license.
                  </li>
                  <li>
                    <strong className="text-text">Post-Revocation Obligations</strong>: Upon license revocation, you must immediately stop using the revoked template(s), delete all local and unpublished copies, and remove the revoked template(s) from any live or published Roblox experiences within 7 days (or immediately in the case of a fraudulent chargeback).
                  </li>
                </ul>
              </li>
            </ul>
          </li>
          <li>
            <strong className="text-text">Third-Party &amp; Platform Disclaimer</strong>: Roblox GUI Maker is an independent third-party service and is not affiliated with, sponsored by, or endorsed by Roblox Corporation. Roblox and Luau are trademarks or registered trademarks of Roblox Corporation. Templates are tested for compatibility at release, but Roblox GUI Maker is not responsible for breaking changes introduced by future Roblox engine or Studio updates unless expressly stated on the product page.
          </li>
        </ul>
      </Section>

      <Section title="4. Refunds">
        <p>
          Pro subscriptions come with a 14-day money-back guarantee: email{" "}
          <a
            href={`mailto:${SUPPORT_EMAIL}`}
            className="text-cyan-accent underline hover:opacity-80"
          >
            {SUPPORT_EMAIL}
          </a>{" "}
          within 14 days of your first charge for a full refund.
        </p>
      </Section>

      <Section title="5. Acceptable Use">
        <p>
          You agree not to use the service for unlawful content, to abuse or
          overload the AI generation endpoints, to resell access to your
          account, or to misrepresent the service as an official Roblox
          product.
        </p>
      </Section>

      <Section title="6. Intellectual Property">
        <p>
          Luau code and GUI layouts you create and export with the editor are
          yours — use them in your own Roblox projects freely, including
          commercially. All free templates may be used in your own commercial
          Roblox projects; you may not redistribute or resell the templates
          themselves. The {SITE_NAME} website, editor, and brand remain our
          property.
        </p>
      </Section>

      <Section title="7. Disclaimers &amp; Limitation of Liability">
        <p>
          The service is provided &quot;as is&quot; without warranties of any
          kind. We do not guarantee uninterrupted availability or that generated
          code will be error-free. To the maximum extent permitted by law, our
          total liability for any claim related to the service is limited to the
          amount you paid us in the 12 months preceding the claim.
        </p>
      </Section>

      <Section title="8. Changes &amp; Contact">
        <p>
          We may update these terms; material changes will be posted on this
          page with a new &quot;Last updated&quot; date. Questions about these
          terms, billing, or support:{" "}
          <a
            href={`mailto:${SUPPORT_EMAIL}`}
            className="text-cyan-accent underline hover:opacity-80"
          >
            {SUPPORT_EMAIL}
          </a>
          .
        </p>
      </Section>
    </main>
  );
}
