// GA4 事件单一出口 —— 全站埋点必须经此文件，禁止散落裸调 window.gtag
// @next/third-parties 的 gtag script 为懒加载，调用时可能尚未就绪：
// 优先 window.gtag，兜底 dataLayer.push（gtag.js 协议同构）。

type GtagParams = Record<string, string | number | boolean | undefined>;

type PvuvFunction = ((...args: unknown[]) => void) & { q?: unknown[] };

declare global {
  interface Window {
    gtag?: (...args: unknown[]) => void;
    dataLayer?: unknown[];
    pvuv?: PvuvFunction;
  }
}

export function trackEvent(name: string, params?: GtagParams): void {
  if (typeof window === "undefined") return;
  const payload = params ?? {};
  if (typeof window.gtag === "function") {
    window.gtag("event", name, payload);
  } else {
    window.dataLayer = window.dataLayer ?? [];
    window.dataLayer.push({ event: name, ...payload });
  }
  if (typeof window.pvuv === "function") {
    window.pvuv("event", name, payload);
  }
}

export interface PurchaseAnalyticsStatus {
  owned: boolean;
  orderId?: string;
  discountApplied?: boolean;
  priceCents?: number;
  bundleSlug?: string;
}

interface DedupStorage {
  getItem: (key: string) => string | null;
  setItem: (key: string, value: string) => void;
}

function reportOrderOnce(orderId: string, payload: GtagParams, storage?: DedupStorage): boolean {
  const store = storage ?? getDefaultStorage();
  if (!store) return false;
  const key = `paid_purchase_tracked:${orderId}`;
  try {
    if (store.getItem(key)) return false;
    trackEvent("purchase", payload);
    store.setItem(key, "1");
    return true;
  } catch {
    return false;
  }
}

function getDefaultStorage(): DedupStorage | undefined {
  try {
    return typeof window !== "undefined" ? window.sessionStorage : undefined;
  } catch {
    return undefined;
  }
}

export function trackTemplateBeginCheckout(slug: string, activePriceCents: number, proEligible: boolean): void {
  trackEvent("begin_checkout", {
    item_type: "template",
    item_id: slug,
    value: activePriceCents / 100,
    currency: "USD",
    pro_discount: proEligible,
  });
}

export function trackTemplatePurchaseOnce(options: {
  checkoutSuccess: boolean;
  status: PurchaseAnalyticsStatus | null;
  slug: string;
  activePriceCents: number;
  storage?: DedupStorage;
}): boolean {
  const { checkoutSuccess, status, slug, activePriceCents, storage } = options;
  if (!checkoutSuccess || status?.owned !== true || !status.orderId?.trim()) return false;
  return reportOrderOnce(status.orderId, {
    transaction_id: status.orderId,
    item_type: "template",
    item_id: slug,
    value: (status.priceCents ?? activePriceCents) / 100,
    currency: "USD",
    pro_discount: status.discountApplied === true,
  }, storage);
}

export function trackBundleBeginCheckout(bundleSlug: string, activePrice: number, proEligible: boolean): void {
  trackEvent("begin_checkout", {
    item_type: "bundle",
    item_id: bundleSlug,
    value: activePrice,
    currency: "USD",
    pro_discount: proEligible,
  });
}

export function trackBundlePurchaseOnce(options: {
  checkoutSuccess: boolean;
  statuses: PurchaseAnalyticsStatus[];
  bundleSlug: string;
  templateSlugs: readonly string[];
  standardPriceCents: number;
  proPriceCents: number;
  storage?: DedupStorage;
}): boolean {
  const { checkoutSuccess, statuses, bundleSlug, templateSlugs, standardPriceCents, proPriceCents, storage } = options;
  if (!checkoutSuccess || templateSlugs.length === 0 || statuses.length !== templateSlugs.length) return false;
  if (!templateSlugs.every((_, index) => statuses[index].owned === true)) return false;
  const bundleRows = statuses.filter((item) => item.bundleSlug === bundleSlug);
  if (bundleRows.length === 0 || !bundleRows.every((item) => Boolean(item.orderId?.trim()))) return false;
  const orderIds = [...new Set(bundleRows.map((item) => item.orderId!.trim()))];
  if (orderIds.length !== 1) return false;
  const discountApplied = bundleRows[0].discountApplied === true;
  if (!bundleRows.every((item) => (item.discountApplied === true) === discountApplied)) return false;
  const value = (discountApplied ? proPriceCents : standardPriceCents) / 100;
  return reportOrderOnce(orderIds[0], {
    transaction_id: orderIds[0],
    item_type: "bundle",
    item_id: bundleSlug,
    value,
    currency: "USD",
    pro_discount: discountApplied,
  }, storage);
}
