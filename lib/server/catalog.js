import "server-only";
import { db } from "./db";
import { conflict, missing, RequestError } from "./http";

export const availableVariant = {
  active: true,
  product: { status: "PUBLISHED" },
};
export const productImages = { orderBy: [{ primary: "desc" }, { position: "asc" }, { id: "asc" }] };
export const variantOrder = { grams: "asc" };

export async function storefront() {
  const products = await db.product.findMany({
    where: { status: "PUBLISHED" },
    orderBy: [{ featured: "desc" }, { createdAt: "asc" }, { id: "asc" }],
    include: {
      images: productImages,
      variants: { where: { active: true }, orderBy: variantOrder },
    },
  });
  return products.map(({ id, slug, titleFr, titleAr, descriptionFr, descriptionAr, featured, images, variants }) => ({
    id, slug, titleFr, titleAr, descriptionFr, descriptionAr, featured,
    images: images.map(publicImage),
    variants: variants.map(({ id, grams, stock, price, compareAtPrice }) => ({
      id, grams, stock, price: Number(price), compareAtPrice: compareAtPrice === null ? null : Number(compareAtPrice),
    })),
  }));
}

export function publicImage({ id, secureUrl, width, height, altFr, altAr, primary }) {
  return { id, secureUrl, width, height, altFr, altAr, primary };
}

export async function lockProduct(tx, id) {
  const rows = await tx.$queryRaw`SELECT id, "updatedAt" FROM "Product" WHERE id = ${id} FOR UPDATE`;
  if (!rows.length) throw missing();
  return rows[0].updatedAt.toISOString();
}

const savedProduct = { id: true, updatedAt: true, variants: { select: { id: true, sku: true } } };

export async function saveProduct(productId, values) {
  try {
    return await writeProduct(productId, values);
  } catch (error) {
    if (error.code !== "P2002") throw error;
    // Check after rollback so we can name all conflicting fields, including on create.
    const [slugOwner, taken] = await Promise.all([
      db.product.findUnique({ where: { slug: values.slug }, select: { id: true } }),
      db.productVariant.findMany({
        where: { sku: { in: values.variants.map((item) => item.sku) },
          ...(productId && { productId: { not: productId } }) },
        select: { sku: true },
      }),
    ]);
    const fields = {};
    if (slugOwner && slugOwner.id !== productId) fields.slug = "slugTaken";
    values.variants.forEach(({ sku }, index) => {
      if (taken.some((row) => row.sku === sku)) fields[`variants.${index}.sku`] = "skuTaken";
    });
    if (Object.keys(fields).length) throw new RequestError("checkFields", 409, fields);
    throw error;
  }
}

async function writeProduct(productId, { variants, revision, ...fields }) {
  if (!productId) {
    if (variants.some((item) => item.id)) throw conflict();
    return db.product.create({ data: { ...fields, variants: { create: variants } }, select: savedProduct });
  }
  return db.$transaction(async (tx) => {
    if ((await lockProduct(tx, productId)) !== revision) throw conflict();
    await tx.$executeRaw`SET CONSTRAINTS "ProductVariant_sku_key", "ProductVariant_productId_grams_key" DEFERRED`;
    const previous = await tx.productVariant.findMany({ where: { productId }, select: { id: true, grams: true } });
    const existingIds = new Set(previous.map((item) => item.id));
    const keptIds = variants.flatMap((item) => item.id ? [item.id] : []);
    if (keptIds.some((id) => !existingIds.has(id))) throw conflict();
    const changed = previous.filter(({ id, grams }) => {
      const next = variants.find((v) => v.id === id);
      return !next || next.grams !== grams;
    });
    if (changed.length && await tx.orderItem.findFirst({
      where: { variantId: { in: changed.map((v) => v.id) }, order: { status: { in: ["PENDING", "CONFIRMED", "SHIPPED"] } } },
    })) throw new RequestError("variantInUse", 409);
    await tx.productVariant.deleteMany({ where: { productId, id: { notIn: keptIds } } });
    for (const { id, ...data } of variants) {
      if (id) await tx.productVariant.update({ where: { id }, data });
      else await tx.productVariant.create({ data: { ...data, productId } });
    }
    return tx.product.update({ where: { id: productId }, data: fields, select: savedProduct });
  });
}
