import { headers } from "next/headers";
import Home from "@/components/storefront/Homes";
import { Product, Store, Template, storefront } from "@/lib/api";

export default async function Page({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const { q } = await searchParams;
  const host = (await headers()).get("x-store-host") ?? "";
  const [store, products] = await Promise.all([
    storefront<Store>("/store", host),
    storefront<Product[]>(`/products${q ? `?q=${encodeURIComponent(q)}` : ""}`, host),
  ]);
  if (!store || !products) return <p className="py-24 text-center text-ink-500">Store not found.</p>;
  return <Home store={store} products={products} q={q} template={(store.theme.template ?? "market") as Template} />;
}
