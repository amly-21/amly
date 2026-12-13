import { redirect } from "next/navigation";
import { currentAdmin } from "../../../../../lib/server/auth";
import { db } from "../../../../../lib/server/db";
import { publicImage, variantOrder } from "../../../../../lib/server/catalog";
import { id as idSchema } from "../../../../../lib/rules";
import { AdminFailure } from "../../../interface";
import ProductEditor from "../../../ProductEditor";

export default async function EditProduct({ params }) {
  if (!(await currentAdmin().catch(() => null))) redirect("/admin/login/");
  const { id } = await params;
  if (!idSchema.safeParse(id).success) return <AdminFailure code="missing" />;
  try {
    const row = await db.product.findUnique({
      where: { id }, include: {
        images: { orderBy: [{ position: "asc" }, { id: "asc" }] },
        variants: { orderBy: variantOrder },
      },
    });
    if (!row) return <AdminFailure code="missing" />;
    const { images, variants, createdAt, updatedAt, ...fields } = row;
    return <ProductEditor key={id} initial={{
      ...fields, revision: updatedAt.toISOString(), images: images.map(publicImage),
      variants: variants.map(({ id, sku, sizeValue, sizeUnit, price, compareAtPrice, stock, active }) => ({
        id, sku, sizeValue: sizeValue.toString(), sizeUnit, price: price.toString(),
        compareAtPrice: compareAtPrice?.toString() ?? "", stock, active,
      })),
    }} />;
  } catch {
    return <AdminFailure />;
  }
}
