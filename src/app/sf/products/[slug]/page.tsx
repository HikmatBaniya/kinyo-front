import { getDraftToken, getStoreCtx } from "@/lib/server";
import StorePageNotFound from "../../not-found";
import { Product, Store, storefront } from "@/lib/api";
import { resolveDesign } from "@/lib/design";
import { loadPage } from "@/lib/pages";
import { ProductPageBody } from "@/components/storefront/PageSections";

export default async function ProductPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const ctx = await getStoreCtx();
  const [store, p, page] = await Promise.all([
    storefront<Store>("/store", ctx), storefront<Product>(`/products/${slug}`, ctx), loadPage("product", ctx, await getDraftToken()),
  ]);
  // Render the 404 view here instead of notFound(): thrown inside the store's loading boundary,
  // notFound() streams a fallback the browser never swaps in (page stays on the skeleton).
  if (!store || !p) return <StorePageNotFound />;
  return <ProductPageBody page={page} store={store} product={p} design={resolveDesign(store.theme)} prefix={ctx.prefix} ctx={ctx} />;
}
