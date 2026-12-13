import type { Metadata } from "next";
import { getDraftToken, getStoreCtx } from "@/lib/server";
import StorePageNotFound from "../../not-found";
import { StorefrontCardProduct, Store, storefront } from "@/lib/api";
import { resolveDesign } from "@/lib/design";
import { loadPage } from "@/lib/pages";
import { CollectionPageBody } from "@/components/storefront/PageSections";

type Col = { id: string; title: string; slug: string };

async function find(slug: string) {
  const ctx = await getStoreCtx();
  const cols = await storefront<Col[]>("/collections", ctx);
  return { ctx, col: cols?.find((c) => c.slug === slug) ?? null };
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { col } = await find((await params).slug);
  return col ? { title: col.title } : { title: "Page not found", robots: { index: false } };
}

/** A category's own page (/collections/<name>), laid out by the store's category page design. */
export default async function CollectionPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const { ctx, col } = await find(slug);
  if (!col) return <StorePageNotFound />;
  const [store, products, page] = await Promise.all([
    storefront<Store>("/store", ctx),
    storefront<StorefrontCardProduct[]>(`/products/cards?collection=${encodeURIComponent(col.slug)}&limit=60`, ctx),
    loadPage("collection", ctx, await getDraftToken()),
  ]);
  if (!store) return <StorePageNotFound />;
  return <CollectionPageBody page={page} store={store} title={col.title} products={products ?? []} design={resolveDesign(store.theme)} prefix={ctx.prefix} />;
}
