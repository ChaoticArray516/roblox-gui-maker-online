import { handlePaidEntitlementsRequest } from "@/lib/template-assets";

export const runtime = "nodejs";

export async function GET(request: Request): Promise<Response> {
  return handlePaidEntitlementsRequest(request);
}
