/**
 * SOP-3B-11: 定价 JSON-LD — @graph: Product(Free) + Product(Pro) + FAQPage
 *
 * 内容依据 SEO_TECH_SPEC.md §1.6；价格从 FREE_PLAN / PRO_PLAN 常量读取，
 * 与可见定价页同源，杜绝价格漂移（Pro = $9.99，已锁定）。URL 用 SITE_URL 拼接。
 * 由 src/app/pricing/page.tsx 渲染（T2 接线）。
 */

import { SITE_URL, SITE_DEFAULT_OG_IMAGE } from "@/lib/site-config";
import { FREE_PLAN, PRO_PLAN } from "@/lib/constants";
import { PRICING_FAQ } from "@/lib/pricing-faq";
import {
  MERCHANT_BRAND,
  MERCHANT_RETURN_POLICY,
  MERCHANT_SHIPPING_DETAILS,
} from "@/lib/seo-merchant";
import { JsonLd } from "./JsonLd";

export function PricingJsonLd() {
  const graph: Record<string, unknown>[] = [
    // Free Plan: price=0 不符合 Google Merchant listings 要求，
    // 按 SoftwareApplication 暴露，避免持续触发 GSC 告警。
    {
      "@type": "SoftwareApplication",
      "@id": `${SITE_URL}/pricing/#software-free`,
      name: "Roblox GUI Maker — Free Plan",
      description:
        "Free tier with drag-and-drop editor, 50 AI generation credits per month, clean Luau export, all 13 templates, and commercial usage rights.",
      applicationCategory: "DeveloperApplication",
      operatingSystem: "Web",
      offers: {
        "@type": "Offer",
        price: FREE_PLAN.priceUSD.toString(),
        priceCurrency: "USD",
        priceValidUntil: "2027-12-31",
        url: `${SITE_URL}/editor`,
        seller: { "@id": `${SITE_URL}/#organization` },
      },
    },
    // Pro Plan: 真实 SaaS 商品，按 Merchant listings 完整字段声明。
    {
      "@type": "Product",
      "@id": `${SITE_URL}/pricing/#product-pro`,
      name: "Roblox GUI Maker — Pro Plan",
      description:
        "Everything in Free, unlimited AI generations, and priority email support.",
      image: [SITE_DEFAULT_OG_IMAGE],
      brand: MERCHANT_BRAND,
      offers: {
        "@type": "Offer",
        price: PRO_PLAN.priceUSD.toString(),
        priceCurrency: "USD",
        priceValidUntil: "2027-12-31",
        availability: "https://schema.org/InStock",
        url: `${SITE_URL}/pricing`,
        seller: { "@id": `${SITE_URL}/#organization` },
        hasMerchantReturnPolicy: MERCHANT_RETURN_POLICY,
        shippingDetails: MERCHANT_SHIPPING_DETAILS,
      },
    },
    {
      "@type": "FAQPage",
      mainEntity: PRICING_FAQ.map((item) => ({
        "@type": "Question",
        name: item.q,
        acceptedAnswer: { "@type": "Answer", text: item.a },
      })),
    },
  ];

  return <JsonLd data={graph} id="pricing-jsonld" />;
}
