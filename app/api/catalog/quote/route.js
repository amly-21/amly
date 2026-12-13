import { cartLines, quoteCart } from "../../../../lib/rules";
import { availableVariant } from "../../../../lib/server/catalog";
import { db } from "../../../../lib/server/db";
import { apiError, readJson } from "../../../../lib/server/http";

export async function POST(request) {
  try {
    const lines = await readJson(request, cartLines, 10 * 1024);
    const variants = await db.productVariant.findMany({
      where: { ...availableVariant, id: { in: lines.map(({ id }) => id) } },
      select: { id: true, stock: true, price: true },
    });
    const result = quoteCart(lines, variants);
    return Response.json(result, { status: result.issues.length ? 409 : 200 });
  } catch (error) {
    return apiError(error);
  }
}
