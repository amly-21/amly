import { storefront } from "../../../lib/server/catalog";
import { apiError } from "../../../lib/server/http";

export async function GET() {
  try {
    return Response.json(await storefront(), { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return apiError(error);
  }
}
