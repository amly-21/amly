import assert from "node:assert/strict";
import { test } from "node:test";
import { productErrors, productValues } from "../lib/product-validation.js";

const fields = { slug: "amlou", titleFr: "Amlou", titleAr: "أملو", descriptionFr: "Test", descriptionAr: "اختبار", featured: false };
const row = { sku: "TEST-1", sizeValue: "1", sizeUnit: "KG", price: "12,50", compareAtPrice: "", stock: "٣", active: true };

test("normalizes localized prices and stock and removes errors after correction", () => {
  assert.deepEqual(productErrors(productValues(fields, [row])), {});
  const invalid = productValues({ ...fields, titleAr: " ", slug: "a b" },
    [{ ...row, sku: "!", sizeValue: "0", stock: "-2", price: "0" }]);
  assert.deepEqual(productErrors(invalid), {
    titleAr: "fieldRequired", slug: "slugFormat", "variants.0.sku": "skuFormat",
    "variants.0.sizeValue": "sizeFormat", "variants.0.stock": "stockFormat", "variants.0.price": "priceFormat",
  });
  assert.deepEqual(productErrors(productValues(fields, [{ ...row, compareAtPrice: "12.50" }])),
    { "variants.0.compareAtPrice": "compareFormat" });
});

test("points to both matching SKUs and equivalent sizes even when another field is invalid", () => {
  const variants = [row, { ...row, sku: " test-1 ", sizeValue: "١٠٠٠", sizeUnit: "G" }];
  assert.deepEqual(productErrors(productValues({ ...fields, descriptionFr: "" }, variants)), {
    descriptionFr: "fieldRequired", "variants.0.sku": "duplicateSku", "variants.1.sku": "duplicateSku",
    "variants.0.sizeValue": "duplicateSize", "variants.1.sizeValue": "duplicateSize",
  });
});
