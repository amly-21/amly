import { redirect } from "next/navigation";
import { currentAdmin } from "../../../../lib/server/auth";
import { db } from "../../../../lib/server/db";
import { orderStatus } from "../../../../lib/order-rules";
import { AdminFailure } from "../../interface";
import Orders from "../../Orders";

export default async function OrdersPage({ searchParams }) {
  if (!(await currentAdmin().catch(() => null))) redirect("/admin/login/");
  const params = await searchParams;
  const status = orderStatus.safeParse(params.status).data;
  const where = status ? { status } : {};
  try {
    const count = await db.customerOrder.count({ where });
    const pages = Math.max(1, Math.ceil(count / 15));
    const page = Math.min(pages, Math.max(1, Math.floor(Number(params.page)) || 1));
    const rows = await db.customerOrder.findMany({
      where, orderBy: [{ createdAt: "desc" }, { id: "desc" }], skip: (page - 1) * 15, take: 15,
      omit: { requestId: true, fingerprint: true, updatedAt: true },
      include: { items: { orderBy: { sku: "asc" } } },
    });
    return <Orders status={status} count={count} pages={pages} page={page}
      rows={rows.map(({ total, items, ...row }) => ({
        ...row, total: Number(total),
        items: items.map((item) => ({ ...item, unitPrice: Number(item.unitPrice) })),
      }))} />;
  } catch {
    return <AdminFailure />;
  }
}
