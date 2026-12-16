import { z } from "zod";

export const id = z.string().regex(/^[a-z0-9]{20,32}$/);
export const revision = z.iso.datetime();
export const productRemoval = z.array(z.object({ id, revision })).min(1).max(12)
  .refine((rows) => new Set(rows.map((row) => row.id)).size === rows.length);
export const status = z.enum(["DRAFT", "PUBLISHED", "ARCHIVED"]);
export const normalizeEmail = (email) => email.trim().toLowerCase();
export const credentials = z.object({
  email: z.string().max(254).transform(normalizeEmail).pipe(z.email()),
  password: z.string().min(1).max(256),
});
export const username = z.string().trim().toLowerCase().regex(/^[a-z0-9._-]{3,32}$/);
export const loginCredentials = credentials.extend({
  identifier: z.union([credentials.shape.email, username]),
}).omit({ email: true });

export function defaultUsername(email) {
  const base = normalizeEmail(email).split("@")[0].replace(/[^a-z0-9._-]/g, "").slice(0, 32);
  return base.length >= 3 ? base : "admin";
}

const price = z
  .string()
  .regex(/^\d{1,8}(\.\d{1,2})?$/)
  .refine((value) => Number(value) > 0);
export function variantGrams({ sizeUnit, sizeValue }) {
  return sizeUnit === "KG" ? Math.round(Number(sizeValue) * 1000) : Number(sizeValue);
}

export const validWeight = (grams) => Number.isInteger(grams) && grams >= 1 && grams <= 1_000_000;
export const validComparison = ({ compareAtPrice, price }) =>
  !compareAtPrice || Number(compareAtPrice) > Number(price);

export const variant = z
  .object({
    id: id.optional(),
    sku: z
      .string()
      .trim()
      .toUpperCase()
      .regex(/^[A-Z0-9][A-Z0-9_-]{0,63}$/),
    sizeValue: z.string().regex(/^\d{1,5}(\.\d{1,3})?$/),
    sizeUnit: z.enum(["G", "KG", "ML"]),
    price,
    compareAtPrice: z.union([price, z.literal("")]),
    stock: z.number().int().min(0).max(1_000_000),
    active: z.boolean(),
  })
  .transform((value) => ({
    ...value,
    grams: variantGrams(value),
    compareAtPrice: value.compareAtPrice || null,
  }))
  .refine(
    ({ grams }) => validWeight(grams),
    { path: ["sizeValue"] },
  )
  .refine(
    validComparison,
    { path: ["compareAtPrice"] },
  );

const title = z.string().trim().min(1).max(120);
const description = z.string().trim().min(1).max(3000);
export const product = z
  .object({
    revision: revision.optional(),
    slug: z
      .string()
      .trim()
      .toLowerCase()
      .max(100)
      .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
    titleFr: title,
    titleAr: title,
    descriptionFr: description,
    descriptionAr: description,
    category: z.enum(["AMLOU", "HONEY", "OIL"]).optional(),
    featured: z.boolean(),
    variants: z.array(variant).min(1).max(30),
  })
  .refine(
    ({ variants }) =>
      ["sku", "grams"].every(
        (key) => new Set(variants.map((v) => v[key])).size === variants.length,
      ) &&
      new Set(variants.flatMap((v) => (v.id ? [v.id] : []))).size ===
        variants.filter((v) => v.id).length,
    { path: ["variants"] },
  );

export const alt = z.object({ altFr: title, altAr: title });
export const imageOrder = z
  .object({
    primary: id,
    images: z.array(alt.extend({ id })).min(1).max(12),
  })
  .refine(
    ({ primary, images }) =>
      images.some((image) => image.id === primary) &&
      new Set(images.map((image) => image.id)).size === images.length,
  );

export const cartLimit = 20;
export const cartLines = z
  .array(z.object({ id, qty: z.number().int().min(1).max(cartLimit) }))
  .min(1)
  .max(100)
  .refine(
    (lines) => new Set(lines.map((line) => line.id)).size === lines.length,
  );

export function quoteCart(lines, variants) {
  const index = new Map(variants.map((item) => [item.id, item]));
  const issues = lines
    .filter(({ id, qty }) => {
      const item = index.get(id);
      return !item || qty > item.stock;
    })
    .map(({ id }) => id);
  if (issues.length) return { issues };
  const prices = lines.map(({ id }) => ({
    id,
    cents: Math.round(Number(index.get(id).price) * 100),
  }));
  return {
    totalCents: lines.reduce(
      (total, { qty }, i) => total + qty * prices[i].cents,
      0,
    ),
    prices,
    issues: [],
  };
}

export const imageFolder = (productId) => `amlou-atelier/products/${productId}`;
export function ownsImage(productId, publicId) {
  const prefix = imageFolder(productId) + "/";
  return (
    id.safeParse(productId).success &&
    publicId.startsWith(prefix) &&
    /^[a-f0-9-]{36}$/.test(publicId.slice(prefix.length))
  );
}

export function adminIdentity(session) {
  const parsed = id.safeParse(session?.user?.id);
  return parsed.success ? parsed.data : null;
}

export function sameOrigin(request, configuredUrl) {
  if (!configuredUrl) return false;
  return request.headers.get("origin") === new URL(configuredUrl).origin;
}
