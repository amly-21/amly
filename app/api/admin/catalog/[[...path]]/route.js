import { revalidatePath } from "next/cache";
import { z } from "zod";
import { id, imageOrder, product, productRemoval, revision, sameOrigin, status } from "../../../../../lib/rules";
import { currentAdmin } from "../../../../../lib/server/auth";
import { deleteProducts, lockProduct, saveProduct } from "../../../../../lib/server/catalog";
import { db } from "../../../../../lib/server/db";
import { apiError, conflict, missing, readJson } from "../../../../../lib/server/http";
import { deleteImage, listImages, orderImages, saveImage } from "../../../../../lib/server/images";

export const maxDuration = 90;

async function mutate(request, context) {
  try {
    if (!sameOrigin(request, process.env.NEXTAUTH_URL) || !(await currentAdmin())) {
      return Response.json({ error: "unauthorized" }, { status: 403 });
    }
    const { path = [] } = await context.params;
    const [productId, action, imageId] = path;
    if (path.length > 3 || (productId && !id.safeParse(productId).success)
      || (imageId && !id.safeParse(imageId).success)) throw missing();
    let result;
    if (request.method === "DELETE" && !path.length) {
      result = await deleteProducts(await readJson(request, productRemoval));
    } else if (request.method === "POST" && !action) {
      result = await saveProduct(productId, await readJson(request, product));
    } else if (request.method === "PATCH" && action === "status" && !imageId) {
      const { status: nextStatus, revision: expected } = await readJson(request, z.object({ status, revision }));
      result = await db.$transaction(async (tx) => {
        if ((await lockProduct(tx, productId)) !== expected) throw conflict();
        return tx.product.update({ where: { id: productId }, data: { status: nextStatus },
          select: { status: true, updatedAt: true } });
      });
    } else if (action === "images") {
      if (request.method === "POST") await saveImage(request, productId, imageId);
      else if (request.method === "PATCH" && !imageId) await orderImages(productId, await readJson(request, imageOrder));
      else if (request.method === "DELETE" && imageId) await deleteImage(productId, imageId);
      else throw missing();
      result = { images: await listImages(productId) };
    } else {
      throw missing();
    }
    revalidatePath("/");
    revalidatePath("/admin/", "layout");
    return Response.json(result);
  } catch (error) {
    return apiError(error);
  }
}

export { mutate as POST, mutate as PATCH, mutate as DELETE };
