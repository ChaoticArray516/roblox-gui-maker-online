export interface EditorFaqItem {
  readonly q: string;
  readonly a: string;
}

export const EDITOR_FAQ: readonly EditorFaqItem[] = [
  {
    q: "Is the web editor free to use without logging in?",
    a: "Yes. You can drag and drop elements, try demo AI generation, use all 13 free templates, and export clean Luau without signing in. Logging in adds cloud project saving and 50 live AI generation credits per month.",
  },
  {
    q: "What export formats are included on the Free plan?",
    a: "All export formats are free with no paywall or watermark: Client Luau (LocalScript), Server Luau, ModuleScript, Client+Server bundle, project JSON, and a ZIP bundle containing everything.",
  },
  {
    q: "How do AI generation credits work?",
    a: "Signed-in Free accounts receive 50 AI generation credits per month, and your first live generation does not deduct a credit. Pro ($9.99/month) includes unlimited AI generations and priority email support.",
  },
  {
    q: "Is the Roblox Studio plugin available yet?",
    a: "Not yet — the Studio plugin is coming soon. Until it ships, click Export in the bottom bar to copy or download clean Luau and paste it directly into StarterGui in Roblox Studio.",
  },
];
