import assert from "node:assert/strict";
import { test } from "node:test";
import { randomUUID } from "node:crypto";
import { checkout, statusChange, statuses } from "../lib/order-rules.js";
import { createPrisma } from "../lib/prisma.js";
import { OrderConflict, placeOrder, updateOrder } from "../lib/server/orders.js";

const data = {
  name: "Test", address: "Test address", phone: "06 00 00 00 00", requestId: randomUUID(),
  lines: [{ id: "a".repeat(24), qty: 2, cents: 12345 }],
};
test("checkout rejects invalid contacts, quantities, and duplicate variants", () => {
  assert(checkout.safeParse(data).success);
  for (const patch of [{ phone: "abc" }, { address: " " }, { lines: [...data.lines, ...data.lines] },
    { lines: [{ ...data.lines[0], qty: 0 }] }]) assert(!checkout.safeParse({ ...data, ...patch }).success);
});
test("all 20 distinct order transitions are allowed", () => {
  for (const from of statuses) {
    for (const to of statuses) {
      assert.equal(statusChange.safeParse({ from, to }).success, from !== to);
    }
  }
  assert(!statusChange.safeParse({ from: "PENDING", to: "UNKNOWN" }).success);
});

test("order receipt, retry, inventory and cancellation in a rolled-back PostgreSQL transaction",
  { skip: process.env.AMLOU_TEST_ORDER_DB !== "1" }, async () => {
    const db = createPrisma();
    const rollback = new Error("rollback fixture");
    try {
      await assert.rejects(db.$transaction(async (tx) => {
        const key = randomUUID();
        const product = await tx.product.create({
          data: { slug: key, titleFr: "Test", titleAr: "اختبار", descriptionFr: "Test", descriptionAr: "اختبار",
            status: "PUBLISHED", variants: { create: { sku: key.toUpperCase(), sizeValue: 250, sizeUnit: "G", grams: 250, stock: 3, price: "123.45" } } },
          include: { variants: true },
        });
        const id = product.variants[0].id;
        const stock = async () => (await tx.productVariant.findUniqueOrThrow({ where: { id } })).stock;
        const input = checkout.parse({ ...data, lines: [{ ...data.lines[0], id }] });
        const attempt = (qty, cents) => placeOrder(tx, { ...input, requestId: randomUUID(), lines: [{ id, qty, cents }] });
        await assert.rejects(attempt(1, 1), OrderConflict);
        const receipt = await placeOrder(tx, input);
        assert.deepEqual(await placeOrder(tx, input), receipt);
        await assert.rejects(placeOrder(tx, { ...input, name: "Different" }), OrderConflict);
        await assert.rejects(attempt(2, 12345), OrderConflict);
        assert.equal(await stock(), 1);
        const order = await tx.customerOrder.findUniqueOrThrow({ where: receipt, include: { items: true } });
        assert.equal(order.total.toString(), "246.9");
        assert.equal(order.payment, "COD");
        assert.equal(order.items[0].titleAr, "اختبار");
        const move = (from, to) => updateOrder(tx, order.id, { from, to });
        await move("PENDING", "CONFIRMED");
        await move("CONFIRMED", "CANCELLED");
        await assert.rejects(move("CONFIRMED", "CANCELLED"), OrderConflict);
        assert.equal(await stock(), 3);
        await tx.productVariant.update({ where: { id }, data: { price: 150 } });
        await move("CANCELLED", "DELIVERED");
        assert.equal(await stock(), 1);
        await move("DELIVERED", "PENDING");
        await move("PENDING", "SHIPPED");
        assert.equal(await stock(), 1);
        await move("SHIPPED", "CANCELLED");
        assert.equal(await stock(), 3);
        await tx.productVariant.update({ where: { id }, data: { stock: 0 } });
        await tx.$executeRawUnsafe("SAVEPOINT reopen");
        await assert.rejects(move("CANCELLED", "CONFIRMED"), OrderConflict);
        await tx.$executeRawUnsafe("ROLLBACK TO SAVEPOINT reopen");
        assert.equal((await tx.customerOrder.findUniqueOrThrow({ where: receipt })).status, "CANCELLED");
        assert.equal(await stock(), 0);
        throw rollback;
      }, { timeout: 45000 }), (err) => err === rollback);
    } finally {
      await db.$disconnect();
    }
  });
