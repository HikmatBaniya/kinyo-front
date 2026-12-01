import { headers } from "next/headers";
import { Product, Store, formatPrice, storefront } from "@/lib/api";

export default async function Home({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const { q } = await searchParams;
  const host = (await headers()).get("x-store-host") ?? "";
  const [store, products] = await Promise.all([
    storefront<Store>("/store", host),
    storefront<Product[]>(`/products${q ? `?q=${encodeURIComponent(q)}` : ""}`, host),
  ]);
  if (!store || !products)
    return <p className="py-24 text-center text-gray-600">Store not found.</p>;
  if (!products.length) return <p className="py-24 text-center text-gray-600">{q ? "No products match your search." : "No products yet."}</p>;
  return (
    <ul className="grid grid-cols-2 gap-6 md:grid-cols-3 lg:grid-cols-4">
      {products.map((p) => {
        const prices = p.variants.map((v) => Number(v.price));
        const soldOut = p.variants.every((v) => v.track_inventory && v.on_hand - v.reserved <= 0);
        return (
          <li key={p.id}>
            <a href={`/products/${p.slug}`} className="block">
              <div className="aspect-square overflow-hidden rounded-lg bg-gray-100">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                {p.images[0] && <img src={p.images[0]} alt={p.title} className="h-full w-full object-cover" />}
              </div>
              <h2 className="mt-2 font-medium">{p.title}</h2>
              <p className="text-sm text-gray-600">
                {soldOut ? "Sold out" : `${prices.length > 1 ? "From " : ""}${formatPrice(Math.min(...prices), store.currency)}`}
              </p>
            </a>
          </li>
        );
      })}
    </ul>
  );
}
