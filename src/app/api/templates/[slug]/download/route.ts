import { handleTemplateDownload } from "@/lib/template-assets";

export const runtime = "nodejs";

export async function GET(
  request: Request,
  context: { params: Promise<{ slug: string }> },
): Promise<Response> {
  const { slug } = await context.params;
  return handleTemplateDownload(request, {
    params: Promise.resolve({ slug }),
  });
}
