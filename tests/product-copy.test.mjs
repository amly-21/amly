import assert from "node:assert/strict";
import { test } from "node:test";
import { productDefaults } from "../lib/product-copy.js";

test("product URLs normalize French titles and fit the slug field", () => {
  assert.equal(productDefaults({ titleFr: "  Cœur d’Amande — Édition 250 g " }).slug, "coeur-d-amande-edition-250-g");
  assert.equal(productDefaults({ titleFr: "a".repeat(99) + " b" }).slug, "a".repeat(99));
});

test("each suggested description uses its own title", () => {
  const fields = productDefaults({titleFr: "Amlou", titleAr: "أملو"});
  assert.match(fields.descriptionFr, /Amlou/);
  assert.match(fields.descriptionAr, /أملو/);
  assert.equal(productDefaults({titleFr: "Amlou"}).descriptionAr, "");
});
