import { notFound } from "next/navigation";
import Storefront from "../../../components/Storefront";
import { storefront } from "../../../lib/server/catalog";

export default async function ProductPage({ params, searchParams }) {
  const { slug } = await params;
  const [products, query] = await Promise.all([storefront(), searchParams]);
  const grams = typeof query.size === "string" ? Number(query.size) : 0;
  if (!products.some((product) => product.slug === slug)) notFound();
  return <Storefront catalogPage productSlug={slug} initialGrams={grams} initialProducts={products} />;
}
