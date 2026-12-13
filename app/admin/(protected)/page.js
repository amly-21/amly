import { currentAdmin } from "../../../lib/server/auth";
import { db } from "../../../lib/server/db";
import { redirect } from "next/navigation";
import { AdminFailure, Overview } from "../interface";

export default async function AdminPage() {
  const id = await currentAdmin().catch(() => null);
  if (!id) redirect("/admin/login/");
  try {
    const inventory = { active: true, product: { status: { not: "ARCHIVED" } } };
    const [admin, ...results] = await db.$transaction([
      db.admin.findUniqueOrThrow({ where: { id }, select: { username: true } }),
      db.product.count(), db.product.count({ where: { status: "PUBLISHED" } }),
      db.productVariant.count({ where: inventory }),
      db.productVariant.count({ where: { ...inventory, stock: { gt: 0, lte: 5 } } }),
      db.productVariant.count({ where: { ...inventory, stock: 0 } }),
      db.product.findMany({
        take: 5, orderBy: [{ updatedAt: "desc" }, { id: "asc" }],
        select: { id: true, titleFr: true, titleAr: true, status: true },
      }),
    ]);
    return <Overview username={admin.username} counts={results.slice(0, -1)} recent={results.at(-1)} />;
  } catch {
    return <AdminFailure />;
  }
}
