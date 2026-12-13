import { v2 as cloudinary } from "cloudinary";
import { ownsImage } from "./rules.js";

export function imageService() {
  const { CLOUDINARY_CLOUD_NAME: cloud_name, CLOUDINARY_API_KEY: api_key, CLOUDINARY_API_SECRET: api_secret } = process.env;
  if (!cloud_name || !api_key || !api_secret) throw new Error("Cloudinary configuration missing");
  cloudinary.config({ cloud_name, api_key, api_secret, secure: true });
  return cloudinary;
}

export async function purgeImage(db, job) {
  if (!ownsImage(job.productId, job.publicId)) return false;
  if (await db.productImage.findUnique({ where: { publicId: job.publicId }, select: { id: true } })) return false;
  const result = await imageService().uploader.destroy(job.publicId, { resource_type: "image", invalidate: true, timeout: 15_000 });
  if (result.result !== "ok" && result.result !== "not found") return false;
  await db.imageCleanup.deleteMany({ where: { publicId: job.publicId } });
  return true;
}
