"use client";
import { useEffect, useState } from "react";
import { StorefrontCardProduct } from "@/lib/api";
import { Design, headingFont } from "@/lib/design";
import { Skel } from "@/components/ui";
import ProductCard from "./Cards";
import { sf } from "./CartProvider";
import { useWishlist } from "./Wishlist";

const GRID = "grid grid-cols-2 gap-x-5 gap-y-9 md:grid-cols-3 lg:grid-cols-4";

export default function WishlistView({ design, currency, prefix }: { design: Design; currency: string; prefix: string }) {
  const { slugs, ready, remove } = useWishlist();
  const [products, setProducts] = useState<StorefrontCardProduct[] | null>(null);
  const [gone, setGone] = useState(0);
  const [failed, setFailed] = useState(false);
  const key = slugs.join(",");

  useEffect(() => {
    if (!ready) return;
    if (!key) { setProducts([]); return; }
    let live = true;
    sf<StorefrontCardProduct[]>(`/products/cards?limit=60&slugs=${encodeURIComponent(key)}`).then((r) => {
      if (!live) return;
      if (!r.ok) { setFailed(true); setProducts((p) => p ?? []); return; }
      setFailed(false);
      const order = new Map(slugs.map((s, i) => [s, i]));
      const list = [...r.data].sort((a, b) => (order.get(a.slug) ?? 0) - (order.get(b.slug) ?? 0));
      setProducts(list);
      // Unpublished or deleted products drop out quietly, with a note.
      const missing = slugs.filter((s) => !list.some((p) => p.slug === s));
      if (missing.length) { setGone(missing.length); remove(missing); }
    });
    return () => { live = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, key]);

  // Card placeholders only while products are really being fetched. An empty wishlist has nothing to fetch.
  const fetching = ready && !!key && products === null;
  const list = key ? products ?? [] : [];
  return (
    <div>
      <div className="mb-8 flex flex-wrap items-end justify-between gap-2">
        <h1 className={`${headingFont()} text-[1.75rem] font-bold sm:text-4xl`} style={{ color: "var(--brand-ink)" }}>Your wishlist</h1>
        {!!list.length && <p className="text-sm text-ink-500">{list.length} {list.length === 1 ? "item" : "items"}</p>}
      </div>
      {gone > 0 && <p role="status" className="mb-6 border border-ink-200 bg-ink-50 px-4 py-3 text-sm text-ink-600" style={{ borderRadius: "var(--r)" }}>{gone === 1 ? "1 saved item is" : `${gone} saved items are`} no longer sold here and was removed.</p>}
      {failed && <p role="alert" className="mb-6 text-sm text-magenta-600">Could not refresh your wishlist. Showing what we already have.</p>}
      {!ready ? null : fetching ? (
        <div role="status" aria-label="Loading your wishlist" className={GRID}>
          {Array.from({ length: 4 }, (_, i) => <div key={i}><Skel className="aspect-[4/5] !rounded-xl" /><Skel className="mt-3 h-3.5 w-3/4" /><Skel className="mt-2 h-3 w-1/3" /></div>)}
        </div>
      ) : !list.length ? (
        <div className="mx-auto max-w-sm py-16 text-center">
          <p className="text-lg font-semibold">Nothing saved yet</p>
          <p className="mt-1 text-ink-500">Tap the heart on any product to keep it here for later.</p>
          <a href={`${prefix}/`} className="mt-6 inline-block px-6 py-3 font-semibold" style={{ background: "var(--brand)", color: "var(--on-brand)", borderRadius: "var(--btn-r)" }}>Browse products</a>
        </div>
      ) : (
        <ul className={GRID}>
          {list.map((p) => <li key={p.id} className="flex"><div className="w-full"><ProductCard p={p} design={design} currency={currency} prefix={prefix} /></div></li>)}
        </ul>
      )}
    </div>
  );
}
