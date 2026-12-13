import { Suspense } from "react";
import PageLoading from "../components/Loading";
import Storefront from "../components/Storefront";
import { storefront } from "../lib/server/catalog";

export const dynamic = "force-dynamic";
export default function Home() {
  return <Suspense fallback={<PageLoading />}><HomeContent /></Suspense>;
}

async function HomeContent() {
  const products = await storefront().catch(() => null);
  return <Storefront initialProducts={products} />;
}
