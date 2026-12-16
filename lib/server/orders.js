import { createHash, randomBytes } from "node:crypto";
import { Prisma } from "@prisma/client";
import { statusChange } from "../order-rules.js";

export class OrderConflict extends Error {}
export class InventoryConflict extends OrderConflict {}

// Lock parent products first, matching the catalog editor's locking order.
// Bump their revisions so an open editor cannot overwrite a stock change.
async function changeStock(tx, lines, action) {
  const returning = action === "restore";
  const checkout = action === "checkout";
  const ids = lines.map(({ id }) => id);
  const parents = await tx.$queryRaw`
    SELECT id FROM "Product" WHERE id IN (
      SELECT "productId" FROM "ProductVariant" WHERE id IN (${Prisma.join(ids)})
    ) ORDER BY id FOR UPDATE`;
  const rows = await tx.productVariant.findMany({
    where: { id: { in: ids }, ...(checkout && { active: true, product: { status: "PUBLISHED" } }) },
    include: { product: { select: { titleFr: true, titleAr: true } } },
  });
  const variants = new Map(rows.map((v) => [v.id, v]));
  const items = lines.map(({ id, qty, cents, grams, sizeUnit }) => {
    const v = variants.get(id);
    if (checkout) {
      if (!v || v.stock < qty || v.price.times(100).toNumber() !== cents) throw new OrderConflict();
    } else if (!v || v.grams !== grams || (v.sizeUnit === "ML") !== (sizeUnit === "ML") || (returning ? v.stock + qty > 1000000 : v.stock < qty)) {
      throw new InventoryConflict();
    }
    return { variantId: id, quantity: qty, unitPrice: v.price, sku: v.sku, grams: v.grams, sizeUnit: v.sizeUnit, ...v.product };
  });
  const changes = lines.map(({ id, qty }) => Prisma.sql`(${id}::text, ${returning ? qty : -qty}::int)`);
  const count = await tx.$executeRaw`
    UPDATE "ProductVariant" AS v SET stock = v.stock + delta.qty
    FROM (VALUES ${Prisma.join(changes)}) AS delta(id, qty)
    WHERE v.id = delta.id AND v.stock + delta.qty BETWEEN 0 AND 1000000`;
  if (count !== lines.length) throw new OrderConflict();
  await tx.product.updateMany({
    where: { id: { in: parents.map((p) => p.id) } }, data: { updatedAt: new Date() },
  });
  return items;
}

export async function placeOrder(tx, input) {
  const { requestId, lines, ...customer } = input;
  const fingerprint = createHash("sha256").update(JSON.stringify(input)).digest("hex");
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${requestId}, 0))`;
  const existing = await tx.customerOrder.findUnique({ where: { requestId } });
  if (existing) {
    if (existing.fingerprint !== fingerprint) throw new OrderConflict();
    return { reference: existing.reference };
  }
  const items = await changeStock(tx, lines, "checkout");
  const total = items.reduce((sum, item) => sum.plus(item.unitPrice.times(item.quantity)), new Prisma.Decimal(0));
  return tx.customerOrder.create({
    data: { ...customer, requestId, fingerprint, total, items: { create: items },
      reference: "AMLY-" + randomBytes(6).toString("hex").toUpperCase() },
    select: { reference: true },
  });
}

export async function updateOrder(tx, id, { from, to }) {
  if (!statusChange.safeParse({ from, to }).success) throw new OrderConflict();
  const result = await tx.customerOrder.updateMany({ where: { id, status: from }, data: { status: to } });
  if (!result.count) throw new OrderConflict();
  if (to === "CANCELLED" || from === "CANCELLED") {
    const items = await tx.orderItem.findMany({ where: { orderId: id } });
    const lines = items.map(({ variantId, quantity, grams, sizeUnit }) => ({ id: variantId, qty: quantity, grams, sizeUnit }));
    await changeStock(tx, lines, to === "CANCELLED" ? "restore" : "deduct");
  }
  return { status: to };
}
