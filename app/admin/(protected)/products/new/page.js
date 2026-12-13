import { redirect } from "next/navigation";
import { currentAdmin } from "../../../../../lib/server/auth";
import ProductEditor from "../../../ProductEditor";

export default async function NewProduct() {
  if (!(await currentAdmin().catch(() => null))) redirect("/admin/login/");
  return <ProductEditor />;
}
