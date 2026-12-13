import "server-only";
import { randomUUID } from "node:crypto";
import { imageFolder, ownsImage } from "../rules";
import { imageService, purgeImage } from "../cloudinary";
import { db } from "./db";
import { lockProduct, productImages, publicImage } from "./catalog";
import { RequestError, conflict, invalid, missing, readBody } from "./http";

const maxBytes = 4 * 1024 * 1024;
const mime = {
  "image/jpeg": (b) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff,
  "image/png": (b) => b.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])),
  "image/webp": (b) => b.toString("ascii", 0, 4) === "RIFF" && b.toString("ascii", 8, 12) === "WEBP",
};

async function upload(sdk, buffer, leaf, folder) {
  return new Promise((resolve, reject) => {
    const stream = sdk.uploader.upload_stream({
      public_id: leaf, folder, overwrite: false, resource_type: "image",
      allowed_formats: ["jpg", "jpeg", "png", "webp"], timeout: 45_000,
    }, (error, result) => error ? reject(error) : resolve(result));
    stream.on("error", reject);
    stream.end(buffer);
  });
}

export async function listImages(productId) {
  return (await db.productImage.findMany({ where: { productId }, orderBy: [{ position: "asc" }, { id: "asc" }] })).map(publicImage);
}

async function existingImage(tx, productId, imageId) {
  const image = await tx.productImage.findFirst({ where: { productId, id: imageId } });
  if (!image || !ownsImage(productId, image.publicId)) throw missing();
  return image;
}

const queue = (tx, productId, publicId) => tx.imageCleanup.create({
  data: { productId, publicId, availableAt: new Date() },
});

export async function saveImage(request, productId, replacementId) {
  const type = request.headers.get("content-type");
  if (!Object.hasOwn(mime, type)) throw invalid();
  const bytes = await readBody(request, maxBytes);
  if (!mime[type](bytes)) throw invalid();
  const product = await db.product.findUnique({
    where: { id: productId }, select: { titleFr: true, titleAr: true, _count: { select: { images: true } } },
  });
  if (!product) throw missing();
  if (replacementId) await existingImage(db, productId, replacementId);
  else if (product._count.images >= 12) throw conflict();

  let sdk;
  try {
    sdk = imageService();
  } catch {
    throw new RequestError("imageConfig", 502);
  }
  const folder = imageFolder(productId);
  const leaf = randomUUID();
  const publicId = `${folder}/${leaf}`;
  // A delayed job covers a lost upload response or an interrupted database write.
  await db.imageCleanup.create({ data: { productId, publicId, availableAt: new Date(Date.now() + 3_600_000) } });
  const result = await upload(sdk, bytes, leaf, folder).catch((error) => {
    const status = error?.http_code ?? error?.error?.http_code;
    if (status === 403) throw new RequestError("imagePermission", 502);
    if (status === 401) throw new RequestError("imageConfig", 502);
    if (status === 413) throw new RequestError("limit", 413);
    throw new RequestError("imageUploadFailed", 502);
  });
  const url = new URL(result.secure_url);
  const prefix = `/${process.env.CLOUDINARY_CLOUD_NAME}/image/upload/`;
  if (result.public_id !== publicId || url.origin !== "https://res.cloudinary.com" || !url.pathname.startsWith(prefix)
      || url.search || !Number.isInteger(result.width) || result.width < 1
      || !Number.isInteger(result.height) || result.height < 1) throw invalid();
  const asset = { publicId, secureUrl: url.href, width: result.width, height: result.height };

  const previous = await db.$transaction(async (tx) => {
    await lockProduct(tx, productId);
    let job = null;
    if (replacementId) {
      const old = await existingImage(tx, productId, replacementId);
      await tx.productImage.update({ where: { id: old.id }, data: asset });
      job = await queue(tx, productId, old.publicId);
    } else {
      const images = await tx.productImage.findMany({ where: { productId }, select: { position: true } });
      if (images.length >= 12) throw conflict();
      await tx.productImage.create({ data: {
        ...asset, productId, altFr: product.titleFr, altAr: product.titleAr,
        primary: images.length === 0, position: Math.max(-1, ...images.map((image) => image.position)) + 1,
      } });
    }
    await tx.imageCleanup.delete({ where: { publicId, availableAt: { gt: new Date() } } });
    return job;
  });
  if (previous) await purgeImage(db, previous).catch(() => {});
}

export async function orderImages(productId, { primary, images }) {
  await db.$transaction(async (tx) => {
    await lockProduct(tx, productId);
    const stored = await tx.productImage.findMany({ where: { productId } });
    const ids = new Set(stored.filter((image) => ownsImage(productId, image.publicId)).map((image) => image.id));
    if (stored.length !== images.length || images.some((image) => !ids.has(image.id))) throw conflict();
    await tx.productImage.updateMany({ where: { productId, primary: true }, data: { primary: false } });
    for (const [position, { id, altFr, altAr }] of images.entries()) {
      await tx.productImage.update({ where: { id }, data: { position, altFr, altAr, primary: id === primary } });
    }
  });
}

export async function deleteImage(productId, imageId) {
  const job = await db.$transaction(async (tx) => {
    await lockProduct(tx, productId);
    const image = await existingImage(tx, productId, imageId);
    await tx.productImage.delete({ where: { id: image.id } });
    if (image.primary) {
      const first = await tx.productImage.findFirst({ where: { productId }, ...productImages });
      if (first) await tx.productImage.update({ where: { id: first.id }, data: { primary: true } });
    }
    return queue(tx, productId, image.publicId);
  });
  await purgeImage(db, job).catch(() => {});
}
