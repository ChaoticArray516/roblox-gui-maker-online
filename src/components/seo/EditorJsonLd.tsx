/**
 * SOP-3B-03: 编辑器页 JSON-LD — @graph: SoftwareApplication + FAQPage + HowTo
 *
 * 内容依据 SEO_TECH_SPEC.md §1.2；URL 用 SITE_URL 拼接。
 * 由 src/app/editor/page.tsx 渲染（T2 接线）。
 */

import { EDITOR_FAQ } from "@/app/editor/faq-data";
import { SITE_URL, SITE_NAME } from "@/lib/site-config";
import { JsonLd } from "./JsonLd";

export function EditorJsonLd() {
  const graph: Record<string, unknown>[] = [
    {
      "@type": "SoftwareApplication",
      "@id": `${SITE_URL}/editor/#software`,
      name: `${SITE_NAME} Web Editor`,
      applicationCategory: "DeveloperApplication",
      operatingSystem: "Windows, macOS, Web",
      description:
        "Browser-based visual editor for building Roblox GUIs. Drag-and-drop layout, AI Luau generation, and one-click export of clean Luau code.",
      offers: {
        "@type": "Offer",
        price: "0",
        priceCurrency: "USD",
      },
      featureList: [
        "Visual drag-and-drop GUI canvas",
        "AI prompt-to-Luau generation",
        "Scale/Offset responsive layout controls",
        "One-click Luau export",
        "Project save and sync",
      ],
      browserRequirements:
        "Requires JavaScript. Chrome, Firefox, Edge, or Safari.",
    },
    {
      "@type": "FAQPage",
      mainEntity: EDITOR_FAQ.map((item) => ({
        "@type": "Question",
        name: item.q,
        acceptedAnswer: {
          "@type": "Answer",
          text: item.a,
        },
      })),
    },
    {
      "@type": "HowTo",
      name: "Build a Roblox GUI in 3 Steps",
      step: [
        {
          "@type": "HowToStep",
          position: 1,
          name: "Design on the visual GUI editor",
          text: "Open the visual GUI editor and drag frames, buttons, and images onto the canvas. Adjust Scale, Offset, and anchors in the properties panel.",
          url: `${SITE_URL}/editor`,
        },
        {
          "@type": "HowToStep",
          position: 2,
          name: "Preview on devices",
          text: "Use the UI preview tool to check your layout on Desktop, Tablet, and Mobile frames before exporting. Fix any responsive issues on the canvas.",
          url: `${SITE_URL}/editor`,
        },
        {
          "@type": "HowToStep",
          position: 3,
          name: "Export the GUI code",
          text: "Click Export to get clean Luau as a LocalScript, ModuleScript, or Client+Server bundle — or grab the project JSON or a full ZIP. Paste the GUI code into StarterGui and press Play.",
          url: `${SITE_URL}/editor`,
        },
      ],
    },
  ];

  return <JsonLd data={graph} id="editor-jsonld" />;
}
