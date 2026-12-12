import { Suspense } from "react";
import { getDraftToken, getStoreCtx } from "@/lib/server";
import Home from "@/components/storefront/Homes";
import FilterBar from "@/components/storefront/FilterBar";
import { visibleFilters } from "@/lib/filters";
import { DEFAULT_FILTERS, Facets, Product, Store, storefront } from "@/lib/api";
import { resolveDesign } from "@/lib/design";
import { loadPage } from "@/lib/pages";

type Search = { q?: string; category?: string; min?: string; max?: string; stock?: string; sale?: string; sort?: string };
const SORTS = ["featured", "newest", "price_asc", "price_desc"];
const num = (v?: string) => (v && /^\d+(\.\d+)?$/.test(v) ? v : undefined);

export default async function Page({ searchParams }: { searchParams: Promise<Search> }) {
  const sp = await searchParams;
  const ctx = await getStoreCtx();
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
  p.set("limit", "60");

  const [products, facets, page] = await Promise.all([
    storefront<Product[]>(`/products?${p}`, ctx),
    settings.enabled ? storefront<Facets>(`/facets${filterQs ? `?${filterQs}` : ""}`, ctx) : Promise.resolve(null),
    loadPage("home", ctx, await getDraftToken()),
  ]);
  if (!products) return <p className="py-24 text-center text-ink-500">Store not found.</p>;

  const design = resolveDesign(store.theme);
  const narrowed = settings.enabled && /(?:^|&)(collection|min_price|max_price|in_stock|on_sale)=/.test(filterQs);
  const show = facets && Object.values(visibleFilters(settings, facets)).some(Boolean);
  const toolbar = show ? <Suspense><FilterBar settings={settings} facets={facets} currency={store.currency} shape={design.tokens.controls} /></Suspense> : undefined;

  return <Home page={page} store={store} products={products} q={sp.q} design={design} prefix={ctx.prefix} toolbar={toolbar} narrowed={narrowed} total={facets?.total} />;
}
