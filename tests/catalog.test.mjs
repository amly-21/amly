import assert from "node:assert/strict";
import { test } from "node:test";
import { adminIdentity, cartLines, imageFolder, ownsImage, product, productRemoval, quoteCart, sameOrigin } from "../lib/rules.js";
import { hashPassword, verifyPassword } from "../lib/password.js";

const variantId = "c123456789abcdefghij12345";
const otherId = "c987654321abcdefghij54321";
const entry = { sku: "AMLOU-250", sizeValue: "250", sizeUnit: "G", price: "85.50", compareAtPrice: "", stock: 3, active: true };
const item = {
  slug: "amlou", titleFr: "Amlou", titleAr: "أملو", descriptionFr: "Amandes grillées",
  descriptionAr: "لوز محمّص", featured: false,
};

test("admin identity and admin mutation origin require valid inputs", () => {
  assert.equal(adminIdentity(null), null);
  assert.equal(adminIdentity({ user: { email: "a@example.test" } }), null);
  assert.equal(adminIdentity({ user: { id: variantId } }), variantId);
  const from = (origin) => new Request("https://shop.example.test", { headers: origin ? { origin } : {} });
  assert.equal(sameOrigin(from("https://shop.example.test"), "https://shop.example.test/"), true);
  assert.equal(sameOrigin(from("https://evil.example.test"), "https://shop.example.test/"), false);
  assert.equal(sameOrigin(from(), "https://shop.example.test/"), false);
});

test("password hashes use distinct salts and reject invalid credentials", async () => {
  const password = "a local testing password";
  const [first, second] = await Promise.all([hashPassword(password), hashPassword(password)]);
  assert.notEqual(first, second);
  assert.equal(await verifyPassword(password, first), true);
  assert.equal(await verifyPassword(password + "!", first), false);
  assert.equal(await verifyPassword(password, undefined), false);
});

test("products require a variant and reject equivalent weights, duplicate SKUs and invalid prices or stock", () => {
  const parse = (variants) => product.safeParse({ ...item, variants });
  assert.equal(parse([]).success, false);
  assert.equal(parse([entry]).data.variants[0].grams, 250);
  assert.equal(parse([entry, { ...entry, sku: "AMLOU-B", sizeUnit: "KG", sizeValue: "0.250" }]).success, false);
  assert.equal(parse([entry, { ...entry, sku: "amlou-250", sizeValue: "500" }]).success, false);
  for (const invalid of [{ stock: -1 }, { stock: 0.5 }, { price: "0" }, { price: "1.999" },
    { compareAtPrice: "84.99" }, { sizeValue: "0.5" }]) {
    assert.equal(parse([{ ...entry, ...invalid }]).success, false);
  }
  assert.equal(parse([{ ...entry, compareAtPrice: "90" }]).success, true);
});

test("Cloudinary ownership is bound to the exact product folder", () => {
  const leaf = "f83787a6-62f6-4b21-8599-fb4016006d97";
  const own = imageFolder(variantId) + "/" + leaf;
  assert.equal(ownsImage(variantId, own), true);
  assert.equal(ownsImage(otherId, own), false);
  assert.equal(ownsImage(variantId, imageFolder(variantId) + "-other/" + leaf), false);
  assert.equal(ownsImage(variantId, imageFolder(variantId) + "/../" + leaf), false);
  assert.equal(ownsImage(variantId, "another-app/" + leaf), false);
});

test("quote accepts only variant quantities and uses authoritative stock and cents", () => {
  const rows = [{ id: variantId, stock: 3, price: "85.55" }];
  const parsed = cartLines.parse([{ id: variantId, qty: 3, price: 0.01 }]);
  assert.deepEqual(parsed, [{ id: variantId, qty: 3 }]);
  assert.equal(quoteCart(parsed, rows).totalCents, 25665);
  assert.deepEqual(quoteCart([{ id: variantId, qty: 4 }, { id: otherId, qty: 1 }], rows).issues, [variantId, otherId]);
  assert.equal(cartLines.safeParse([{ id: variantId, qty: 0 }]).success, false);
  assert.equal(cartLines.safeParse([{ id: variantId, qty: 1 }, { id: variantId, qty: 2 }]).success, false);
});

test("cleanup refuses an unrelated asset and skips a currently attached asset", async () => {
  const { purgeImage } = await import("../lib/cloudinary.js");
  const publicId = imageFolder(variantId) + "/f83787a6-62f6-4b21-8599-fb4016006d97";
  const db = { productImage: { findUnique: async ({ where }) => {
    assert.equal(where.publicId, publicId);
    return { id: variantId };
  } } };
  assert.equal(await purgeImage({}, { productId: otherId, publicId }), false);
  assert.equal(await purgeImage(db, { productId: variantId, publicId }), false);
});

test("product removal accepts only distinct, versioned selections up to one page", () => {
  const rows = Array.from({ length: 13 }, (_, index) => ({
    id: variantId + index, revision: "2026-12-15T00:00:00.000Z",
  }));
  assert.ok(productRemoval.safeParse(rows.slice(0, 1)).success);
  assert.ok(productRemoval.safeParse(rows.slice(0, 12)).success);
  for (const invalid of [[], rows, [rows[0], rows[0]], [{ id: variantId }], [{ ...rows[0], id: "bad" }]]) {
    assert.equal(productRemoval.safeParse(invalid).success, false);
  }
});
