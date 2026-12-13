import Storefront from "../../components/Storefront";
import { storefront } from "../../lib/server/catalog";

export const dynamic = "force-dynamic";
export default async function Products() {
  const products = await storefront().catch(() => null);
  return <Storefront catalogPage initialProducts={products} />;
}
