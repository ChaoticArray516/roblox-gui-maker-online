/**
 * SOP-3B-02: 首页 JSON-LD — @graph: WebSite + Organization + SoftwareApplication (+ FAQPage)
 *
 * 内容依据 SEO_TECH_SPEC.md §1.1；所有 URL 用 SITE_URL 拼接，禁止硬编码域名。
 * 由 src/app/page.tsx 渲染（T2 接线）；FAQ 与页面 HOMEPAGE_FAQ 同源。
 */

import {
  SITE_URL,
  SITE_NAME,
  ORG_LOGO,
} from "@/lib/site-config";
import { JsonLd } from "./JsonLd";

export interface HomeFaqItem {
  readonly q: string;
  readonly a: string;
}

export interface HomeJsonLdProps {
  faqs?: readonly HomeFaqItem[];
}

export function HomeJsonLd({ faqs }: HomeJsonLdProps = {}) {
  const graph: Record<string, unknown>[] = [
    {
      "@type": "WebSite",
      "@id": `${SITE_URL}/#website`,
      url: SITE_URL,
      name: SITE_NAME,
      description:
        "Free Roblox GUI maker with a drag-and-drop editor, AI Luau code generation, 13 free templates, and planned Figma-to-Studio import.",
      publisher: { "@id": `${SITE_URL}/#organization` },
      inLanguage: "en-US",
    },
    {
      "@type": "Organization",
      "@id": `${SITE_URL}/#organization`,
      name: SITE_NAME,
      url: SITE_URL,
      logo: {
        "@type": "ImageObject",
        url: `${ORG_LOGO}?v=2`,
        width: 512,
        height: 512,
      },
      // Creem 合规(2026-09): 原 sameAs 指向的社媒账号不存在,已移除;
      // 账号创建后再恢复真实 URL。
    },
    {
      "@type": "SoftwareApplication",
      "@id": `${SITE_URL}/#software`,
      name: SITE_NAME,
      description:
        "Free Roblox GUI maker — drag-and-drop editor, controllable AI Luau generation, 13 free templates, and clean Luau export.",
      applicationCategory: "DeveloperApplication",
      operatingSystem: "Windows, macOS, Web",
      url: SITE_URL,
      offers: {
        "@type": "Offer",
        price: "0",
        priceCurrency: "USD",
      },
      featureList: [
        "Drag-and-Drop GUI Builder with smart alignment",
        "AI Luau Script Generator from natural language prompts",
        "Free Roblox GUI maker with 50 AI credits per month",
        "13 free Roblox GUI templates with starter Luau logic",
        "Clean Luau export for Roblox Studio StarterGui",
        "Planned: Figma to Roblox Studio import",
        "Planned: Roblox Studio plugin for direct asset sync",
      ],
      browserRequirements:
        "Requires JavaScript. Chrome, Firefox, Edge, or Safari.",
    },
  ];

  if (faqs && faqs.length > 0) {
    graph.push({
      "@type": "FAQPage",
      "@id": `${SITE_URL}/#faqpage`,
      mainEntity: faqs.map((item) => ({
        "@type": "Question",
        name: item.q,
        acceptedAnswer: {
          "@type": "Answer",
          text: item.a,
        },
      })),
    });
  }

  return <JsonLd data={graph} id="home-jsonld" />;
}
