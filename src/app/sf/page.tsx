import { Suspense } from "react";
import { getDraftToken, getStoreCtx } from "@/lib/server";
import Home from "@/components/storefront/Homes";
import FilterBar from "@/components/storefront/FilterBar";
import { visibleFilters } from "@/lib/filters";
import { DEFAULT_FILTERS, Facets, StorefrontCardProduct, Store, storefront } from "@/lib/api";
import { resolveDesign } from "@/lib/design";
import { loadPage } from "@/lib/pages";
import Link from "next/link";

type Search = { q?: string; category?: string; min?: string; max?: string; stock?: string; sale?: string; sort?: string; page?: string };
const SORTS = ["featured", "newest", "price_asc", "price_desc"];
const PAGE_SIZE = 24;
const num = (v?: string) => (v && /^\d+(\.\d+)?$/.test(v) ? v : undefined);

async function FilterToolbar({
  facetsPromise, settings, currency, shape,
}: {
  facetsPromise: Promise<Facets | null>;
  settings: typeof DEFAULT_FILTERS;
  currency: string;
  shape: "pill" | "boxed";
}) {
  const facets = await facetsPromise;
  if (!facets || !Object.values(visibleFilters(settings, facets)).some(Boolean)) return null;
  return <FilterBar settings={settings} facets={facets} currency={currency} shape={shape} />;
}

export default async function Page({ searchParams }: { searchParams: Promise<Search> }) {
  const sp = await searchParams;
  const ctx = await getStoreCtx();
  const pageNum = sp.page && /^\d+$/.test(sp.page) ? Math.max(1, Math.min(1000, Number(sp.page))) : 1;
  const store = await storefront<Store>("/store", ctx);
  if (!store) return <p className="py-24 text-center text-ink-500">Store not found.</p>;

  const settings = { ...DEFAULT_FILTERS, ...store.theme.filters };
  // Filter params only count when the owner has filters on; otherwise the page ignores them.
  const p = new URLSearchParams();
  if (sp.q) p.set("q", sp.q);
  if (settings.enabled) {
    if (settings.category && sp.category) p.set("collection", sp.category);
    if (settings.price && num(sp.min)) p.set("min_price", num(sp.min)!);
    if (settings.price && num(sp.max)) p.set("max_price", num(sp.max)!);
    if (settings.stock && sp.stock === "1") p.set("in_stock", "true");
    if (settings.sale && sp.sale === "1") p.set("on_sale", "true");
  }
  const filterQs = p.toString();
  if (settings.enabled && settings.sort && sp.sort && SORTS.includes(sp.sort)) p.set("sort", sp.sort);
  // Fetch one extra item to detect whether a next page exists, but render only 24 cards.
  p.set("limit", String(PAGE_SIZE + 1));
  p.set("offset", String((pageNum - 1) * PAGE_SIZE));

  // Start facets now, but don't wait for them before streaming the product grid.
  const facetsPromise = settings.enabled
    ? storefront<Facets>(`/facets${filterQs ? `?${filterQs}` : ""}`, ctx)
    : null;
  const [products, page] = await Promise.all([
    storefront<StorefrontCardProduct[]>(`/products/cards?${p}`, ctx),
    loadPage("home", ctx, await getDraftToken()),
  ]);
  if (!products) return <p className="py-24 text-center text-ink-500">Store not found.</p>;
  const visibleProducts = products.slice(0, PAGE_SIZE);

  const design = resolveDesign(store.theme);
  const narrowed = settings.enabled && /(?:^|&)(collection|min_price|max_price|in_stock|on_sale)=/.test(filterQs);
  const toolbar = facetsPromise ? <Suspense fallback={<div aria-hidden className="mb-4 h-10" />}>
    <FilterToolbar facetsPromise={facetsPromise} settings={settings} currency={store.currency} shape={design.tokens.controls} />
  </Suspense> : undefined;

  const pageHref = (n: number) => {
    const query = new URLSearchParams();
    for (const key of ["q", "category", "min", "max", "stock", "sale", "sort"] as const) {
      if (sp[key]) query.set(key, sp[key]!);
    }
    query.set("page", String(n));
    return `${ctx.prefix}/?${query}`;
  };
  const hasProductsSection = page.sections.some((s) => s.type === "products" && !s.hidden);

  return <>
    <Home page={page} store={store} products={visibleProducts} q={sp.q} design={design} prefix={ctx.prefix} toolbar={toolbar} narrowed={narrowed} />
    {hasProductsSection && (pageNum > 1 || products.length > PAGE_SIZE) && <nav aria-label="Product pages" className="mx-auto mt-10 flex max-w-6xl justify-center gap-3 px-5">
      {pageNum > 1 && <Link prefetch={false} href={pageHref(pageNum - 1)} className="rounded-full border border-ink-200 px-5 py-2 text-sm font-semibold hover:bg-ink-50">Previous products</Link>}
      {products.length > PAGE_SIZE && <Link prefetch={false} href={pageHref(pageNum + 1)} className="rounded-full border border-ink-200 px-5 py-2 text-sm font-semibold hover:bg-ink-50">More products</Link>}
    </nav>}
  </>;
}
