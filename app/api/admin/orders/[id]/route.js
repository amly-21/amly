import { statusChange } from "../../../../../lib/order-rules";
import { id, sameOrigin } from "../../../../../lib/rules";
import { currentAdmin } from "../../../../../lib/server/auth";
import { db } from "../../../../../lib/server/db";
import { apiError, conflict, missing, readJson } from "../../../../../lib/server/http";
import { InventoryConflict, OrderConflict, updateOrder } from "../../../../../lib/server/orders";

export async function PATCH(request, context) {
  try {
    if (!sameOrigin(request, process.env.NEXTAUTH_URL) || !(await currentAdmin())) {
      return Response.json({}, { status: 403 });
    }
    const params = await context.params;
    if (!id.safeParse(params.id).success) throw missing();
    const change = await readJson(request, statusChange);
    const result = await db.$transaction((tx) => updateOrder(tx, params.id, change), { timeout: 15000 });
    return Response.json(result);
  } catch (error) {
    if (error instanceof InventoryConflict) return Response.json({ error: "inventoryConflict" }, { status: 409 });
    return apiError(error instanceof OrderConflict ? conflict() : error);
  }
}
