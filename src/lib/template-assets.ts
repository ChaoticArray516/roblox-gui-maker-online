import { readFile } from "node:fs/promises";
import path from "node:path";
import JSZip from "jszip";
import { getPaidTemplateBySlug, resolvePaidProduct } from "./paid-template-catalog";
import { TEMPLATES } from "./templates";
import { createClient } from "./supabase/server";
import {
  getOwnedTemplatePurchase,
  getPaidTemplateStatuses,
  getTemplateAccess,
  isActivePro,
  type PaidTemplateStatusesResult,
  type TemplateAccess,
} from "./template-entitlements";

const NO_STORE_HEADERS = { "Cache-Control": "private, no-store" } as const;
const PAID_FILES = {
  client: "client.luau",
  server: "server.luau",
  module: "module.luau",
  readme: "README.txt",
} as const;

export interface DownloadDependencies {
  getUserId: () => Promise<string | null>;
  getAccess: (userId: string | null, slug: string) => Promise<TemplateAccess>;
  isPro: (userId: string) => Promise<boolean>;
  getPurchaseDetails?: (
    userId: string,
    slug: string,
  ) => Promise<{ orderId: string | null; discountApplied: boolean; bundleSlug?: string | null } | null>;
  cwd: () => string;
}

const defaultDependencies: DownloadDependencies = {
  async getUserId() {
    const supabase = await createClient();
    const { data } = await supabase.auth.getUser();
    return data.user?.id ?? null;
  },
  getAccess: (userId, slug) => getTemplateAccess(userId, slug),
  isPro: (userId) => isActivePro(userId),
  getPurchaseDetails: (userId, slug) => getOwnedTemplatePurchase(userId, slug),
  cwd: () => process.cwd(),
};

function jsonResponse(body: unknown, status = 200): Response {
  return Response.json(body, { status, headers: NO_STORE_HEADERS });
}

function isMissing(error: unknown): boolean {
  return (error as NodeJS.ErrnoException | null)?.code === "ENOENT";
}

async function readOptional(filePath: string): Promise<string | null> {
  try {
    const content = await readFile(filePath, "utf8");
    return content.trim().length > 0 ? content : null;
  } catch (error) {
    if (isMissing(error)) return null;
    throw error;
  }
}

async function loadFiles(
  slug: string,
  cwd: string,
): Promise<Record<string, string> | null> {
  const paid = getPaidTemplateBySlug(slug);
  if (paid) {
    const baseDir = path.join(cwd, "private", "templates", paid.slug);
    const entries = await Promise.all(
      Object.entries(PAID_FILES).map(async ([key, fileName]) => [
        key,
        fileName,
        await readOptional(path.join(baseDir, fileName)),
      ] as const),
    );
    const files: Record<string, string> = {};
    for (const [key, , content] of entries) {
      if (content !== null) files[key] = content;
    }
    return files.client ? { ...files, __clientName: PAID_FILES.client } : null;
  }

  const template = TEMPLATES[slug];
  if (!template) return null;
  const publicRoot = path.resolve(cwd, "public");
  const clientPath = path.resolve(cwd, "public", template.luauClientAsset.replace(/^\/+/, ""));
  const serverPath = template.luauServerAsset
    ? path.resolve(cwd, "public", template.luauServerAsset.replace(/^\/+/, ""))
    : null;
  if (!clientPath.startsWith(publicRoot + path.sep)) return null;
  const client = await readOptional(clientPath);
  const server = serverPath ? await readOptional(serverPath) : null;
  if (!client) return null;
  return {
    ...(server ? { server } : {}),
    client,
    __clientName: path.basename(clientPath),
  };
}

export interface PaidEntitlementsRequestDependencies {
  getUserId: () => Promise<string | null>;
  getStatuses: (
    userId: string | null,
    slugs: string[],
  ) => Promise<PaidTemplateStatusesResult>;
}

const defaultEntitlementsDependencies: PaidEntitlementsRequestDependencies = {
  async getUserId() {
    const supabase = await createClient();
    const { data } = await supabase.auth.getUser();
    return data.user?.id ?? null;
  },
  getStatuses: (userId, slugs) => getPaidTemplateStatuses(userId, slugs),
};

export async function handlePaidEntitlementsRequest(
  request: Request,
  overrides?: Partial<PaidEntitlementsRequestDependencies>,
): Promise<Response> {
  const deps = { ...defaultEntitlementsDependencies, ...overrides };
  const raw = new URL(request.url).searchParams.get("slugs");
  if (!raw || !raw.trim()) {
    return jsonResponse({ error: "slugs is required", code: "INVALID_SLUGS" }, 400);
  }
  const parts = raw.split(",").map((part) => part.trim());
  if (parts.some((part) => !part)) {
    return jsonResponse({ error: "Invalid slug list", code: "INVALID_SLUGS" }, 400);
  }
  const slugs = [...new Set(parts)];
  if (slugs.length > 15 || slugs.some((slug) => !getPaidTemplateBySlug(slug))) {
    return jsonResponse({ error: "Invalid or too many slugs", code: "INVALID_SLUGS" }, 400);
  }

  try {
    const userId = await deps.getUserId();
    const result = await deps.getStatuses(userId, slugs);
    return jsonResponse(result, 200);
  } catch {
    return jsonResponse({ error: "Entitlements temporarily unavailable", code: "ENTITLEMENTS_UNAVAILABLE" }, 503);
  }
}

export async function handleTemplateDownload(
  request: Request,
  context: { params: Promise<{ slug: string }> },
  overrides?: Partial<DownloadDependencies>,
): Promise<Response> {
  const deps = { ...defaultDependencies, ...overrides };
  const { slug } = await context.params;
  const url = new URL(request.url);
  const format = url.searchParams.get("format") ?? "luau";

  try {
    const userId = await deps.getUserId();
    const access = await deps.getAccess(userId, slug);

    if (format === "status") {
      const paid = getPaidTemplateBySlug(slug);
      if (access === "owned" && userId) {
        const details = await deps.getPurchaseDetails?.(userId, slug) ?? null;
        const product = details
          ? resolvePaidProduct({ kind: "template", templateSlug: slug, isPro: details.discountApplied })
          : null;
        if (!details || !product) throw new Error("Purchase details unavailable");
        return jsonResponse({
          authenticated: true,
          owned: true,
          access,
          orderId: details.orderId,
          discountApplied: details.discountApplied,
          priceCents: product.priceCents,
          bundleSlug: details.bundleSlug ?? null,
        });
      }
      if (!paid) {
        return jsonResponse({
          authenticated: userId !== null,
          owned: false,
          access,
        });
      }
      const proEligible = userId !== null ? await deps.isPro(userId) : false;
      const standard = resolvePaidProduct({ kind: "template", templateSlug: slug, isPro: false });
      const pro = resolvePaidProduct({ kind: "template", templateSlug: slug, isPro: true });
      return jsonResponse({
        authenticated: userId !== null,
        owned: false,
        access,
        proEligible,
        standardPriceCents: standard?.priceCents ?? paid.standardPriceCents,
        proPriceCents: pro?.priceCents ?? paid.standardPriceCents,
        checkoutUrl: `/api/checkout?itemType=template&templateSlug=${slug}`,
      });
    }

    if (access === "not_found") {
      return jsonResponse({ error: "Template not found", code: "NOT_FOUND" }, 404);
    }
    if (access === "unauthenticated") {
      const loginUrl = `/auth/login?next=${encodeURIComponent(`/api/templates/${slug}/download`)}`;
      return jsonResponse({ error: "Authentication required", code: "UNAUTHORIZED", loginUrl }, 401);
    }
    if (access === "purchase_required") {
      return jsonResponse({
        error: "Template purchase required",
        code: "PURCHASE_REQUIRED",
        checkoutUrl: `/api/checkout?itemType=template&templateSlug=${slug}`,
      }, 403);
    }
    if (access === "access_revoked") {
      return jsonResponse({
        error: "Template access has been revoked",
        code: "ACCESS_REVOKED",
        checkoutUrl: `/api/checkout?itemType=template&templateSlug=${slug}`,
      }, 403);
    }

    if (format !== "luau" && format !== "json" && format !== "zip") {
      return jsonResponse({ error: "Unsupported format", code: "INVALID_FORMAT" }, 400);
    }

    const loaded = await loadFiles(slug, deps.cwd());
    if (!loaded) {
      return jsonResponse({
        error: "Template assets are not published yet",
        code: "ASSET_NOT_PUBLISHED",
      }, 404);
    }

    if (format === "luau") {
      const downloadName = getPaidTemplateBySlug(slug)
        ? `${slug}.luau`
        : loaded.__clientName;
      return new Response(loaded.client, {
        status: 200,
        headers: {
          ...NO_STORE_HEADERS,
          "Content-Type": "text/plain; charset=utf-8",
          "Content-Disposition": `attachment; filename="${downloadName}"`,
        },
      });
    }

    const fileNames: Record<string, string> = getPaidTemplateBySlug(slug)
      ? { client: "client.luau", server: "server.luau", module: "module.luau", readme: "README.txt" }
      : { client: loaded.__clientName, server: "server.lua", module: "module.lua", readme: "README.txt" };
    const files = Object.fromEntries(
      Object.entries(loaded).filter(([key]) => key !== "__clientName"),
    );

    if (format === "json") {
      return jsonResponse({ slug, files });
    }

    const zip = new JSZip();
    for (const [key, content] of Object.entries(files)) {
      zip.file(fileNames[key] ?? key, content);
    }
    const buffer = await zip.generateAsync({ type: "nodebuffer" });
    return new Response(new Uint8Array(buffer), {
      status: 200,
      headers: {
        ...NO_STORE_HEADERS,
        "Content-Type": "application/zip",
        "Content-Disposition": `attachment; filename="${slug}.zip"`,
      },
    });
  } catch {
    return jsonResponse({
      error: "Template access or assets are temporarily unavailable",
      code: "TEMPLATE_DOWNLOAD_UNAVAILABLE",
    }, 503);
  }
}
