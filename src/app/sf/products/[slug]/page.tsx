import { getStoreCtx } from "@/lib/server";
import StorePageNotFound from "../../not-found";
import Gallery from "@/components/Gallery";
import VariantPicker from "@/components/VariantPicker";
import { Product, Store, storefront } from "@/lib/api";

export default async function ProductPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const ctx = await getStoreCtx();
  const [store, p] = await Promise.all([storefront<Store>("/store", ctx), storefront<Product>(`/products/${slug}`, ctx)]);
  // Render the 404 view here instead of notFound(): thrown inside the store's loading boundary,
  // notFound() streams a fallback the browser never swaps in (page stays on the skeleton).
  if (!store || !p) return <StorePageNotFound />;
  return (
    <>
      <a href={`${ctx.prefix}/`} className="mb-6 inline-block text-sm font-medium text-ink-600 hover:text-ink-900">‹ All products</a>
      <div className="grid gap-10 md:grid-cols-[1.1fr_1fr]">
        <Gallery images={p.images} title={p.title} />
        <div className="md:pt-4">
          <h1 className="text-4xl font-bold leading-tight">{p.title}</h1>
          {p.short_description && <p className="mt-2 text-lg text-ink-600">{p.short_description}</p>}
          <div className="mt-5"><VariantPicker variants={p.variants} currency={store.currency} /></div>
          {p.description && <p className="mt-8 max-w-prose whitespace-pre-line border-t border-ink-100 pt-6 leading-relaxed text-ink-700">{p.description}</p>}
        </div>
      </div>
    </>
  );
}
