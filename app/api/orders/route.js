import { checkout } from "../../../lib/order-rules";
import { sameOrigin } from "../../../lib/rules";
import { db } from "../../../lib/server/db";
import { apiError, conflict, readJson } from "../../../lib/server/http";
import { OrderConflict, placeOrder } from "../../../lib/server/orders";

export async function POST(request) {
  try {
    if (!sameOrigin(request, process.env.NEXTAUTH_URL)) return Response.json({}, { status: 403 });
    const data = await readJson(request, checkout, 24 * 1024);
    const receipt = await db.$transaction((tx) => placeOrder(tx, data), { timeout: 15000 });
    return Response.json(receipt);
  } catch (error) {
    return apiError(error instanceof OrderConflict ? conflict() : error);
  }
}
