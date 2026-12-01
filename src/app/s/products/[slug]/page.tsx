import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { Product, Store, formatPrice, storefront } from "@/lib/api";

export default async function ProductPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const host = (await headers()).get("x-store-host") ?? "";
  const [store, p] = await Promise.all([storefront<Store>("/store", host), storefront<Product>(`/products/${slug}`, host)]);
  if (!store || !p) notFound();
  return (
    <div className="grid gap-8 md:grid-cols-2">
      <div className="aspect-square overflow-hidden rounded-lg bg-gray-100">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {p.images[0] && <img src={p.images[0]} alt={p.title} className="h-full w-full object-cover" />}
      </div>
      <div>
        <h1 className="text-3xl font-bold">{p.title}</h1>
        <p className="mt-4 whitespace-pre-line text-gray-700">{p.description}</p>
        <ul className="mt-6 divide-y rounded-lg border bg-white">
          {p.variants.map((v) => {
            const left = v.on_hand - v.reserved;
            return (
              <li key={v.id} className="flex items-center justify-between px-4 py-3">
                <span>{v.title}</span>
                <span className="text-sm text-gray-600">
                  {formatPrice(v.price, store.currency)} · {v.track_inventory && left <= 0 ? "Sold out" : "In stock"}
                </span>
              </li>
            );
          })}
        </ul>
        <p className="mt-4 text-xs text-gray-500">Cart and checkout arrive in the next iteration.</p>
      </div>
    </div>
  );
}
