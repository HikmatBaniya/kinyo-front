import { headers } from "next/headers";
import { notFound } from "next/navigation";
import Gallery from "@/components/Gallery";
import VariantPicker from "@/components/VariantPicker";
import { Product, Store, storefront } from "@/lib/api";

export default async function ProductPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const host = (await headers()).get("x-store-host") ?? "";
  const [store, p] = await Promise.all([storefront<Store>("/store", host), storefront<Product>(`/products/${slug}`, host)]);
  if (!store || !p) notFound();
  return (
    <>
      <a href="/" className="mb-6 inline-block text-sm font-medium text-ink-600 hover:text-ink-900">‹ All products</a>
      <div className="grid gap-10 md:grid-cols-[1.1fr_1fr]">
        <Gallery images={p.images} title={p.title} />
        <div className="md:pt-4">
          <h1 className="text-4xl font-bold leading-tight">{p.title}</h1>
          <div className="mt-5"><VariantPicker variants={p.variants} currency={store.currency} /></div>
          {p.description && <p className="mt-8 max-w-prose whitespace-pre-line border-t border-ink-100 pt-6 leading-relaxed text-ink-700">{p.description}</p>}
        </div>
      </div>
    </>
  );
}
