import { getStoreCtx } from "@/lib/server";
import Home from "@/components/storefront/Homes";
import { Product, Store, Template, storefront } from "@/lib/api";

export default async function Page({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const { q } = await searchParams;
  const ctx = await getStoreCtx();
  const [store, products] = await Promise.all([
    storefront<Store>("/store", ctx),
    storefront<Product[]>(`/products${q ? `?q=${encodeURIComponent(q)}` : ""}`, ctx),
  ]);
  if (!store || !products) return <p className="py-24 text-center text-ink-500">Store not found.</p>;
  return <Home store={store} products={products} q={q} template={(store.theme.template ?? "market") as Template} prefix={ctx.prefix} />;
}
