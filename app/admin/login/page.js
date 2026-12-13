import { redirect } from "next/navigation";
import { currentAdmin } from "../../../lib/server/auth";
import { Login } from "../interface";

export const dynamic = "force-dynamic";
export default async function LoginPage() {
  if (await currentAdmin().catch(() => null)) redirect("/admin/");
  return <Login />;
}
