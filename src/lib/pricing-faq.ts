import { SUPPORT_EMAIL } from "@/lib/site-config";

export const PRICING_FAQ: { q: string; a: string }[] = [
  {
    q: "What's included in the free plan?",
    a: "The free plan includes the full drag-and-drop editor, 50 AI generation credits per month, clean Luau code export, all 13 templates, and commercial usage rights.",
  },
  {
    q: "How much does the Pro plan cost?",
    a: "Pro is $9.99 per month. It includes everything in Free, unlimited AI generations, and priority email support. All 13 templates are free.",
  },
  {
    q: "Can I cancel my Pro subscription anytime?",
    a: "Yes, you can cancel your Pro subscription at any time. You'll retain Pro access until the end of your billing period, then drop to the Free plan automatically.",
  },
  {
    q: "Do you offer student or indie developer discounts?",
    a: "Yes! We offer a 50% discount for students with a valid .edu email and for indie developers who have earned less than $1,000 from their Roblox games in the past 12 months. Contact support to apply.",
  },
  {
    q: "What's your refund policy?",
    a: `Pro subscriptions come with a 14-day money-back guarantee. Email ${SUPPORT_EMAIL} within 14 days of your first charge and we'll refund in full — no questions asked.`,
  },
];
