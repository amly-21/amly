import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { productText } from "../i18n/product-text.js";

function structure(value) {
  if (typeof value === "string") {
    assert.ok(value.trim());
    return (value.match(/\{\w+\}/g) ?? []).sort();
  }
  if (Array.isArray(value)) return value.map(structure);
  return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, structure(item)]));
}

for (const section of ["store", "home", "catalog", "admin"]) {
  test(`English ${section} has all translations and placeholders`, () => {
    const load = (lang) => JSON.parse(readFileSync(new URL(`../i18n/${lang}-${section}.json`, import.meta.url), "utf8"));
    assert.deepEqual(structure(load("en")), structure(load("fr")));
  });
}

test("English product text translates known copy and preserves new catalog entries", () => {
  const product = { titleFr: "Miel de thym", titleAr: "عسل الزعتر", altFr: "Miel de thym — présentation" };
  assert.equal(productText(product, "en"), "Thyme honey");
  assert.equal(productText(product, "en", "alt"), "Thyme honey — product display");
  assert.equal(productText(product, "ar"), product.titleAr);
  assert.equal(productText(product, "fr"), product.titleFr);
  assert.equal(productText({ titleFr: "AMLY Special" }, "en"), "AMLY Special");
});
