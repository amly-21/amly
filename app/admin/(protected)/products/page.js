import { pageBounds } from "../../../../lib/pagination";
import { redirect } from "next/navigation";
import { currentAdmin } from "../../../../lib/server/auth";
import { db } from "../../../../lib/server/db";
import { productImages, publicImage } from "../../../../lib/server/catalog";
import { status } from "../../../../lib/rules";
import { AdminFailure, ProductList } from "../../interface";

const pageSize = 12;
export default async function ProductsPage({ searchParams }) {
  if (!(await currentAdmin().catch(() => null))) redirect("/admin/login/");
  const params = await searchParams;
  const q = typeof params.q === "string" ? params.q.trim().slice(0, 100) : "";
  const filter = status.safeParse(params.status).data ?? "";
  const where = {
    ...(filter && { status: filter }),
    ...(q && { OR: ["titleFr", "titleAr", "slug"].map((key) => ({
      [key]: { contains: q, mode: "insensitive" },
    })).concat({ variants: { some: { sku: { contains: q, mode: "insensitive" } } } }) }),
  };
  try {
    const count = await db.product.count({ where });
    const { page, pages, offset } = pageBounds(count, pageSize, params.page);
    const rows = await db.product.findMany({
      where, skip: offset, take: pageSize, orderBy: [{ updatedAt: "desc" }, { id: "asc" }],
      select: {
        id: true, updatedAt: true, slug: true, titleFr: true, titleAr: true, status: true,
        images: { ...productImages, take: 1 },
        variants: { where: { active: true }, orderBy: { grams: "asc" }, select: { id: true, stock: true, grams: true, sizeUnit: true } },
      },
    });
    return <ProductList key={JSON.stringify([q, filter, page])} rows={rows.map(({ images, updatedAt, ...row }) => ({
      ...row, revision: updatedAt.toISOString(), image: images[0] ? publicImage(images[0]) : null }))}
      q={q} filter={filter} page={page} pages={pages} />;
  } catch {
    return <AdminFailure />;
  }
}
