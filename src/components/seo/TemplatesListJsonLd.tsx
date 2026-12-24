/**
 * SOP-3B-05: 模板库 JSON-LD — @graph: WebSite + CollectionPage + ItemList + FAQPage
 *
 * 内容依据 SEO_TECH_SPEC.md §1.4；所有 URL 用 SITE_URL 拼接。
 * 由 src/app/templates/page.tsx 渲染（T2 接线）。
 */

import { SITE_URL } from "@/lib/site-config";
import { TEMPLATES } from "@/lib/templates";
import type { FAQItem } from "@/lib/types";
import { JsonLd } from "./JsonLd";

export function TemplatesListJsonLd({ faqs }: { faqs: FAQItem[] }) {
  const graph: Record<string, unknown>[] = [
    {
      "@type": "WebSite",
      "@id": `${SITE_URL}/templates/#website`,
      url: `${SITE_URL}/templates`,
      name: "Roblox GUI Maker — Free Template Library",
      description:
        "13 free Roblox GUI templates with production-ready Luau scripts. Health bars, inventory systems, shop UIs, weapon wheels, settings panels, and more.",
    },
    {
      "@type": "CollectionPage",
      "@id": `${SITE_URL}/templates/#collection`,
      name: "Roblox GUI Templates",
      description:
        "A curated collection of 13 free Roblox GUI templates for game developers. Each template includes complete Luau scripts and can be opened in the web editor for customization and export.",
      url: `${SITE_URL}/templates`,
      isPartOf: { "@id": `${SITE_URL}/#website` },
    },
    {
      "@type": "ItemList",
      "@id": `${SITE_URL}/templates#itemlist`,
      numberOfItems: Object.keys(TEMPLATES).length,
      itemListElement: Object.values(TEMPLATES).map((template, index) => ({
        "@type": "ListItem",
        position: index + 1,
        url: `${SITE_URL}/templates/${template.slug}`,
      })),
    },
    {
      "@type": "FAQPage",
      mainEntity: faqs.map((faq) => ({
        "@type": "Question",
        name: faq.question,
        acceptedAnswer: { "@type": "Answer", text: faq.answer },
      })),
    },
  ];

  return <JsonLd data={graph} id="templates-list-jsonld" />;
}
