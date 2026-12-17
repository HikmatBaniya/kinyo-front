"use client";
import { useEffect, useRef, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Facets, FilterSettings } from "@/lib/api";
import { Controls } from "@/lib/design";
import { visibleFilters } from "@/lib/filters";

const SORT_LABEL: Record<string, string> = { featured: "Featured", newest: "Newest", price_asc: "Price: low to high", price_desc: "Price: high to low" };

/** Storefront filters. All state lives in the URL, so filtered pages survive refresh and can be shared. */
export default function FilterBar({ settings, facets, currency, shape }: { settings: FilterSettings; facets: Facets; currency: string; shape: Controls }) {
  const router = useRouter();
  const path = usePathname();
  const params = useSearchParams();
  const show = visibleFilters(settings, facets);
  const [sheet, setSheet] = useState(false);

  const cur = {
    category: params.get("category") ?? "",
    min: params.get("min") ?? "",
    max: params.get("max") ?? "",
    stock: params.get("stock") === "1",
    sale: params.get("sale") === "1",
    sort: params.get("sort") ?? "featured",
  };
  const activeCount = [cur.category, cur.min || cur.max, cur.stock, cur.sale].filter(Boolean).length;

  function update(changes: Record<string, string | null>) {
    const next = new URLSearchParams(params.toString());
    for (const [k, v] of Object.entries(changes)) { if (v) next.set(k, v); else next.delete(k); }
    const qs = next.toString();
    router.push(qs ? `${path}?${qs}` : path, { scroll: false });
  }
  const clearAll = () => update({ category: null, min: null, max: null, stock: null, sale: null });

  if (!Object.values(show).some(Boolean)) return null;
  const pill = (on: boolean) => `inline-flex h-9 items-center gap-1.5 whitespace-nowrap border px-3.5 text-sm font-semibold transition ${shape === "boxed" ? "rounded-md border-2" : "rounded-full"} ${on ? "border-[var(--brand)] bg-[var(--brand)] text-[var(--on-brand)]" : "border-ink-200 bg-surface text-ink-800 hover:border-ink-400"}`;
  const cat = facets.collections.find((c) => c.slug === cur.category);

  const controls = (stacked: boolean) => (
    <>
      {show.category && (
        <Menu stacked={stacked} title="Category" label={cat ? cat.title : "Category"} active={!!cat} pill={pill}>
          {(close) => (
            <div className="space-y-0.5">
              <Option on={!cur.category} onClick={() => { update({ category: null }); close(); }}>All products<span className="text-ink-400">{facets.total_all}</span></Option>
              {facets.collections.map((c) => (
                <Option key={c.slug} on={cur.category === c.slug} onClick={() => { update({ category: c.slug }); close(); }}>{c.title}<span className="text-ink-400">{c.count}</span></Option>
              ))}
            </div>
          )}
        </Menu>
      )}
      {show.price && (
        <Menu stacked={stacked} title="Price" label={cur.min || cur.max ? priceLabel(cur.min, cur.max, currency) : "Price"} active={!!(cur.min || cur.max)} pill={pill}>
          {(close) => <PriceForm min={cur.min} max={cur.max} floor={facets.price_min!} ceil={facets.price_max!} currency={currency}
            onApply={(mn, mx) => { update({ min: mn, max: mx }); close(); }} />}
        </Menu>
      )}
      {show.stock && <button type="button" aria-pressed={cur.stock} className={pill(cur.stock)} onClick={() => update({ stock: cur.stock ? null : "1" })}>In stock</button>}
      {show.sale && <button type="button" aria-pressed={cur.sale} className={pill(cur.sale)} onClick={() => update({ sale: cur.sale ? null : "1" })}>On sale</button>}
      {activeCount > 0 && <button type="button" onClick={clearAll} className="h-9 px-2 text-sm font-semibold text-ink-500 underline-offset-4 hover:text-ink-900 hover:underline">Clear all</button>}
    </>
  );
  const sortSelect = show.sort && (
    <label className="relative inline-flex items-center gap-2 text-sm">
      <span className="hidden text-ink-500 sm:inline">Sort</span>
      <select value={cur.sort} onChange={(e) => update({ sort: e.target.value === "featured" ? null : e.target.value })}
        className="h-9 cursor-pointer appearance-none rounded-full border border-ink-200 bg-surface pl-3.5 pr-8 text-sm font-semibold hover:border-ink-400 focus:outline-none focus:ring-2 focus:ring-[var(--brand)]">
        {Object.entries(SORT_LABEL).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
      </select>
      <span className="pointer-events-none absolute right-3 text-xs text-ink-500">▾</span>
    </label>
  );
  const anyFilter = show.category || show.price || show.stock || show.sale;

  return (
    <div className="mb-5 md:mb-8">
      {/* desktop */}
      <div className="hidden flex-wrap items-center gap-2 md:flex">
        {controls(false)}
        <div className="ml-auto">{sortSelect}</div>
      </div>
      {/* mobile */}
      <div className="flex items-center gap-2 md:hidden">
        {anyFilter && (
          <button type="button" onClick={() => setSheet(true)} className={pill(activeCount > 0)}>
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden><path d="M4 6h16M7 12h10M10 18h4" /></svg>
            Filters{activeCount > 0 && ` (${activeCount})`}
          </button>
        )}
        <div className="ml-auto">{sortSelect}</div>
      </div>
      {sheet && (
        <div className="fixed inset-0 z-50 md:hidden" role="dialog" aria-modal="true" aria-label="Filters">
          <div className="dialog-fade absolute inset-0 bg-black/40" onClick={() => setSheet(false)} />
          <div className="absolute inset-x-0 bottom-0 max-h-[80vh] overflow-y-auto rounded-t-3xl bg-surface p-5 pb-[calc(2rem+env(safe-area-inset-bottom))] shadow-2xl drawer-up">
            <div className="mx-auto mb-4 h-1.5 w-10 rounded-full bg-ink-200" />
            <div className="mb-4 flex items-center justify-between">
              <p className="text-lg font-bold">Filters</p>
              <button type="button" onClick={() => setSheet(false)} className="rounded-full px-4 py-1.5 text-sm font-semibold" style={{ background: "var(--brand)", color: "var(--on-brand)" }}>Done</button>
            </div>
            <div className="flex flex-col items-stretch gap-3">{controls(true)}</div>
            <p className="mt-5 text-center text-sm text-ink-500">{facets.total} of {facets.total_all} products</p>
          </div>
        </div>
      )}
    </div>
  );
}

function priceLabel(min: string, max: string, currency: string) {
  const f = (v: string) => `${currency === "NPR" ? "Rs." : currency} ${Number(v).toLocaleString("en-IN")}`;
  return min && max ? `${f(min)} – ${f(max)}` : min ? `From ${f(min)}` : `Up to ${f(max)}`;
}

function Menu({ title, label, active, pill, stacked, children }: { title: string; label: string; active: boolean; pill: (on: boolean) => string; stacked: boolean; children: (close: () => void) => React.ReactNode }) {
  const [open, setOpen] = useState(stacked);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open || stacked) return;
    const off = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("mousedown", off); document.addEventListener("keydown", esc);
    return () => { document.removeEventListener("mousedown", off); document.removeEventListener("keydown", esc); };
  }, [open, stacked]);
  if (stacked) return <div className="rounded-2xl border border-ink-100 p-2"><p className="px-2 pb-1 pt-1 text-xs font-bold uppercase tracking-wider text-ink-400">{title}</p>{children(() => {})}</div>;
  return (
    <div ref={ref} className="relative">
      <button type="button" aria-expanded={open} onClick={() => setOpen((v) => !v)} className={pill(active)}>{label}<span className="text-xs opacity-70">▾</span></button>
      {open && <div className="absolute left-0 top-full z-30 mt-2 w-64 rounded-2xl border border-ink-200 bg-surface p-2 shadow-[0_18px_40px_-12px_rgba(20,24,58,0.3)]">{children(() => setOpen(false))}</div>}
    </div>
  );
}

function Option({ on, onClick, children }: { on: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button type="button" onClick={onClick} className={`flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-sm transition ${on ? "bg-ink-100 font-semibold" : "hover:bg-ink-50"}`}>{children}</button>
  );
}

function PriceForm({ min, max, floor, ceil, currency, onApply }: { min: string; max: string; floor: string; ceil: string; currency: string; onApply: (mn: string | null, mx: string | null) => void }) {
  const [mn, setMn] = useState(min);
  const [mx, setMx] = useState(max);
  const sym = currency === "NPR" ? "Rs." : currency;
  const box = "h-10 w-full rounded-xl border border-ink-200 pl-10 pr-2 text-sm focus:border-ink-900 focus:outline-none";
  return (
    <form className="p-2" onSubmit={(e) => { e.preventDefault(); onApply(mn || null, mx || null); }}>
      <div className="grid grid-cols-2 gap-2">
        <label className="relative"><span className="sr-only">Minimum price</span><span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs text-ink-400">{sym}</span>
          <input type="number" min="0" inputMode="numeric" value={mn} onChange={(e) => setMn(e.target.value)} placeholder={String(Math.floor(Number(floor)))} className={box} /></label>
        <label className="relative"><span className="sr-only">Maximum price</span><span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs text-ink-400">{sym}</span>
          <input type="number" min="0" inputMode="numeric" value={mx} onChange={(e) => setMx(e.target.value)} placeholder={String(Math.ceil(Number(ceil)))} className={box} /></label>
      </div>
      <div className="mt-3 flex gap-2">
        {(min || max) && <button type="button" onClick={() => onApply(null, null)} className="h-9 flex-1 rounded-xl border border-ink-200 text-sm font-semibold hover:bg-ink-50">Reset</button>}
        <button className="h-9 flex-1 rounded-xl text-sm font-semibold" style={{ background: "var(--brand)", color: "var(--on-brand)" }}>Apply</button>
      </div>
    </form>
  );
}
