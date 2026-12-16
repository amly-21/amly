import { test } from "node:test";
import assert from "node:assert/strict";
import { catalogPageUrl, pageBounds, pageNumbers, productPage } from "../lib/pagination.js";

test("admin pages keep offsets within the available products", () => {
  assert.deepEqual(pageBounds(25, 12, "2"), { page: 2, pages: 3, offset: 12 });
  assert.deepEqual(pageBounds(24, 12, 3), { page: 2, pages: 2, offset: 12 });
  for (const input of [null, -1, "bad", "1.5"]) assert.equal(pageBounds(25, 12, input).page, 1);
});

test("customer size filtering precedes pagination and preserves the size in links", () => {
  const products = Array.from({ length: 21 }, (_, id) => ({
    id, variants: [{ grams: 250 }, ...(id % 2 ? [{ grams: 500 }] : [])],
  }));
  assert.equal(productPage(products, null, 1).rows.length, 9);
  assert.equal(productPage(products, null, 3).rows.length, 3);
  assert.deepEqual(productPage(products, 500, 2), { page: 2, pages: 2, rows: [products[19]] });
  assert.equal(catalogPageUrl(2, 500), "/products/?size=500&page=2");
  assert.equal(catalogPageUrl(1, 250), "/products/?size=250");
  assert.equal(catalogPageUrl(1, null), "/products/");
  assert.deepEqual(productPage([], null, 4), { page: 1, pages: 1, rows: [] });
});

test("numbered navigation includes both ends and current page without duplicates", () => {
  for (let pages = 1; pages <= 40; pages++) {
    for (let page = 1; page <= pages; page++) {
      const list = pageNumbers(page, pages);
      assert.equal(list[0], 1);
      assert.equal(list.at(-1), pages);
      assert(list.includes(page));
      assert.equal(new Set(list).size, list.length);
      assert(list.length <= 5);
    }
  }
});

test("volume and weight filters stay separate across category pages", () => {
  const honey = { variants: [{ grams: 500, sizeUnit: "G" }] };
  const oil = { variants: [{ grams: 500, sizeUnit: "ML" }] };
  assert.deepEqual(productPage([honey, oil], 500, 1).rows, [honey]);
  assert.deepEqual(productPage([honey, oil], "500ml", 1).rows, [oil]);
  assert.equal(catalogPageUrl(2, "500ml", "OIL"), "/products/?category=OIL&size=500ml&page=2");
});
