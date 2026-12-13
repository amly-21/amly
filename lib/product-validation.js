import { product, validWeight, validComparison, variantGrams } from "./rules.js";

function decimalInput(value) {
  return String(value).trim().replace(/[٠-٩۰-۹]/g, (digit) => String(digit.charCodeAt(0) & 15)).replace(/[٫,]/, ".");
}

export function productValues(fields, variants, revision) {
  return {
    ...fields, revision,
    variants: variants.map((variant) => {
      const stock = decimalInput(variant.stock);
      return {
        ...variant, sizeValue: decimalInput(variant.sizeValue), price: decimalInput(variant.price),
        compareAtPrice: decimalInput(variant.compareAtPrice), stock: /^\d+$/.test(stock) ? Number(stock) : null,
      };
    }),
  };
}

export function productErrors(values) {
  const result = product.safeParse(values);
  if (result.success) return {};
  const errors = {};
  const codes = {
    slug: "slugFormat", sku: "skuFormat", sizeValue: "sizeFormat", stock: "stockFormat",
    price: "priceFormat", compareAtPrice: "compareFormat",
  };
  for (const issue of result.error.issues) {
    const [first, index, field] = issue.path;
    if (first === "variants" && !field) continue;
    const key = field ?? first;
    const value = field ? values.variants[index][field] : values[first];
    const empty = typeof value === "string" && !value.trim();
    errors[issue.path.join(".")] = empty && key !== "slug" ? "fieldRequired" : codes[key] ?? "invalid";
  }

  // The schema checks uniqueness on the whole array. Mark both matching rows.
  const seen = new Map();
  function markDuplicate(key, path, code) {
    if (seen.has(key)) {
      errors[seen.get(key)] = code;
      errors[path] = code;
    } else seen.set(key, path);
  }
  values.variants.forEach((variant, index) => {
    const prefix = "variants." + index + ".";
    if (!errors[prefix + "sku"]) {
      markDuplicate("sku:" + variant.sku.trim().toUpperCase(), prefix + "sku", "duplicateSku");
    }
    // Other invalid fields can prevent Zod from reaching the transformed row checks.
    if (!errors[prefix + "sizeValue"]) {
      const grams = variantGrams(variant);
      if (!validWeight(grams)) errors[prefix + "sizeValue"] = "sizeFormat";
      else markDuplicate("grams:" + grams, prefix + "sizeValue", "duplicateSize");
    }
    if (!errors[prefix + "price"] && !validComparison(variant)) {
      errors[prefix + "compareAtPrice"] = "compareFormat";
    }
  });
  if (!Object.keys(errors).length) errors.form = "invalid";
  return errors;
}
