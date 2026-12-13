import { redirect } from "next/navigation";
import { currentAdmin } from "../../../lib/server/auth";
import { AdminHeader } from "../interface";

export const dynamic = "force-dynamic";
export default async function ProtectedLayout({ children }) {
  const admin = await currentAdmin().catch(() => null);
  if (!admin) redirect("/admin/login/");
  return <><AdminHeader /><main className="admin-main">{children}</main></>;
}
