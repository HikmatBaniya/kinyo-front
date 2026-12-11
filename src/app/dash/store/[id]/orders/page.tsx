"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useStoreId } from "@/components/StoreShell";
import Dropdown from "@/components/Select";
import { Avatar, Button, Empty, Ico, PageHeader, Panel, Skel, Spinner, icons } from "@/components/ui";
import { Order, OrderPage, OrderStatus, formatPrice, mediaUrl } from "@/lib/api";
import { call, download } from "@/lib/client";

/* ------------------------------------------------------------------ filters in the URL */
type Tab = "all" | "open" | OrderStatus;
type Q = { q: string; status: Tab; payment: "" | "paid" | "unpaid"; city: string; range: string; from: string; to: string; min: string; max: string; sort: string; page: number; size: number };
const DEFAULTS: Q = { q: "", status: "all", payment: "", city: "", range: "", from: "", to: "", min: "", max: "", sort: "newest", page: 1, size: 20 };
const SORTS = [["newest", "Newest first"], ["oldest", "Oldest first"], ["total_desc", "Total: high to low"], ["total_asc", "Total: low to high"], ["customer", "Customer: A to Z"]] as const;
const RANGES = [["", "Any time"], ["today", "Today"], ["yesterday", "Yesterday"], ["7d", "Last 7 days"], ["30d", "Last 30 days"], ["month", "This month"], ["custom", "Custom dates…"]] as const;
const TABS: { k: Tab; label: string }[] = [
  { k: "all", label: "All" }, { k: "pending", label: "New" }, { k: "confirmed", label: "Confirmed" },
  { k: "out_for_delivery", label: "Out for delivery" }, { k: "delivered", label: "Delivered" }, { k: "cancelled", label: "Cancelled" },
];
const STATUS: Record<OrderStatus, { label: string; cls: string; dot: string }> = {
  pending: { label: "New", cls: "bg-marigold-100 text-ink-900", dot: "bg-marigold-500" },
  confirmed: { label: "Confirmed", cls: "bg-sky-50 text-sky-800", dot: "bg-sky-500" },
  out_for_delivery: { label: "Out for delivery", cls: "bg-violet-50 text-violet-800", dot: "bg-violet-500" },
  delivered: { label: "Delivered", cls: "bg-leaf-100 text-leaf-600", dot: "bg-leaf-600" },
  cancelled: { label: "Cancelled", cls: "bg-ink-100 text-ink-500", dot: "bg-ink-400" },
};
const NEXT: Partial<Record<OrderStatus, { to: OrderStatus; label: string; short: string }>> = {
  pending: { to: "confirmed", label: "Confirm order", short: "Confirm" },
  confirmed: { to: "out_for_delivery", label: "Send out for delivery", short: "Send out" },
  out_for_delivery: { to: "delivered", label: "Delivered, cash collected", short: "Delivered" },
};
const FLOW: [OrderStatus, string][] = [["pending", "Placed"], ["confirmed", "Confirmed"], ["out_for_delivery", "On the way"], ["delivered", "Delivered"]];
const OPEN: OrderStatus[] = ["pending", "confirmed", "out_for_delivery"];

function readQ(): Q {
  const u = new URLSearchParams(window.location.search);
  const q = { ...DEFAULTS };
  for (const k of Object.keys(DEFAULTS) as (keyof Q)[]) {
    const v = u.get(k);
    if (v != null) (q as Record<string, unknown>)[k] = typeof DEFAULTS[k] === "number" ? Math.max(1, Number(v) || (DEFAULTS[k] as number)) : v;
  }
  if (![10, 20, 50, 100].includes(q.size)) q.size = 20;
  return q;
}
function writeQ(q: Q) {
  const u = new URLSearchParams(window.location.search);
  for (const k of Object.keys(DEFAULTS) as (keyof Q)[]) { if (q[k] === DEFAULTS[k] || q[k] === "") u.delete(k); else u.set(k, String(q[k])); }
  const s = u.toString();
  window.history.replaceState(null, "", `${window.location.pathname}${s ? `?${s}` : ""}`);
}
const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
function dates(q: Q): [string, string] {
  const t = new Date(); const day = (n: number) => { const d = new Date(t); d.setDate(d.getDate() - n); return iso(d); };
  switch (q.range) {
    case "today": return [day(0), day(0)];
    case "yesterday": return [day(1), day(1)];
    case "7d": return [day(6), day(0)];
    case "30d": return [day(29), day(0)];
    case "month": return [iso(new Date(t.getFullYear(), t.getMonth(), 1)), day(0)];
    case "custom": return [q.from, q.to];
    default: return ["", ""];
  }
}
function filterParams(q: Q, withStatus = true) {
  const p = new URLSearchParams({ sort: q.sort });
  if (q.q.trim()) p.set("q", q.q.trim());
  if (withStatus && q.status !== "all") p.set("status", q.status);
  const [from, to] = dates(q);
  for (const [k, v] of [["payment", q.payment], ["city", q.city], ["date_from", from], ["date_to", to], ["min_total", q.min], ["max_total", q.max]] as const) if (v) p.set(k, v);
  return p;
}

const when = (s: string) => {
  const d = new Date(s), now = new Date();
  const mins = Math.round((now.getTime() - d.getTime()) / 60000);
  if (mins < 1) return "Just now";
  if (mins < 60) return `${mins} min ago`;
  if (d.toDateString() === now.toDateString()) return `Today, ${d.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" })}`;
  const y = new Date(now); y.setDate(now.getDate() - 1);
  if (d.toDateString() === y.toDateString()) return `Yesterday, ${d.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" })}`;
  return d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: d.getFullYear() === now.getFullYear() ? undefined : "numeric" });
};
const full = (s: string) => new Date(s).toLocaleString("en-GB", { weekday: "short", day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit" });
const qty = (o: Order) => o.items.reduce((a, i) => a + i.quantity, 0);
const waLink = (phone: string) => { const d = phone.replace(/\D/g, ""); return `https://wa.me/${d.length === 10 ? `977${d}` : d}`; };

type Toast = { id: number; text: string; tone: "ok" | "err" };
type ConfirmReq = { title: string; text: string; action: string; danger?: boolean; run: () => Promise<void> };

/* ------------------------------------------------------------------ page */
export default function Orders() {
  const id = useStoreId();
  const [q, setQState] = useState<Q>(DEFAULTS);
  const [search, setSearch] = useState("");
  const [ready, setReady] = useState(false);
  const [data, setData] = useState<OrderPage | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [openId, setOpenId] = useState<string | null>(null);
  const [showFilters, setShowFilters] = useState(false);
  const [confirm, setConfirm] = useState<ConfirmReq | null>(null);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [exporting, setExporting] = useState(false);
  const [fresh, setFresh] = useState(0); // new orders since this list loaded
  const req = useRef(0);
  const searchBox = useRef<HTMLInputElement>(null);

  const toast = useCallback((text: string, tone: Toast["tone"] = "ok") => {
    const t = { id: Date.now() + Math.random(), text, tone };
    setToasts((l) => [...l, t]);
    setTimeout(() => setToasts((l) => l.filter((x) => x.id !== t.id)), 4200);
  }, []);

  useEffect(() => {
    const init = readQ();
    setQState(init); setSearch(init.q);
    if (init.payment || init.city || init.range || init.min || init.max) setShowFilters(true);
    const open = new URLSearchParams(window.location.search).get("open");
    if (open) setOpenId(open);
    setReady(true);
  }, []);

  const setQ = useCallback((patch: Partial<Q>, keepPage = false) => {
    setQState((cur) => ({ ...cur, ...patch, page: keepPage ? (patch.page ?? cur.page) : 1 }));
    setSelected(new Set());
  }, []);

  useEffect(() => {
    if (!ready || search === q.q) return;
    const t = setTimeout(() => setQ({ q: search }), 300);
    return () => clearTimeout(t);
  }, [search, q.q, setQ, ready]);

  useEffect(() => { if (ready) writeQ(q); }, [q, ready]);

  const load = useCallback(async (quiet = false) => {
    const n = ++req.current;
    if (!quiet) setLoading(true);
    try {
      const p = filterParams(q); p.set("page", String(q.page)); p.set("size", String(q.size));
      const d = await call<OrderPage>(`/store/orders/page?${p}`, { storeId: id });
      if (n !== req.current) return;
      // A page past the end (e.g. after cancelling the last order on it): step back.
      if (d.items.length === 0 && d.total > 0 && q.page > 1) { setQ({ page: Math.ceil(d.total / q.size) }, true); return; }
      setData(d); setError(""); setFresh(0);
    } catch (e) { if (n === req.current) setError((e as Error).message); }
    finally { if (n === req.current) setLoading(false); }
  }, [id, q, setQ]);

  useEffect(() => { if (ready) load(); }, [load, ready]);

  // Watch for new orders while the page is open (every 45 s, only when the tab is visible).
  useEffect(() => {
    if (!data) return;
    const base = data.counts.all;
    const t = setInterval(async () => {
      if (document.hidden) return;
      try {
        const d = await call<OrderPage>(`/store/orders/page?${filterParams(q, false)}&size=1`, { storeId: id });
        setFresh(Math.max(0, d.counts.all - base));
      } catch { /* offline: try again next tick */ }
    }, 45000);
    return () => clearInterval(t);
  }, [data, id, q]);

  // "/" focuses search.
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (e.key === "/" && !["INPUT", "TEXTAREA"].includes(t.tagName) && !t.isContentEditable && !openId) { e.preventDefault(); searchBox.current?.focus(); }
    };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [openId]);

  function openOrder(oid: string | null) {
    setOpenId(oid);
    const u = new URL(window.location.href);
    if (oid) u.searchParams.set("open", oid); else u.searchParams.delete("open");
    window.history.replaceState(null, "", u);
  }

  async function move(o: Order, to: OrderStatus) {
    const go = async () => {
      const updated = await call<Order>(`/store/orders/${o.id}/status`, { body: { status: to }, storeId: id });
      setData((d) => d && { ...d, items: d.items.map((x) => (x.id === o.id ? updated : x)) });
      toast(to === "cancelled" ? `Order #${o.number} cancelled, stock released` : `Order #${o.number}: ${STATUS[to].label.toLowerCase()}`);
      load(true);
    };
    if (to === "cancelled") setConfirm({ title: `Cancel order #${o.number}?`, text: `${o.customer_name}'s order for ${formatPrice(o.total)}. The reserved stock goes back on sale. This can't be undone.`, action: "Cancel order", danger: true, run: go });
    else if (to === "delivered") setConfirm({ title: `Mark #${o.number} delivered?`, text: `Confirms ${formatPrice(o.total)} was collected in cash from ${o.customer_name}, and takes the items out of stock.`, action: "Mark delivered", run: go });
    else { try { await go(); } catch (e) { toast((e as Error).message, "err"); } }
  }

  async function bulk(to: OrderStatus) {
    const ids = [...selected];
    const go = async () => {
      const r = await call<{ updated: number[]; skipped: number[] }>("/store/orders/bulk-status", { body: { ids, status: to }, storeId: id });
      const label = to === "cancelled" ? "cancelled" : STATUS[to].label.toLowerCase();
      toast(`${r.updated.length} ${r.updated.length === 1 ? "order" : "orders"} ${label}` + (r.skipped.length ? `. Skipped ${r.skipped.map((n) => `#${n}`).join(", ")}: not at the right step.` : ""), r.updated.length ? "ok" : "err");
      setSelected(new Set()); load(true);
    };
    const n = ids.length, s = n === 1 ? "order" : "orders";
    if (to === "cancelled") setConfirm({ title: `Cancel ${n} ${s}?`, text: "Their reserved stock goes back on sale. Delivered orders are left alone. This can't be undone.", action: `Cancel ${n} ${s}`, danger: true, run: go });
    else if (to === "delivered") setConfirm({ title: `Mark ${n} ${s} delivered?`, text: "Confirms cash was collected for each, and takes the items out of stock. Only orders that are out for delivery change.", action: "Mark delivered", run: go });
    else { try { await go(); } catch (e) { toast((e as Error).message, "err"); } }
  }

  async function exportXlsx(ids?: string[]) {
    setExporting(true);
    try {
      const p = filterParams(q);
      ids?.forEach((x) => p.append("ids", x));
      await download(`/store/orders/export?${p}`, id, "orders.xlsx");
      toast(ids ? `Exported ${ids.length} selected ${ids.length === 1 ? "order" : "orders"}` : `Exported ${data?.total ?? ""} orders to Excel`);
    } catch (e) { toast((e as Error).message, "err"); }
    finally { setExporting(false); }
  }

  const items = data?.items ?? [];
  const total = data?.total ?? 0;
  const pages = Math.max(1, Math.ceil(total / q.size));
  const allOnPage = items.length > 0 && items.every((o) => selected.has(o.id));
  const sel = items.filter((o) => selected.has(o.id));
  const [from, to] = dates(q);
  const chips: { k: string; label: string; clear: Partial<Q> }[] = [];
  if (q.q) chips.push({ k: "q", label: `“${q.q}”`, clear: { q: "" } });
  if (q.payment) chips.push({ k: "payment", label: q.payment === "paid" ? "Paid" : "Not paid", clear: { payment: "" } });
  if (q.city) chips.push({ k: "city", label: q.city, clear: { city: "" } });
  if (q.range && (q.range !== "custom" || from || to)) chips.push({ k: "range", label: q.range === "custom" ? (from && to ? `${from} to ${to}` : from ? `From ${from}` : `Until ${to}`) : RANGES.find(([v]) => v === q.range)![1], clear: { range: "", from: "", to: "" } });
  if (q.min || q.max) chips.push({ k: "total", label: q.min && q.max ? `Rs. ${q.min}–${q.max}` : q.min ? `Over Rs. ${q.min}` : `Under Rs. ${q.max}`, clear: { min: "", max: "" } });
  const filterCount = chips.filter((c) => c.k !== "q").length;
  const filtered = chips.length > 0 || q.status !== "all";

  return (
    <>
      <PageHeader title="Orders" sub={data ? `${data.counts.open} open · ${formatPrice(data.to_collect)} still to collect` : undefined}>
        <Button variant="ghost" busy={exporting} onClick={() => exportXlsx()} disabled={!total}>
          {!exporting && <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M12 4v11M7 10l5 5 5-5M5 20h14" /></svg>}
          {exporting ? "Exporting…" : filtered ? `Export ${total} to Excel` : "Export to Excel"}
        </Button>
      </PageHeader>

      {/* status tabs */}
      <div className="no-scrollbar mb-5 flex items-center gap-1 overflow-x-auto overflow-y-hidden shadow-[inset_0_-1px_0_var(--color-ink-200)]" role="tablist" aria-label="Order status">
        {TABS.map((t) => {
          const on = q.status === t.k;
          const n = data?.counts[t.k];
          return (
            <button key={t.k} role="tab" aria-selected={on} onClick={() => setQ({ status: t.k })}
              className={`inline-flex shrink-0 items-center gap-2 border-b-2 px-3.5 py-2.5 text-sm font-semibold transition focus:outline-none focus-visible:bg-ink-50 ${on ? "border-ink-900 text-ink-900" : "border-transparent text-ink-500 hover:text-ink-800"}`}>
              {t.k !== "all" && <span className={`h-1.5 w-1.5 rounded-full ${STATUS[t.k as OrderStatus].dot}`} />}
              {t.label}
              {n != null ? <span className={`tnum rounded-full px-2 py-0.5 text-xs ${on ? "bg-ink-900 text-white" : t.k === "pending" && n > 0 ? "bg-marigold-500 text-ink-950" : "bg-ink-100 text-ink-500"}`}>{n}</span> : <Skel className="h-5 w-6 !rounded-full" />}
            </button>
          );
        })}
      </div>

      {/* toolbar */}
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <div className="relative min-w-[220px] flex-1">
          <svg viewBox="0 0 24 24" className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-400" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden><path d={icons.search} /></svg>
          <input ref={searchBox} type="search" value={search} onChange={(e) => setSearch(e.target.value)} onKeyDown={(e) => { if (e.key === "Escape" && search) { e.stopPropagation(); setSearch(""); } }}
            placeholder="Search order #, customer, phone, city or product" aria-label="Search orders"
            className="h-10 w-full rounded-xl border border-ink-200 bg-white pl-10 pr-16 text-sm shadow-[0_1px_2px_rgba(20,24,58,0.05)] transition placeholder:text-ink-400 hover:border-ink-300 focus:border-ink-900 focus:outline-none focus:ring-4 focus:ring-marigold-500/25 [&::-webkit-search-cancel-button]:hidden" />
          <span className="absolute right-3 top-1/2 flex -translate-y-1/2 items-center gap-1.5">
            {search !== q.q ? <Spinner className="h-3.5 w-3.5 text-ink-400" /> : search ? (
              <button type="button" onClick={() => { setSearch(""); setQ({ q: "" }); }} aria-label="Clear search" className="grid h-6 w-6 place-items-center rounded-md text-ink-400 hover:bg-ink-100 hover:text-ink-900">
                <svg viewBox="0 0 20 20" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden><path d="M6 6l8 8M14 6l-8 8" /></svg>
              </button>
            ) : <kbd className="hidden rounded-md border border-ink-200 px-1.5 text-[11px] font-semibold text-ink-400 sm:block">/</kbd>}
          </span>
        </div>
        <button type="button" onClick={() => setShowFilters((s) => !s)} aria-expanded={showFilters}
          className={`inline-flex h-10 items-center gap-2 rounded-xl border px-3.5 text-sm font-semibold shadow-[0_1px_2px_rgba(20,24,58,0.05)] transition focus:outline-none focus-visible:ring-4 focus-visible:ring-marigold-500/25 ${showFilters || filterCount ? "border-ink-900 bg-ink-900 text-white" : "border-ink-200 bg-white text-ink-800 hover:border-ink-300"}`}>
          <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden><path d="M4 6h16M7 12h10M10 18h4" /></svg>
          Filters{filterCount > 0 && <span className="tnum rounded-full bg-marigold-500 px-1.5 text-xs text-ink-950">{filterCount}</span>}
        </button>
        <Dropdown label="Sort orders" hideLabel prefix="Sort:" align="right" highlight={false} className="w-[230px]"
          value={q.sort} onChange={(v) => setQ({ sort: v })} options={SORTS.map(([value, label]) => ({ value, label }))} />
      </div>

      {showFilters && (
        <Panel className="dash-in relative z-20 mb-3 p-4">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Dropdown label="Order date" value={q.range} onChange={(v) => setQ({ range: v, ...(v !== "custom" ? { from: "", to: "" } : {}) })} options={RANGES.map(([value, label]) => ({ value, label }))} />
            <Dropdown label="Payment" value={q.payment} onChange={(v) => setQ({ payment: v as Q["payment"] })} options={[{ value: "", label: "Paid or not" }, { value: "unpaid", label: "Not paid yet", hint: "Cash still to collect" }, { value: "paid", label: "Paid", hint: "Delivered, cash collected" }]} />
            <Dropdown label="City" value={q.city} onChange={(v) => setQ({ city: v })} options={[{ value: "", label: data?.cities.length ? "All cities" : "No cities yet" }, ...(data?.cities ?? []).map((c) => ({ value: c, label: c }))]} />
            <div>
              <p className="mb-1.5 text-xs font-semibold text-ink-600">Order total (Rs.)</p>
              <Range a={q.min} b={q.max} type="number" onApply={(min, max) => setQ({ min, max })} labels={["Minimum total", "Maximum total"]} placeholders={["Min", "Max"]} />
            </div>
            {q.range === "custom" && (
              <div className="sm:col-span-2">
                <p className="mb-1.5 text-xs font-semibold text-ink-600">Between</p>
                <Range a={q.from} b={q.to} type="date" onApply={(from, to) => setQ({ from, to })} labels={["From date", "To date"]} placeholders={["", ""]} />
              </div>
            )}
          </div>
        </Panel>
      )}

      {chips.length > 0 && (
        <div className="mb-3 flex flex-wrap items-center gap-2" aria-label="Active filters">
          {chips.map((c) => (
            <span key={c.k} className="inline-flex items-center gap-1 rounded-full bg-marigold-100 py-1 pl-3 pr-1 text-xs font-semibold text-ink-900">
              {c.label}
              <button type="button" onClick={() => { if (c.k === "q") setSearch(""); setQ(c.clear); }} aria-label={`Remove filter ${c.label}`} className="grid h-5 w-5 place-items-center rounded-full hover:bg-marigold-500/30">
                <svg viewBox="0 0 20 20" className="h-3 w-3" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden><path d="M6 6l8 8M14 6l-8 8" /></svg>
              </button>
            </span>
          ))}
          <button type="button" onClick={() => { setSearch(""); setQ({ ...DEFAULTS, status: q.status, sort: q.sort, size: q.size }); }} className="px-1 text-xs font-semibold text-ink-500 underline-offset-2 hover:text-ink-900 hover:underline">Clear all</button>
        </div>
      )}

      {fresh > 0 && (
        <button type="button" onClick={() => load()} className="dash-in mb-3 flex w-full items-center justify-center gap-2 rounded-xl bg-marigold-100 px-4 py-2.5 text-sm font-semibold text-ink-900 ring-1 ring-marigold-500/40 hover:bg-marigold-500/30">
          <span className="relative flex h-2 w-2"><span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-marigold-500 opacity-75" /><span className="relative h-2 w-2 rounded-full bg-marigold-500" /></span>
          {fresh} new {fresh === 1 ? "order" : "orders"}: show {fresh === 1 ? "it" : "them"}
        </button>
      )}

      {error && (
        <div className="mb-3 flex items-center justify-between gap-3 rounded-xl bg-magenta-100 px-4 py-3 text-sm text-magenta-600" role="alert">
          <span>Couldn&apos;t load orders: {error}</span>
          <button type="button" onClick={() => load()} className="font-semibold underline">Try again</button>
        </div>
      )}

      <Panel className="relative overflow-hidden">
        {/* bulk bar */}
        {selected.size > 0 && (
          <div className="dash-in sticky top-0 z-10 flex flex-wrap items-center gap-2 bg-ink-900 px-4 py-2.5 text-white">
            <span className="mr-2 text-sm font-semibold tnum">{selected.size} selected</span>
            {sel.some((o) => o.status === "pending") && <BulkBtn onClick={() => bulk("confirmed")}>Confirm</BulkBtn>}
            {sel.some((o) => o.status === "confirmed") && <BulkBtn onClick={() => bulk("out_for_delivery")}>Send out</BulkBtn>}
            {sel.some((o) => o.status === "out_for_delivery") && <BulkBtn onClick={() => bulk("delivered")}>Mark delivered</BulkBtn>}
            <BulkBtn onClick={() => exportXlsx([...selected])}>Export</BulkBtn>
            {sel.some((o) => OPEN.includes(o.status)) && <BulkBtn danger onClick={() => bulk("cancelled")}>Cancel</BulkBtn>}
            <button type="button" onClick={() => setSelected(new Set())} className="ml-auto text-sm font-semibold text-ink-300 hover:text-white">Clear</button>
          </div>
        )}

        {!data && loading ? <ListSkeleton /> : items.length === 0 ? (
          filtered ? (
            <Empty icon="search" title="No orders match" text={q.q ? `Nothing for “${q.q}” with these filters.` : "Try another tab or loosen the filters."}>
              <Button variant="ghost" onClick={() => { setSearch(""); setQ({ ...DEFAULTS, sort: q.sort, size: q.size }); }}>Clear filters</Button>
            </Empty>
          ) : <Empty icon="bag" title="No orders yet" text="They appear here the moment a customer checks out on your shop." />
        ) : (
          <div className={`transition-opacity ${loading ? "pointer-events-none opacity-50" : ""}`}>
            {/* desktop table */}
            <table className="hidden w-full text-sm lg:table">
              <thead>
                <tr className="border-b border-ink-100 text-left text-[11px] font-semibold uppercase tracking-wider text-ink-400">
                  <th className="w-10 py-3 pl-5"><Check checked={allOnPage} label="Select all orders on this page" onChange={() => setSelected(allOnPage ? new Set() : new Set(items.map((o) => o.id)))} /></th>
                  <th className="py-3 pr-3">Order</th>
                  <th className="py-3 pr-3">Customer</th>
                  <th className="py-3 pr-3">Items</th>
                  <th className="py-3 pr-3 text-right">Total</th>
                  <th className="py-3 pr-3">Status</th>
                  <th className="py-3 pr-5 text-right"><span className="sr-only">Next step</span></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-ink-100">
                {items.map((o) => {
                  const n = NEXT[o.status];
                  const on = selected.has(o.id);
                  return (
                    <tr key={o.id} onClick={() => openOrder(o.id)} className={`group cursor-pointer transition-colors ${on ? "bg-marigold-100/50" : openId === o.id ? "bg-ink-50" : "hover:bg-ink-50/70"}`}>
                      <td className="py-3 pl-5" onClick={(e) => e.stopPropagation()}><Check checked={on} label={`Select order ${o.number}`} onChange={() => setSelected((s) => { const x = new Set(s); if (x.has(o.id)) x.delete(o.id); else x.add(o.id); return x; })} /></td>
                      <td className="py-3 pr-3">
                        <button type="button" className="font-display font-bold text-ink-900 focus:outline-none focus-visible:underline" onClick={(e) => { e.stopPropagation(); openOrder(o.id); }}>#{o.number}</button>
                        <p className="text-xs text-ink-400" title={full(o.created_at)}>{when(o.created_at)}</p>
                      </td>
                      <td className="py-3 pr-3">
                        <div className="flex items-center gap-3">
                          <Avatar name={o.customer_name} size={34} />
                          <div className="min-w-0"><p className="truncate font-semibold">{o.customer_name}</p><p className="truncate text-xs text-ink-500">{o.city} · {o.phone}</p></div>
                        </div>
                      </td>
                      <td className="py-3 pr-3"><ItemStack o={o} /></td>
                      <td className="py-3 pr-3 text-right">
                        <p className="tnum font-display font-bold">{formatPrice(o.total)}</p>
                        <p className={`text-xs font-semibold ${o.payment_status === "paid" ? "text-leaf-600" : "text-ink-400"}`}>{o.payment_status === "paid" ? "Paid" : "Cash on delivery"}</p>
                      </td>
                      <td className="py-3 pr-3"><StatusPill s={o.status} /></td>
                      <td className="py-3 pr-5 text-right" onClick={(e) => e.stopPropagation()}>
                        {n ? (
                          <button type="button" onClick={() => move(o, n.to)} className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-ink-200 bg-white px-3 text-xs font-bold text-ink-800 transition hover:border-ink-900 hover:bg-ink-900 hover:text-white focus:outline-none focus-visible:ring-4 focus-visible:ring-marigold-500/30">
                            {n.short}<span aria-hidden>→</span>
                          </button>
                        ) : <span className="text-ink-300">›</span>}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>

            {/* cards below lg */}
            <ul className="divide-y divide-ink-100 lg:hidden">
              {items.map((o) => {
                const n = NEXT[o.status];
                const on = selected.has(o.id);
                return (
                  <li key={o.id} className={`flex gap-3 px-4 py-3.5 ${on ? "bg-marigold-100/50" : ""}`}>
                    <div className="pt-1"><Check checked={on} label={`Select order ${o.number}`} onChange={() => setSelected((s) => { const x = new Set(s); if (x.has(o.id)) x.delete(o.id); else x.add(o.id); return x; })} /></div>
                  <div className="min-w-0 flex-1">
                    <button type="button" className="block w-full text-left" onClick={() => openOrder(o.id)}>
                      <div className="flex items-start justify-between gap-2">
                        <p className="min-w-0 truncate font-semibold">{o.customer_name} <span className="font-normal text-ink-400">#{o.number}</span></p>
                        <p className="tnum shrink-0 font-display font-bold">{formatPrice(o.total)}</p>
                      </div>
                      <p className="mt-0.5 truncate text-xs text-ink-500">{o.city} · {when(o.created_at)} · {qty(o)} {qty(o) === 1 ? "item" : "items"}</p>
                    </button>
                    <div className="mt-2 flex items-center gap-2">
                      <StatusPill s={o.status} />{o.payment_status === "paid" && <span className="text-xs font-semibold text-leaf-600">Paid</span>}
                      {n && <button type="button" onClick={() => move(o, n.to)} className="ml-auto inline-flex h-8 items-center gap-1 rounded-lg border border-ink-200 px-3 text-xs font-bold text-ink-800 hover:border-ink-900">{n.short}<span aria-hidden>→</span></button>}
                    </div>
                  </div>
                  </li>
                );
              })}
            </ul>
          </div>
        )}

        {data && total > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-ink-100 px-5 py-3 text-sm">
            <p className="tnum text-ink-500">Showing <b className="text-ink-900">{(q.page - 1) * q.size + 1}–{Math.min(q.page * q.size, total)}</b> of <b className="text-ink-900">{total}</b></p>
            <div className="flex items-center gap-3">
              <div className="hidden items-center gap-2 text-ink-500 sm:flex">Per page
                <Dropdown label="Orders per page" hideLabel size="sm" highlight={false} className="w-[76px]" value={q.size} onChange={(v) => setQ({ size: v })} options={[10, 20, 50, 100].map((n) => ({ value: n, label: String(n) }))} />
              </div>
              <Pager page={q.page} pages={pages} go={(page) => { setQ({ page }, true); window.scrollTo({ top: 0, behavior: "smooth" }); }} />
            </div>
          </div>
        )}
      </Panel>

      {openId && <Drawer id={openId} storeId={id} initial={items.find((o) => o.id === openId)} onClose={() => openOrder(null)} onMove={move}
        onPrev={neighbour(items, openId, -1, openOrder)} onNext={neighbour(items, openId, 1, openOrder)} />}
      {confirm && <Confirm {...confirm} onClose={() => setConfirm(null)} onError={(m) => toast(m, "err")} />}
      <div className="pointer-events-none fixed bottom-5 left-1/2 z-[120] flex -translate-x-1/2 flex-col items-center gap-2" aria-live="polite">
        {toasts.map((t) => (
          <div key={t.id} className={`toast-in pointer-events-auto max-w-md rounded-xl px-4 py-2.5 text-sm font-semibold shadow-lg ${t.tone === "ok" ? "bg-ink-900 text-white" : "bg-magenta-600 text-white"}`}>{t.text}</div>
        ))}
      </div>
    </>
  );
}

function neighbour(items: Order[], cur: string, dir: 1 | -1, go: (id: string) => void) {
  const i = items.findIndex((o) => o.id === cur);
  const o = i >= 0 ? items[i + dir] : undefined;
  return o ? () => go(o.id) : undefined;
}

/* ------------------------------------------------------------------ order drawer */
function Drawer({ id, storeId, initial, onClose, onMove, onPrev, onNext }: {
  id: string; storeId: string; initial?: Order; onClose: () => void; onMove: (o: Order, to: OrderStatus) => Promise<void>;
  onPrev?: () => void; onNext?: () => void;
}) {
  const [fetched, setFetched] = useState<Order | null>(null);
  const [err, setErr] = useState("");
  const [copied, setCopied] = useState("");
  const [busy, setBusy] = useState(false);
  const o = initial ?? (fetched?.id === id ? fetched : null);

  useEffect(() => {
    if (initial) return;
    setErr("");
    call<Order>(`/store/orders/${id}`, { storeId }).then(setFetched).catch((e) => setErr((e as Error).message));
  }, [id, initial, storeId]);

  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if (e.defaultPrevented || document.querySelector("[role=alertdialog]")) return;
      const t = e.target as HTMLElement;
      if (["INPUT", "TEXTAREA"].includes(t.tagName)) return;
      if (e.key === "Escape") onClose();
      if (e.key === "ArrowUp" || e.key === "k") onPrev?.();
      if (e.key === "ArrowDown" || e.key === "j") onNext?.();
    };
    window.addEventListener("keydown", k);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { window.removeEventListener("keydown", k); document.body.style.overflow = prev; };
  }, [onClose, onPrev, onNext]);

  function copy(text: string, what: string) {
    navigator.clipboard?.writeText(text).then(() => { setCopied(what); setTimeout(() => setCopied(""), 1500); });
  }
  async function act(to: OrderStatus) {
    if (!o) return;
    setBusy(true);
    try { await onMove(o, to); } finally { setBusy(false); }
  }

  const n = o && NEXT[o.status];
  const at = o ? FLOW.findIndex(([s]) => s === o.status) : -1;
  return createPortal(
    <div className="fixed inset-0 z-[100]" role="dialog" aria-modal="true" aria-label={o ? `Order ${o.number}` : "Order"}>
      <div className="dialog-fade absolute inset-0 bg-ink-950/40" onClick={onClose} />
      <aside className="drawer-in absolute inset-y-0 right-0 flex w-full max-w-[520px] flex-col bg-white shadow-2xl">
        <header className="flex items-center gap-3 border-b border-ink-100 px-5 py-4">
          <div className="min-w-0 flex-1">
            <h2 className="text-lg font-bold">{o ? `Order #${o.number}` : <Skel className="h-6 w-28" />}</h2>
          </div>
          {o && <StatusPill s={o.status} />}
          <div className="flex items-center">
            <IconBtn label="Previous order (↑)" onClick={onPrev} d="M15 18l-6-6 6-6" />
            <IconBtn label="Next order (↓)" onClick={onNext} d="M9 18l6-6-6-6" />
            <IconBtn label="Close (Esc)" onClick={onClose} d="M6 6l12 12M18 6L6 18" />
          </div>
        </header>

        <div className="flex-1 overflow-y-auto px-5 py-5">
          {err ? <p className="rounded-xl bg-magenta-100 p-4 text-sm text-magenta-600">{err}</p> : !o ? (
            <div className="space-y-3"><Skel className="h-16 w-full" /><Skel className="h-28 w-full" /><Skel className="h-40 w-full" /></div>
          ) : (
            <>
              <p className="mb-5 text-sm text-ink-500">Placed {full(o.created_at)}</p>
              {o.status === "cancelled" ? (
                <div className="mb-6 flex items-center gap-3 rounded-xl bg-ink-50 p-3.5 text-sm text-ink-600"><Ico d={icons.alert} s={16} />This order was cancelled. Its stock went back on sale.</div>
              ) : (
                <ol className="mb-6 flex items-center" aria-label="Order progress">
                  {FLOW.map(([st, label], k) => {
                    const done = k <= at;
                    return (
                      <li key={st} className="flex flex-1 items-center last:flex-none">
                        <span className="flex flex-col items-center gap-1.5">
                          <span className={`grid h-8 w-8 place-items-center rounded-full text-xs font-bold ${done ? "bg-leaf-600 text-white" : k === at + 1 ? "bg-marigold-500 text-ink-950 ring-4 ring-marigold-100" : "border-2 border-ink-200 bg-white text-ink-400"}`} aria-current={k === at ? "step" : undefined}>{done ? <Ico d={icons.check} s={14} /> : k + 1}</span>
                          <span className={`whitespace-nowrap text-[11px] font-semibold ${done ? "text-ink-900" : "text-ink-400"}`}>{label}</span>
                        </span>
                        {k < FLOW.length - 1 && <span className={`mx-1 mb-5 h-0.5 flex-1 rounded ${k < at ? "bg-leaf-600" : "bg-ink-200"}`} />}
                      </li>
                    );
                  })}
                </ol>
              )}

              <section className="rounded-2xl border border-ink-200 p-4">
                <div className="flex items-center gap-3">
                  <Avatar name={o.customer_name} size={40} />
                  <div className="min-w-0 flex-1"><p className="truncate font-semibold">{o.customer_name}</p>{o.email && <p className="truncate text-sm text-ink-500">{o.email}</p>}</div>
                </div>
                <div className="mt-3 grid grid-cols-3 gap-2">
                  <a href={`tel:${o.phone}`} className="flex flex-col items-center gap-1 rounded-xl bg-ink-50 py-2.5 text-xs font-semibold text-ink-700 hover:bg-ink-100"><svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M5 4h4l2 5-2.5 1.5a11 11 0 005 5L15 13l5 2v4a2 2 0 01-2 2A16 16 0 013 6a2 2 0 012-2" /></svg>Call</a>
                  <a href={waLink(o.phone)} target="_blank" rel="noreferrer" className="flex flex-col items-center gap-1 rounded-xl bg-ink-50 py-2.5 text-xs font-semibold text-ink-700 hover:bg-ink-100"><svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M4 20l1.3-3.9A8 8 0 1112 20a8 8 0 01-3.9-1z" /></svg>WhatsApp</a>
                  <button type="button" onClick={() => copy(o.phone, "phone")} className="flex flex-col items-center gap-1 rounded-xl bg-ink-50 py-2.5 text-xs font-semibold text-ink-700 hover:bg-ink-100"><svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M9 9h10v10H9zM5 15V5h10" /></svg>{copied === "phone" ? "Copied" : o.phone}</button>
                </div>
                <div className="mt-3 flex items-start gap-2 border-t border-ink-100 pt-3 text-sm">
                  <div className="min-w-0 flex-1"><p className="text-xs font-semibold text-ink-400">Deliver to</p><p className="text-ink-800">{o.address}, {o.city}</p></div>
                  <button type="button" onClick={() => copy(`${o.customer_name}\n${o.address}, ${o.city}\n${o.phone}`, "address")} className="shrink-0 rounded-lg px-2 py-1 text-xs font-semibold text-ink-500 hover:bg-ink-100 hover:text-ink-900">{copied === "address" ? "Copied ✓" : "Copy"}</button>
                </div>
                {o.notes && <p className="mt-3 rounded-xl bg-marigold-100/50 p-3 text-sm text-ink-800"><span className="mb-0.5 block text-xs font-semibold text-ink-500">Note from customer</span>{o.notes}</p>}
              </section>

              <section className="mt-5">
                <h3 className="mb-2 text-sm font-semibold">{qty(o)} {qty(o) === 1 ? "item" : "items"}</h3>
                <ul className="divide-y divide-ink-100 rounded-2xl border border-ink-200">
                  {o.items.map((i, k) => (
                    <li key={k} className="flex items-center gap-3 p-3 text-sm">
                      <div className="h-12 w-12 shrink-0 overflow-hidden rounded-lg bg-ink-100">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        {i.image && <img src={mediaUrl(i.image)} alt="" className="h-full w-full object-cover" />}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-semibold">{i.product_title}</p>
                        <p className="truncate text-xs text-ink-500">{i.variant_title !== "Default" && `${i.variant_title} · `}<span className="font-mono">{i.sku}</span></p>
                      </div>
                      <div className="tnum text-right"><p className="font-semibold">{formatPrice(i.line_total)}</p><p className="text-xs text-ink-400">{i.quantity} × {formatPrice(i.unit_price)}</p></div>
                    </li>
                  ))}
                </ul>
                <dl className="tnum mt-3 space-y-1.5 px-1 text-sm">
                  <div className="flex justify-between"><dt className="text-ink-500">Subtotal</dt><dd>{formatPrice(o.subtotal)}</dd></div>
                  <div className="flex justify-between"><dt className="text-ink-500">Delivery</dt><dd>{Number(o.shipping) ? formatPrice(o.shipping) : "Free"}</dd></div>
                  <div className="flex justify-between border-t border-ink-100 pt-2 text-base font-bold"><dt>{o.payment_status === "paid" ? "Collected" : "Collect on delivery"}</dt><dd>{formatPrice(o.total)}</dd></div>
                </dl>
              </section>
            </>
          )}
        </div>

        {o && (OPEN.includes(o.status)) && (
          <footer className="flex items-center gap-2 border-t border-ink-100 bg-white px-5 py-3.5">
            <Button variant="ghost" onClick={() => act("cancelled")} disabled={busy}>Cancel order</Button>
            {n && <Button variant="accent" className="flex-1" busy={busy} onClick={() => act(n.to)}>{n.label}</Button>}
          </footer>
        )}
      </aside>
    </div>,
    document.body,
  );
}

/* ------------------------------------------------------------------ small pieces */
function StatusPill({ s }: { s: OrderStatus }) {
  const st = STATUS[s];
  return <span className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold ${st.cls}`}><span className={`h-1.5 w-1.5 rounded-full ${st.dot}`} />{st.label}</span>;
}

function ItemStack({ o }: { o: Order }) {
  const shown = o.items.slice(0, 3);
  const n = qty(o);
  return (
    <div className="flex items-center gap-2.5">
      <div className="flex -space-x-2">
        {shown.map((i, k) => (
          <span key={k} className="h-8 w-8 overflow-hidden rounded-lg bg-ink-100 ring-2 ring-white">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {i.image ? <img src={mediaUrl(i.image)} alt="" className="h-full w-full object-cover" /> : <span className="grid h-full w-full place-items-center text-[10px] font-bold text-ink-400">{i.product_title.slice(0, 2).toUpperCase()}</span>}
          </span>
        ))}
      </div>
      <div className="min-w-0">
        <p className="max-w-[200px] truncate text-ink-800" title={o.items.map((i) => `${i.quantity} × ${i.product_title}`).join(", ")}>{o.items[0]?.product_title}{o.items.length > 1 && <span className="text-ink-400"> +{o.items.length - 1} more</span>}</p>
        <p className="text-xs text-ink-400">{n} {n === 1 ? "item" : "items"}</p>
      </div>
    </div>
  );
}

function IconBtn({ label, onClick, d }: { label: string; onClick?: () => void; d: string }) {
  return (
    <button type="button" onClick={onClick} disabled={!onClick} aria-label={label} title={label}
      className="grid h-9 w-9 place-items-center rounded-lg text-ink-500 transition hover:bg-ink-100 hover:text-ink-900 disabled:opacity-30 disabled:hover:bg-transparent focus:outline-none focus-visible:ring-4 focus-visible:ring-marigold-500/25">
      <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d={d} /></svg>
    </button>
  );
}

function Check({ checked, onChange, label }: { checked: boolean; onChange: () => void; label: string }) {
  return <input type="checkbox" checked={checked} onChange={onChange} aria-label={label} className="h-4 w-4 cursor-pointer rounded accent-ink-900" />;
}

/** Two inputs applied together on blur or Enter (price or date range). */
function Range({ a, b, type, onApply, labels, placeholders }: { a: string; b: string; type: "number" | "date"; onApply: (a: string, b: string) => void; labels: [string, string]; placeholders: [string, string] }) {
  const [x, setX] = useState(a);
  const [y, setY] = useState(b);
  useEffect(() => { setX(a); setY(b); }, [a, b]);
  const apply = () => { if (x !== a || y !== b) onApply(x, y); };
  const cls = "tnum h-10 w-full min-w-0 rounded-xl border bg-white px-3.5 text-sm font-semibold shadow-[0_1px_2px_rgba(20,24,58,0.05)] transition placeholder:font-medium placeholder:text-ink-400 hover:border-ink-300 focus:border-ink-900 focus:outline-none focus:ring-4 focus:ring-marigold-500/25";
  const extra = type === "number" ? { min: 0, inputMode: "decimal" as const } : { max: y || undefined };
  return (
    <div className="flex items-center gap-2">
      <input type={type} value={x} onChange={(e) => setX(e.target.value)} onBlur={apply} onKeyDown={(e) => e.key === "Enter" && apply()} placeholder={placeholders[0]} aria-label={labels[0]} {...extra} className={`${cls} ${a ? "border-ink-900/70" : "border-ink-200"}`} />
      <span className="text-ink-300">–</span>
      <input type={type} value={y} onChange={(e) => setY(e.target.value)} onBlur={apply} onKeyDown={(e) => e.key === "Enter" && apply()} placeholder={placeholders[1]} aria-label={labels[1]} {...(type === "number" ? { min: 0, inputMode: "decimal" as const } : { min: x || undefined })} className={`${cls} ${b ? "border-ink-900/70" : "border-ink-200"}`} />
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

function Confirm({ title, text, action, danger, run, onClose, onError }: ConfirmReq & { onClose: () => void; onError: (m: string) => void }) {
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === "Escape" && !busy) { e.preventDefault(); e.stopImmediatePropagation(); onClose(); } };
    window.addEventListener("keydown", k, true);
    return () => window.removeEventListener("keydown", k, true);
  }, [busy, onClose]);
  return createPortal(
    <div className="fixed inset-0 z-[110] grid place-items-center p-4" role="alertdialog" aria-modal="true" aria-labelledby="confirm-title">
      <div className="dialog-fade absolute inset-0 bg-ink-950/50" onClick={() => !busy && onClose()} />
      <div className="dialog-pop relative w-full max-w-sm rounded-2xl bg-white p-6 shadow-2xl">
        <h3 id="confirm-title" className="font-display text-lg font-bold">{title}</h3>
        <p className="mt-1.5 text-sm text-ink-500">{text}</p>
        <div className="mt-5 flex justify-end gap-2">
          <Button variant="ghost" autoFocus onClick={onClose} disabled={busy}>Go back</Button>
          <Button variant={danger ? "danger" : "primary"} busy={busy} onClick={async () => { setBusy(true); try { await run(); onClose(); } catch (e) { onError((e as Error).message); setBusy(false); } }}>{action}</Button>
        </div>
      </div>
    </div>,
    document.body,
  );
}

function ListSkeleton() {
  return (
    <div role="status" aria-label="Loading orders" className="divide-y divide-ink-100">
      {Array.from({ length: 7 }, (_, i) => (
        <div key={i} className="flex items-center gap-4 px-5 py-4">
          <Skel className="h-4 w-4 !rounded" /><div className="w-16"><Skel className="h-3.5 w-12" /><Skel className="mt-2 h-3 w-16" /></div>
          <Skel className="h-9 w-9 !rounded-full" /><div className="flex-1"><Skel className="h-3.5 w-40" /><Skel className="mt-2 h-3 w-28" /></div>
          <Skel className="hidden h-8 w-24 md:block" /><Skel className="h-4 w-20" /><Skel className="h-6 w-24 !rounded-full" />
        </div>
      ))}
    </div>
  );
}
