import "./catalog.css";
import { Suspense } from "react";
import PageLoading from "../../components/Loading";
import Storefront from "../../components/Storefront";
import { storefront } from "../../lib/server/catalog";

export const dynamic = "force-dynamic";

// Keep the fallback local so missing product slugs can return HTTP 404 before streaming.
export default function Products() {
  return (
    <Suspense fallback={<PageLoading />}>
      <Catalog />
    </Suspense>
  );
}

async function Catalog() {
  const products = await storefront().catch(() => null);
  return <Storefront catalogPage initialProducts={products} />;
}
