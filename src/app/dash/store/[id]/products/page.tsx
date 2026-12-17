"use client";
import { useDebounce } from "@/lib/useDebounce";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useStoreId } from "@/components/StoreShell";
import { Button, Empty, ErrorText, Ico, PageHeader, Panel, Placeholder, Skel, Spinner, icons } from "@/components/ui";
import ProductForm from "@/components/products/ProductForm";
import Lightbox from "@/components/products/Lightbox";
import Dropdown from "@/components/Select";
import { Collection, MyStore, Product, ProductPage, ProductStatus, Variant, formatPrice, mediaUrl } from "@/lib/api";
import { call } from "@/lib/client";
import { storefrontUrl } from "@/lib/routes";

/* ------------------------------------------------------------------ query state (mirrored in the URL) */

type Q = {
  q: string; status: ProductStatus | "all"; collection: string; availability: "" | "in_stock" | "low_stock" | "out_of_stock";
  min: string; max: string; brand: string; tag: string; featured: "" | "true"; sort: string; page: number; size: number;
};
const DEFAULTS: Q = { q: "", status: "all", collection: "", availability: "", min: "", max: "", brand: "", tag: "", featured: "", sort: "newest", page: 1, size: 20 };
const SORTS = [
  ["newest", "Newest first"], ["oldest", "Oldest first"], ["price_asc", "Price: low to high"], ["price_desc", "Price: high to low"],
  ["name_asc", "Name: A to Z"], ["name_desc", "Name: Z to A"], ["updated", "Recently edited"],
] as const;
const AVAIL = { in_stock: "In stock", low_stock: "Running low", out_of_stock: "Out of stock" } as const;
const LOW = 3;

function readQ(): Q {
  if (typeof window === "undefined") return DEFAULTS;
  const u = new URLSearchParams(window.location.search);
  const q = { ...DEFAULTS };
  for (const k of Object.keys(DEFAULTS) as (keyof Q)[]) {
    const v = u.get(k);
    if (v == null) continue;
    (q as Record<string, unknown>)[k] = typeof DEFAULTS[k] === "number" ? Math.max(1, Number(v) || DEFAULTS[k] as number) : v;
  }
  if (![10, 20, 50, 100].includes(q.size)) q.size = 20;
  return q;
}

function writeQ(q: Q) {
  const u = new URLSearchParams(window.location.search);
  for (const k of Object.keys(DEFAULTS) as (keyof Q)[]) {
    if (q[k] === DEFAULTS[k] || q[k] === "") u.delete(k); else u.set(k, String(q[k]));
  }
  u.delete("open");
  const s = u.toString();
  window.history.replaceState(null, "", `${window.location.pathname}${s ? `?${s}` : ""}`);
}

function apiParams(q: Q) {
  const p = new URLSearchParams({ sort: q.sort, limit: String(q.size), offset: String((q.page - 1) * q.size) });
  if (q.q.trim()) p.set("q", q.q.trim());
  if (q.status !== "all") p.set("status", q.status);
  for (const [k, v] of [["collection", q.collection], ["availability", q.availability], ["min_price", q.min], ["max_price", q.max], ["brand", q.brand], ["tag", q.tag], ["featured", q.featured]] as const) if (v) p.set(k, v);
  return p.toString();
}

/** Drop the "open this dialog" params once the dialog closes, so a reload doesn't reopen it. */
function clearFormParams() {
  const u = new URL(window.location.href);
  for (const k of ["edit", "open", "new"]) u.searchParams.delete(k);
  window.history.replaceState(null, "", u);
}

/* ------------------------------------------------------------------ helpers */

const available = (v: Variant) => v.on_hand - v.reserved;
function stockOf(p: Product) {
  const tracked = p.variants.filter((v) => v.track_inventory);
  const total = tracked.reduce((a, v) => a + Math.max(0, available(v)), 0);
  const untracked = tracked.length < p.variants.length;
  const out = !untracked && total === 0;
  const low = tracked.filter((v) => available(v) <= LOW).length;
  return { total, untracked, out, low };
}
function priceOf(p: Product) {
  const prices = p.variants.map((v) => Number(v.price));
  const min = Math.min(...prices), max = Math.max(...prices);
  const sale = p.variants.find((v) => v.compare_at_price && Number(v.compare_at_price) > Number(v.price));
  return { min, max, sale };
}
const fmtDate = (s: string) => new Date(s).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });

type Toast = { id: number; text: string; tone: "ok" | "err" };

/* ------------------------------------------------------------------ page */

export default function Products() {
  const id = useStoreId();
  const [q, setQState] = useState<Q>(DEFAULTS);
  const [search, setSearch] = useState("");
  const [data, setData] = useState<ProductPage | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [collections, setCollections] = useState<Collection[]>([]);
  const [store, setStore] = useState<MyStore | null>(null);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [form, setForm] = useState<{ id: string | null } | null>(null);
  const [viewer, setViewer] = useState<{ p: Product; i: number } | null>(null);
  const [expanded, setExpanded] = useState<string | null>(null);
  const [confirm, setConfirm] = useState<{ title: string; text: string; action: string; danger?: boolean; run: () => Promise<void> } | null>(null);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [showFilters, setShowFilters] = useState(false);
  // False until the filters have been read from the URL; nothing loads or writes the URL before that.
  const [ready, setReady] = useState(false);
  const req = useRef(0);

  const toast = useCallback((text: string, tone: Toast["tone"] = "ok") => {
    const t = { id: Date.now() + Math.random(), text, tone };
    setToasts((l) => [...l, t]);
    setTimeout(() => setToasts((l) => l.filter((x) => x.id !== t.id)), 4200);
  }, []);

  // First load: read filters from the URL (also handles ?q= from the top-bar search and ?edit= deep links).
  useEffect(() => {
    const init = readQ();
    setQState(init); setSearch(init.q);
    if (init.collection || init.availability || init.min || init.max || init.brand || init.tag || init.featured) setShowFilters(true);
    const u = new URLSearchParams(window.location.search);
    const open = u.get("edit") ?? u.get("open");
    if (open) setForm({ id: open });
    if (u.get("new") != null) setForm({ id: null });
    setReady(true);
  }, []);

  const setQ = useCallback((patch: Partial<Q>, keepPage = false) => {
    setQState((cur) => ({ ...cur, ...patch, page: keepPage ? (patch.page ?? cur.page) : 1 }));
    setSelected(new Set());
  }, []);

  // Debounced search box.
  const debounced = useDebounce(search);
  useEffect(() => {
    if (ready && debounced !== q.q) setQ({ q: debounced });
  }, [debounced, q.q, setQ, ready]);

  const load = useCallback(async (query: Q) => {
    const n = ++req.current;
    setLoading(true); setError("");
    try {
      const page = await call<ProductPage>(`/store/products/page?${apiParams(query)}`, { storeId: id });
      if (n !== req.current) return;
      // Page past the end (e.g. after deleting the last item on it): step back.
      if (page.items.length === 0 && query.page > 1 && page.total > 0) { setQ({ page: Math.ceil(page.total / query.size) }, true); return; }
      setData(page);
    } catch (e) {
      if (n === req.current) setError((e as Error).message);
    } finally {
      if (n === req.current) setLoading(false);
    }
  }, [id, setQ]);

  useEffect(() => { if (ready) { writeQ(q); load(q); } }, [q, load, ready]);
  const reload = useCallback(() => load(q), [load, q]);

  useEffect(() => {
    call<Collection[]>("/store/collections", { storeId: id }).then(setCollections).catch(() => {});
    call<MyStore[]>("/stores/mine").then((s) => setStore(s.find((x) => x.id === id) ?? null)).catch(() => {});
  }, [id]);

  const catName = useMemo(() => Object.fromEntries(collections.map((c) => [c.id, c.title])), [collections]);
  const items = data?.items ?? [];
  const total = data?.total ?? 0;
  const pages = Math.max(1, Math.ceil(total / q.size));
  const storeUrl = store ? storefrontUrl(store.slug) : "";

  const chips = [
    q.q && { k: "q", label: `“${q.q}”`, clear: () => { setSearch(""); setQ({ q: "" }); } },
    q.collection && { k: "collection", label: `Category: ${catName[q.collection] ?? "…"}`, clear: () => setQ({ collection: "" }) },
    q.availability && { k: "availability", label: AVAIL[q.availability], clear: () => setQ({ availability: "" }) },
    (q.min || q.max) && { k: "price", label: `Price: ${q.min ? formatPrice(q.min) : "any"} – ${q.max ? formatPrice(q.max) : "any"}`, clear: () => setQ({ min: "", max: "" }) },
    q.brand && { k: "brand", label: `Brand: ${q.brand}`, clear: () => setQ({ brand: "" }) },
    q.tag && { k: "tag", label: `Tag: ${q.tag}`, clear: () => setQ({ tag: "" }) },
    q.featured && { k: "featured", label: "Featured only", clear: () => setQ({ featured: "" }) },
  ].filter(Boolean) as { k: string; label: string; clear: () => void }[];
  const clearAll = () => { setSearch(""); setQ({ ...DEFAULTS, status: q.status, sort: q.sort, size: q.size }); };

  /* ---- actions */
  async function bulk(action: string, ids = Array.from(selected)) {
    const r = await call<{ updated: number; skipped: number }>("/store/products/bulk", { storeId: id, body: { ids, action } });
    const verb = { publish: "published", draft: "moved to drafts", archive: "archived", feature: "featured", unfeature: "unfeatured", delete: "deleted" }[action];
    toast(`${r.updated} product${r.updated === 1 ? "" : "s"} ${verb}${r.skipped ? `. ${r.skipped} skipped: they have open orders` : ""}`, r.skipped ? "err" : "ok");
    setSelected(new Set());
    reload();
  }
  async function setStatus(p: Product, status: ProductStatus) {
    try {
      await call(`/store/products/${p.id}`, { method: "PATCH", storeId: id, body: { status } });
      toast(status === "published" ? `${p.title} is live in your shop` : status === "draft" ? `${p.title} moved to drafts` : `${p.title} archived`);
      reload();
    } catch (e) { toast((e as Error).message, "err"); }
  }
  async function removeForever(p: Product) {
    await call(`/store/products/${p.id}?permanent=true`, { method: "DELETE", storeId: id });
    toast(`${p.title} deleted`);
    reload();
  }
  async function stock(v: Variant, value: string) {
    const n = Number(value);
    if (!Number.isInteger(n) || n < 0 || n === v.on_hand) return;
    try { await call(`/store/variants/${v.id}/stock`, { method: "PUT", storeId: id, body: { on_hand: n } }); toast(`Stock for ${v.sku} set to ${n}`); reload(); }
    catch (e) { toast((e as Error).message, "err"); reload(); }
  }
  function ask(c: NonNullable<typeof confirm>) { setConfirm(c); }

  const allOnPage = items.length > 0 && items.every((p) => selected.has(p.id));
  const toggleAll = () => setSelected(allOnPage ? new Set() : new Set(items.map((p) => p.id)));
  const toggle = (pid: string) => setSelected((s) => { const n = new Set(s); if (n.has(pid)) n.delete(pid); else n.add(pid); return n; });

  const tabs: { v: Q["status"]; label: string }[] = [
    { v: "all", label: "All" }, { v: "published", label: "Published" }, { v: "draft", label: "Drafts" }, { v: "archived", label: "Archived" },
  ];
  const first = data == null;
  const filtered = chips.length > 0;

  return (
    <>
      <PageHeader title="Products" sub={data ? `${data.counts.all} product${data.counts.all === 1 ? "" : "s"} in your shop${data.counts.archived ? `, ${data.counts.archived} archived` : ""}` : "Your catalogue, stock and photos"}>
        <Button variant="accent" onClick={() => setForm({ id: null })}><Ico d={icons.plus} s={16} />Add product</Button>
      </PageHeader>

      {/* status tabs */}
      <div className="no-scrollbar mb-5 flex items-center gap-1 overflow-x-auto overflow-y-hidden shadow-[inset_0_-1px_0_var(--color-ink-200)]" role="tablist" aria-label="Product status">
        {tabs.map((t) => (
          <button key={t.v} role="tab" aria-selected={q.status === t.v} onClick={() => setQ({ status: t.v })}
            className={`inline-flex shrink-0 items-center gap-2 border-b-2 px-3.5 py-2.5 text-sm font-semibold transition focus:outline-none focus-visible:bg-ink-50 ${q.status === t.v ? "border-ink-900 text-ink-900" : "border-transparent text-ink-500 hover:text-ink-900"}`}>
            {t.label}
            <span className={`tnum rounded-full px-2 py-0.5 text-xs ${q.status === t.v ? "bg-ink-900 text-white" : "bg-ink-100 text-ink-600"}`}>{data ? data.counts[t.v] ?? 0 : "·"}</span>
          </button>
        ))}
      </div>

      {/* toolbar */}
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <div className="relative min-w-[220px] flex-1">
          <Ico d={icons.search} s={17} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-ink-400" />
          <input type="search" value={search} onChange={(e) => setSearch(e.target.value)} aria-label="Search products" placeholder="Search name, SKU, brand or description"
            className="h-10 w-full rounded-xl border border-ink-200 bg-white pl-10 pr-9 text-sm shadow-[0_1px_2px_rgba(20,24,58,0.05)] transition placeholder:text-ink-400 hover:border-ink-300 focus:border-ink-900 focus:outline-none focus:ring-4 focus:ring-marigold-500/25 [&::-webkit-search-cancel-button]:cursor-pointer" />
          {loading && data && <Spinner className="absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-400" />}
        </div>
        <button type="button" onClick={() => setShowFilters((s) => !s)} aria-expanded={showFilters}
          className={`inline-flex h-10 items-center gap-2 rounded-xl border px-3.5 text-sm font-semibold shadow-[0_1px_2px_rgba(20,24,58,0.05)] transition focus:outline-none focus-visible:ring-4 focus-visible:ring-marigold-500/25 ${showFilters || filtered ? "border-ink-900 bg-ink-900 text-white" : "border-ink-200 bg-white text-ink-800 hover:border-ink-300"}`}>
          <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden><path d="M4 6h16M7 12h10M10 18h4" /></svg>
          Filters{chips.filter((c) => c.k !== "q").length > 0 && <span className="tnum rounded-full bg-marigold-500 px-1.5 text-xs text-ink-950">{chips.filter((c) => c.k !== "q").length}</span>}
        </button>
        <Dropdown label="Sort products" hideLabel prefix="Sort:" align="right" highlight={false} className="w-[220px]"
          value={q.sort} onChange={(v) => setQ({ sort: v })} options={SORTS.map(([value, label]) => ({ value, label }))} />
      </div>

      {showFilters && (
        <Panel className="dash-in relative z-20 mb-3 p-4">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Select label="Category" value={q.collection} onChange={(v) => setQ({ collection: v })} options={[["", "All categories"], ...collections.map((c) => [c.id, c.title] as [string, string])]} />
            <Select label="Availability" value={q.availability} onChange={(v) => setQ({ availability: v as Q["availability"] })} options={[["", "Any stock level"], ...Object.entries(AVAIL)]} />
            <div>
              <p className="mb-1.5 text-xs font-semibold text-ink-600">Price (Rs.)</p>
              <PriceRange min={q.min} max={q.max} onApply={(min, max) => setQ({ min, max })} />
            </div>
            <Select label="Brand" value={q.brand} onChange={(v) => setQ({ brand: v })} options={[["", data?.brands.length ? "All brands" : "No brands yet"], ...(data?.brands ?? []).map((b) => [b, b] as [string, string])]} />
            <Select label="Tag" value={q.tag} onChange={(v) => setQ({ tag: v })} options={[["", data?.tags.length ? "All tags" : "No tags yet"], ...(data?.tags ?? []).map((t) => [t, t] as [string, string])]} />
            <Select label="Featured" value={q.featured} onChange={(v) => setQ({ featured: v as Q["featured"] })} options={[["", "All products"], ["true", "Featured only"]]} />
          </div>
        </Panel>
      )}

      {filtered && (
        <div className="mb-3 flex flex-wrap items-center gap-2" aria-label="Active filters">
          {chips.map((c) => (
            <span key={c.k} className="inline-flex items-center gap-1 rounded-full bg-marigold-100 py-1 pl-3 pr-1 text-xs font-semibold text-ink-900">
              {c.label}
              <button type="button" onClick={c.clear} aria-label={`Remove filter ${c.label}`} className="grid h-5 w-5 place-items-center rounded-full hover:bg-marigold-500/30">×</button>
            </span>
          ))}
          <button type="button" onClick={clearAll} className="px-2 text-xs font-bold text-ink-600 underline underline-offset-2 hover:text-ink-900">Clear all</button>
          {data && <span className="ml-auto text-xs text-ink-500 tnum">{total} match{total === 1 ? "" : "es"}</span>}
        </div>
      )}

      <ErrorText>{error}</ErrorText>

      {/* bulk bar */}
      {selected.size > 0 && (
        <div className="dash-in sticky top-2 z-20 mb-3 flex flex-wrap items-center gap-2 rounded-2xl bg-ink-900 px-4 py-2.5 text-white shadow-lg">
          <span className="mr-2 text-sm font-semibold tnum">{selected.size} selected</span>
          <BulkBtn onClick={() => bulk("publish")}>Publish</BulkBtn>
          <BulkBtn onClick={() => bulk("draft")}>Move to drafts</BulkBtn>
          <BulkBtn onClick={() => bulk("feature")}>Feature</BulkBtn>
          <BulkBtn onClick={() => bulk("unfeature")}>Unfeature</BulkBtn>
          {q.status === "archived"
            ? <BulkBtn danger onClick={() => ask({ title: `Delete ${selected.size} product${selected.size === 1 ? "" : "s"} forever?`, text: "Their photos, variants and stock are removed. Past orders keep their own copy of the details. This can't be undone.", action: "Delete forever", danger: true, run: () => bulk("delete") })}>Delete forever</BulkBtn>
            : <BulkBtn onClick={() => ask({ title: `Archive ${selected.size} product${selected.size === 1 ? "" : "s"}?`, text: "They disappear from your shop but stay in the Archived tab, where you can restore or delete them.", action: "Archive", run: () => bulk("archive") })}>Archive</BulkBtn>}
          <button type="button" onClick={() => setSelected(new Set())} className="ml-auto text-sm font-semibold text-white/70 hover:text-white">Clear</button>
        </div>
      )}

      {/* list */}
      <Panel className="overflow-hidden">
        {first ? (error ? null : <ListSkeleton />) : items.length === 0 ? (
          filtered ? (
            <Empty icon="search" title="No products match these filters" text={q.q ? `Nothing found for “${q.q}”. Check the spelling, try a SKU, or remove a filter.` : "Try removing a filter or widening the price range."}>
              <Button variant="ghost" onClick={clearAll}>Clear all filters</Button>
            </Empty>
          ) : q.status !== "all" ? (
            <Empty icon="box" title={`No ${q.status === "draft" ? "drafts" : `${q.status} products`}`} text={q.status === "archived" ? "Archived products show here. They're hidden from your shop but kept for your records." : q.status === "draft" ? "Drafts are products you're still working on. They stay hidden until you publish them." : "Publish a product to make it visible in your shop."}>
              <Button variant="ghost" onClick={() => setQ({ status: "all" })}>See all products</Button>
            </Empty>
          ) : (
            <Empty icon="box" title="Your catalogue is empty" text="Add your first product with photos, a price and stock. Sizes and colours can be variants of one product.">
              <Button variant="accent" onClick={() => setForm({ id: null })}><Ico d={icons.plus} s={16} />Add your first product</Button>
            </Empty>
          )
        ) : (
          <div className={`transition-opacity ${loading ? "opacity-60" : ""}`}>
            {/* desktop table */}
            <table className="hidden w-full text-left text-sm xl:table">
              <thead className="border-b border-ink-100 bg-ink-50/70 text-[11px] uppercase tracking-wider text-ink-500">
                <tr>
                  <th className="w-12 py-3 pl-5"><Check checked={allOnPage} onChange={toggleAll} label="Select all on this page" /></th>
                  <th className="py-3 font-semibold">Product</th>
                  <th className="font-semibold">SKU</th>
                  <th className="font-semibold">Price</th>
                  <th className="font-semibold">Stock</th>
                  <th className="font-semibold">Status</th>
                  <th className="font-semibold">Added</th>
                  <th className="w-px pr-5" />
                </tr>
              </thead>
              <tbody className="divide-y divide-ink-100">
                {items.map((p) => (
                  <Row key={p.id} p={p} cats={p.collection_ids.map((c) => catName[c]).filter(Boolean)} selected={selected.has(p.id)} onSelect={() => toggle(p.id)}
                    expanded={expanded === p.id} onExpand={() => setExpanded(expanded === p.id ? null : p.id)}
                    onView={(i) => p.images.length && setViewer({ p, i })} onEdit={() => setForm({ id: p.id })} storeUrl={storeUrl}
                    onStatus={(s) => setStatus(p, s)} onStock={stock}
                    onDelete={() => p.status === "archived"
                      ? ask({ title: `Delete “${p.title}” forever?`, text: "Its photos, variants and stock are removed. Past orders keep their own copy. This can't be undone.", action: "Delete forever", danger: true, run: () => removeForever(p) })
                      : ask({ title: `Archive “${p.title}”?`, text: "It disappears from your shop but stays in the Archived tab, where you can restore or delete it.", action: "Archive", run: () => setStatus(p, "archived") })} />
                ))}
              </tbody>
            </table>

            {/* mobile / tablet cards */}
            <ul className="divide-y divide-ink-100 xl:hidden">
              <li className="flex items-center gap-3 bg-ink-50/70 px-4 py-2.5 text-xs font-semibold text-ink-500"><Check checked={allOnPage} onChange={toggleAll} label="Select all on this page" />Select all on this page</li>
              {items.map((p) => (
                <MobileRow key={p.id} p={p} cats={p.collection_ids.map((c) => catName[c]).filter(Boolean)} selected={selected.has(p.id)} onSelect={() => toggle(p.id)}
                  onView={() => p.images.length && setViewer({ p, i: 0 })} onEdit={() => setForm({ id: p.id })}
                  actions={<Actions p={p} onEdit={() => setForm({ id: p.id })} onStatus={(s) => setStatus(p, s)} storeUrl={storeUrl}
                    onDelete={() => p.status === "archived"
                      ? ask({ title: `Delete “${p.title}” forever?`, text: "Its photos, variants and stock are removed. Past orders keep their own copy. This can't be undone.", action: "Delete forever", danger: true, run: () => removeForever(p) })
                      : ask({ title: `Archive “${p.title}”?`, text: "It disappears from your shop but stays in the Archived tab, where you can restore or delete it.", action: "Archive", run: () => setStatus(p, "archived") })} />} />
              ))}
            </ul>
          </div>
        )}

        {/* pagination */}
        {data && total > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-ink-100 px-5 py-3 text-sm">
            <p className="text-ink-500 tnum">Showing <b className="text-ink-900">{(q.page - 1) * q.size + 1}–{Math.min(q.page * q.size, total)}</b> of <b className="text-ink-900">{total}</b></p>
            <div className="flex items-center gap-3">
              <div className="hidden items-center gap-2 text-ink-500 sm:flex">Per page
                <Dropdown label="Products per page" hideLabel size="sm" highlight={false} className="w-[76px]"
                  value={q.size} onChange={(v) => setQ({ size: v })} options={[10, 20, 50, 100].map((n) => ({ value: n, label: String(n) }))} />
              </div>
              <Pager page={q.page} pages={pages} go={(page) => { setQ({ page }, true); window.scrollTo({ top: 0, behavior: "smooth" }); }} />
            </div>
          </div>
        )}
      </Panel>

      {form && (
        <ProductForm storeId={id} productId={form.id} storeUrl={storeUrl} brands={data?.brands ?? []} tags={data?.tags ?? []}
          onClose={() => { setForm(null); clearFormParams(); }}
          onSaved={(p, created) => {
            setForm(null); clearFormParams();
            toast(created ? `${p.title} added${p.status === "published" ? " and live in your shop" : " as a draft"}` : `${p.title} saved`);
            call<Collection[]>("/store/collections", { storeId: id }).then(setCollections).catch(() => {});
            reload();
          }} />
      )}
      {viewer && <Lightbox images={viewer.p.images} start={viewer.i} title={viewer.p.title} onClose={() => setViewer(null)} />}
      {confirm && <Confirm {...confirm} onClose={() => setConfirm(null)} onError={(m) => toast(m, "err")} />}

      <div className="pointer-events-none fixed bottom-4 left-1/2 z-[130] flex w-[min(92vw,420px)] -translate-x-1/2 flex-col gap-2" aria-live="polite">
        {toasts.map((t) => (
          <div key={t.id} className={`dialog-pop pointer-events-auto flex items-start gap-3 rounded-2xl px-4 py-3 text-sm font-medium shadow-xl ${t.tone === "ok" ? "bg-ink-900 text-white" : "bg-magenta-600 text-white"}`}>
            <span className={`mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full ${t.tone === "ok" ? "bg-leaf-600" : "bg-white/20"}`}>{t.tone === "ok" ? "✓" : "!"}</span>
            {t.text}
          </div>
        ))}
      </div>
    </>
  );
}

/* ------------------------------------------------------------------ rows */

function Thumb({ p, onClick, size = "h-14 w-14" }: { p: Product; onClick?: () => void; size?: string }) {
  const img = p.images[0];
  return (
    <button type="button" onClick={onClick} disabled={!img} aria-label={img ? `View photos of ${p.title}` : undefined}
      className={`group/t relative ${size} shrink-0 overflow-hidden rounded-xl bg-ink-100 ring-1 ring-ink-200/80 disabled:cursor-default`}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {img ? <img src={mediaUrl(img)} alt="" loading="lazy" className="h-full w-full object-cover transition group-hover/t:scale-105" /> : <Placeholder text={p.title} className="!text-base" />}
      {p.images.length > 1 && <span className="absolute bottom-1 right-1 rounded-md bg-ink-950/75 px-1 text-[10px] font-bold text-white tnum">{p.images.length}</span>}
    </button>
  );
}

function PriceCell({ p }: { p: Product }) {
  const { min, max, sale } = priceOf(p);
  return (
    <div className="tnum">
      <p className="font-semibold">{min === max ? formatPrice(min) : `${formatPrice(min)} – ${formatPrice(max).replace("Rs. ", "")}`}</p>
      {sale && <p className="text-xs"><s className="text-ink-400">{formatPrice(sale.compare_at_price!)}</s> <span className="font-semibold text-magenta-600">Sale</span></p>}
    </div>
  );
}

function StockCell({ p }: { p: Product }) {
  const s = stockOf(p);
  if (s.untracked && s.total === 0) return <span className="text-ink-500">Not tracked</span>;
  return (
    <div>
      <p className={`font-semibold tnum ${s.out ? "text-magenta-600" : ""}`}>{s.out ? "Out of stock" : `${s.total} in stock`}</p>
      {!s.out && s.low > 0 && <p className="text-xs font-medium text-marigold-600">{p.variants.length > 1 ? `${s.low} variant${s.low === 1 ? "" : "s"} low` : "Running low"}</p>}
    </div>
  );
}

const STATUS: Record<ProductStatus, { label: string; cls: string }> = {
  published: { label: "Published", cls: "bg-leaf-100 text-leaf-600" },
  draft: { label: "Draft", cls: "bg-marigold-100 text-marigold-600" },
  archived: { label: "Archived", cls: "bg-ink-100 text-ink-500" },
};
const StatusBadge = ({ s }: { s: ProductStatus }) => (
  <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold ${STATUS[s].cls}`}><span className="h-1.5 w-1.5 rounded-full bg-current" />{STATUS[s].label}</span>
);
const Star = () => <span title="Featured" className="text-marigold-500"><svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="currentColor" aria-label="Featured"><path d="M12 3l2.6 5.6 6.1.7-4.5 4.2 1.2 6L12 16.6 6.6 19.5l1.2-6L3.3 9.3l6.1-.7z" /></svg></span>;

function Row({ p, cats, selected, onSelect, expanded, onExpand, onView, onEdit, onStatus, onDelete, onStock, storeUrl }: {
  p: Product; cats: string[]; selected: boolean; onSelect: () => void; expanded: boolean; onExpand: () => void; onView: (i: number) => void;
  onEdit: () => void; onStatus: (s: ProductStatus) => void; onDelete: () => void; onStock: (v: Variant, value: string) => void; storeUrl: string;
}) {
  const multi = p.variants.length > 1;
  return (
    <>
      <tr className={`align-middle transition-colors ${selected ? "bg-marigold-100/40" : "hover:bg-ink-50/60"}`}>
        <td className="py-3 pl-5"><Check checked={selected} onChange={onSelect} label={`Select ${p.title}`} /></td>
        <td className="py-3 pr-4">
          <div className="flex items-center gap-3.5">
            <Thumb p={p} onClick={() => onView(0)} />
            <div className="min-w-0">
              <button type="button" onClick={onEdit} className="flex max-w-[280px] items-center gap-1.5 text-left font-semibold text-ink-900 hover:underline">
                <span className="truncate">{p.title}</span>{p.featured && <Star />}
              </button>
              <p className="mt-0.5 truncate text-xs text-ink-500">{[cats.join(", ") || "No category", p.brand].filter(Boolean).join(" · ")}</p>
              {multi && (
                <button type="button" onClick={onExpand} aria-expanded={expanded} className="mt-1 inline-flex items-center gap-1 rounded-full bg-ink-100 px-2 py-0.5 text-[11px] font-bold text-ink-700 hover:bg-ink-200">
                  {p.variants.length} variants
                  <svg viewBox="0 0 24 24" className={`h-3 w-3 transition ${expanded ? "rotate-180" : ""}`} fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" aria-hidden><path d="M6 9l6 6 6-6" /></svg>
                </button>
              )}
            </div>
          </div>
        </td>
        <td className="whitespace-nowrap pr-4 font-mono text-xs text-ink-600">{multi ? <span className="font-sans">{p.variants.length} SKUs</span> : p.variants[0]?.sku}</td>
        <td className="whitespace-nowrap pr-4"><PriceCell p={p} /></td>
        <td className="whitespace-nowrap pr-4"><StockCell p={p} /></td>
        <td className="pr-4"><StatusBadge s={p.status} /></td>
        <td className="whitespace-nowrap pr-4 text-xs text-ink-500">{fmtDate(p.created_at)}</td>
        <td className="pr-5"><Actions p={p} onEdit={onEdit} onStatus={onStatus} onDelete={onDelete} storeUrl={storeUrl} /></td>
      </tr>
      {expanded && multi && (
        <tr className="bg-ink-50/60">
          <td />
          <td colSpan={7} className="py-3 pr-5">
            <div className="overflow-hidden rounded-xl bg-white ring-1 ring-ink-200/70">
              <table className="w-full text-sm">
                <thead className="text-[11px] uppercase tracking-wider text-ink-400"><tr><th className="px-4 py-2 text-left font-semibold">Variant</th><th className="text-left font-semibold">SKU</th><th className="text-left font-semibold">Price</th><th className="text-left font-semibold">Stock on hand</th><th className="pr-4 text-right font-semibold">Available</th></tr></thead>
                <tbody className="divide-y divide-ink-100">
                  {p.variants.map((v) => (
                    <tr key={v.id}>
                      <td className="px-4 py-2 font-medium">{v.title}</td>
                      <td className="font-mono text-xs text-ink-600">{v.sku}</td>
                      <td className="tnum">{formatPrice(v.price)}{v.compare_at_price && <s className="ml-1.5 text-xs text-ink-400">{formatPrice(v.compare_at_price)}</s>}</td>
                      <td>{v.track_inventory
                        ? <input aria-label={`Stock for ${v.sku}`} type="number" min={v.reserved} defaultValue={v.on_hand} key={`${v.id}-${v.on_hand}`}
                            onBlur={(e) => onStock(v, e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") (e.target as HTMLInputElement).blur(); }}
                            className={`tnum w-20 rounded-lg border px-2 py-1 focus:outline-none focus:ring-2 focus:ring-marigold-500/40 ${available(v) <= LOW ? "border-magenta-600/40 bg-magenta-100/40" : "border-ink-200"}`} />
                        : <span className="text-ink-400">Not tracked</span>}</td>
                      <td className="pr-4 text-right tnum text-ink-600">{v.track_inventory ? Math.max(0, available(v)) : "∞"}{v.reserved > 0 && <span className="ml-1 text-xs text-marigold-600">({v.reserved} reserved)</span>}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </td>
        </tr>
      )}
    </>
  );
}

function MobileRow({ p, cats, selected, onSelect, onView, onEdit, actions }: { p: Product; cats: string[]; selected: boolean; onSelect: () => void; onView: () => void; onEdit: () => void; actions: React.ReactNode }) {
  return (
    <li className={`flex items-start gap-3 px-4 py-3.5 ${selected ? "bg-marigold-100/40" : ""}`}>
      <div className="pt-1"><Check checked={selected} onChange={onSelect} label={`Select ${p.title}`} /></div>
      <Thumb p={p} onClick={onView} size="h-16 w-16" />
      <button type="button" onClick={onEdit} className="min-w-0 flex-1 text-left">
        <p className="flex items-start gap-1.5 font-semibold leading-snug"><span className="line-clamp-2">{p.title}</span>{p.featured && <Star />}</p>
        <p className="truncate text-xs text-ink-500">{cats.join(", ") || "No category"}{p.variants.length > 1 ? ` · ${p.variants.length} variants` : ` · ${p.variants[0]?.sku}`}</p>
        <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm"><PriceCell p={p} /><StatusBadge s={p.status} /></div>
        <div className="mt-1 text-xs"><StockCell p={p} /></div>
      </button>
      <div className="shrink-0">{actions}</div>
    </li>
  );
}

function Actions({ p, onEdit, onStatus, onDelete, storeUrl }: { p: Product; onEdit: () => void; onStatus: (s: ProductStatus) => void; onDelete: () => void; storeUrl: string }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent | KeyboardEvent) => { if (e instanceof KeyboardEvent ? e.key === "Escape" : !ref.current?.contains(e.target as Node)) setOpen(false); };
    document.addEventListener("mousedown", close); document.addEventListener("keydown", close);
    return () => { document.removeEventListener("mousedown", close); document.removeEventListener("keydown", close); };
  }, [open]);
  const item = "flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-sm font-medium text-ink-700 hover:bg-ink-50 hover:text-ink-900";
  return (
    <div ref={ref} className="relative flex items-center justify-end gap-1">
      {p.status === "published" && storeUrl && (
        <a href={`${storeUrl}/products/${p.slug}`} target="_blank" rel="noreferrer" title="View in shop" className="grid h-9 w-9 place-items-center rounded-lg text-ink-500 transition hover:bg-ink-100 hover:text-ink-900">
          <Ico d={icons.eye} s={17} /><span className="sr-only">View {p.title} in shop</span>
        </a>
      )}
      <button type="button" onClick={onEdit} title="Edit" className="grid h-9 w-9 place-items-center rounded-lg text-ink-500 transition hover:bg-ink-100 hover:text-ink-900">
        <Ico d={icons.draft} s={17} /><span className="sr-only">Edit {p.title}</span>
      </button>
      <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} aria-haspopup="menu" title="More" className="grid h-9 w-9 place-items-center rounded-lg text-ink-500 transition hover:bg-ink-100 hover:text-ink-900">
        <svg viewBox="0 0 24 24" className="h-4 w-4" fill="currentColor" aria-hidden><circle cx="5" cy="12" r="1.8" /><circle cx="12" cy="12" r="1.8" /><circle cx="19" cy="12" r="1.8" /></svg><span className="sr-only">More actions for {p.title}</span>
      </button>
      {open && (
        <div role="menu" className="dialog-pop absolute right-0 top-10 z-30 w-52 rounded-xl bg-white p-1.5 shadow-xl ring-1 ring-ink-200">
          {p.status !== "published" && <button role="menuitem" className={item} onClick={() => { setOpen(false); onStatus("published"); }}>{p.status === "archived" ? "Restore and publish" : "Publish"}</button>}
          {p.status !== "draft" && <button role="menuitem" className={item} onClick={() => { setOpen(false); onStatus("draft"); }}>{p.status === "archived" ? "Restore as draft" : "Move to drafts"}</button>}
          <div className="my-1 h-px bg-ink-100" />
          <button role="menuitem" className={`${item} !text-magenta-600 hover:!bg-magenta-100`} onClick={() => { setOpen(false); onDelete(); }}>{p.status === "archived" ? "Delete forever" : "Archive"}</button>
        </div>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ small controls */

function Check({ checked, onChange, label }: { checked: boolean; onChange: () => void; label: string }) {
  return <input type="checkbox" checked={checked} onChange={onChange} aria-label={label} className="h-4 w-4 cursor-pointer rounded accent-ink-900" />;
}

function Select({ label, value, onChange, options }: { label: string; value: string; onChange: (v: string) => void; options: [string, string][] }) {
  return <Dropdown label={label} value={value} onChange={onChange} options={options.map(([v, l]) => ({ value: v, label: l }))} />;
}

function PriceRange({ min, max, onApply }: { min: string; max: string; onApply: (min: string, max: string) => void }) {
  const [a, setA] = useState(min);
  const [b, setB] = useState(max);
  useEffect(() => { setA(min); setB(max); }, [min, max]);
  const apply = () => { if (a !== min || b !== max) onApply(a, b); };
  const cls = "tnum h-10 w-full min-w-0 rounded-xl border bg-white px-3.5 text-sm font-semibold shadow-[0_1px_2px_rgba(20,24,58,0.05)] transition placeholder:font-medium placeholder:text-ink-400 hover:border-ink-300 focus:border-ink-900 focus:outline-none focus:ring-4 focus:ring-marigold-500/25";
  return (
    <div className="flex items-center gap-2">
      <input aria-label="Minimum price" inputMode="numeric" placeholder="Min" value={a} onChange={(e) => setA(e.target.value.replace(/\D/g, ""))} onBlur={apply} onKeyDown={(e) => e.key === "Enter" && apply()} className={`${cls} ${min ? "border-ink-900/70" : "border-ink-200"}`} />
      <span className="text-ink-300">–</span>
      <input aria-label="Maximum price" inputMode="numeric" placeholder="Max" value={b} onChange={(e) => setB(e.target.value.replace(/\D/g, ""))} onBlur={apply} onKeyDown={(e) => e.key === "Enter" && apply()} className={`${cls} ${max ? "border-ink-900/70" : "border-ink-200"}`} />
    </div>
  );
}

function BulkBtn({ children, onClick, danger }: { children: React.ReactNode; onClick: () => void | Promise<void>; danger?: boolean }) {
  const [busy, setBusy] = useState(false);
  return (
    <button type="button" disabled={busy} onClick={async () => { setBusy(true); try { await onClick(); } finally { setBusy(false); } }}
      className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-semibold transition disabled:opacity-50 ${danger ? "bg-magenta-600 hover:bg-magenta-600/90" : "bg-white/10 hover:bg-white/20"}`}>
      {busy && <Spinner className="h-3.5 w-3.5" />}{children}
    </button>
  );
}

function Pager({ page, pages, go }: { page: number; pages: number; go: (p: number) => void }) {
  const nums = Array.from(new Set([1, page - 1, page, page + 1, pages])).filter((n) => n >= 1 && n <= pages).sort((x, y) => x - y);
  const btn = "grid h-8 min-w-8 place-items-center rounded-lg px-2 text-sm font-semibold tnum transition";
  return (
    <nav className="flex items-center gap-1" aria-label="Pages">
      <button type="button" className={`${btn} text-ink-600 hover:bg-ink-100 disabled:opacity-30`} disabled={page <= 1} onClick={() => go(page - 1)} aria-label="Previous page">‹</button>
      {nums.map((n, i) => (
        <span key={n} className="flex items-center gap-1">
          {i > 0 && n - nums[i - 1] > 1 && <span className="px-1 text-ink-400">…</span>}
          <button type="button" onClick={() => go(n)} aria-current={n === page ? "page" : undefined} className={`${btn} ${n === page ? "bg-ink-900 text-white" : "text-ink-600 hover:bg-ink-100"}`}>{n}</button>
        </span>
      ))}
      <button type="button" className={`${btn} text-ink-600 hover:bg-ink-100 disabled:opacity-30`} disabled={page >= pages} onClick={() => go(page + 1)} aria-label="Next page">›</button>
    </nav>
  );
}

function Confirm({ title, text, action, danger, run, onClose, onError }: { title: string; text: string; action: string; danger?: boolean; run: () => Promise<void>; onClose: () => void; onError: (m: string) => void }) {
  const [busy, setBusy] = useState(false);
  useEffect(() => { const k = (e: KeyboardEvent) => { if (e.key === "Escape" && !busy) onClose(); }; window.addEventListener("keydown", k); return () => window.removeEventListener("keydown", k); }, [busy, onClose]);
  return (
    <div className="fixed inset-0 z-[110] flex items-end justify-center sm:items-center sm:p-4" role="alertdialog" aria-modal="true" aria-labelledby="confirm-title">
      <div className="dialog-fade absolute inset-0 bg-ink-950/50" onClick={() => !busy && onClose()} />
      <div className="dialog-pop dash-sheet relative max-h-[92svh] w-full max-w-sm overflow-y-auto rounded-t-3xl bg-white p-6 sm:rounded-2xl shadow-2xl">
        <h3 id="confirm-title" className="font-display text-lg font-bold">{title}</h3>
        <p className="mt-1.5 text-sm text-ink-500">{text}</p>
        <div className="mt-5 flex justify-end gap-2">
          <Button variant="ghost" autoFocus onClick={onClose} disabled={busy}>Cancel</Button>
          <Button variant={danger ? "danger" : "primary"} busy={busy} onClick={async () => { setBusy(true); try { await run(); onClose(); } catch (e) { onError((e as Error).message); setBusy(false); } }}>{action}</Button>
        </div>
      </div>
    </div>
  );
}

function ListSkeleton() {
  return (
    <div role="status" aria-label="Loading products" className="divide-y divide-ink-100">
      {Array.from({ length: 6 }, (_, i) => (
        <div key={i} className="flex items-center gap-4 px-5 py-3.5">
          <Skel className="h-4 w-4 !rounded" /><Skel className="h-14 w-14 !rounded-xl" />
          <div className="flex-1"><Skel className="h-3.5 w-48" /><Skel className="mt-2 h-3 w-28" /></div>
          <Skel className="hidden h-3.5 w-20 sm:block" /><Skel className="hidden h-3.5 w-16 md:block" /><Skel className="h-6 w-20 !rounded-full" />
        </div>
      ))}
    </div>
  );
}
