"use client";
import { useDebounce } from "@/lib/useDebounce";
import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useStoreId } from "@/components/StoreShell";
import Dropdown from "@/components/Select";
import { Chip, Chips, DownloadIcon, FiltersButton, Pager, Range, SearchBox, StatusPill, useSlashFocus, useToasts, waLink, when } from "@/components/list";
import { Avatar, Button, Empty, PageHeader, Panel, Skel, StatTiles } from "@/components/ui";
import { Customer, CustomerDetail, CustomerPage, CustomerSegment, formatPrice, mediaUrl } from "@/lib/api";
import { call, download } from "@/lib/client";
import { dash } from "@/lib/routes";
import { PremiumTag } from "@/components/PlanSummary";
import { locked, useStorePlan } from "@/lib/plans";

type Seg = "all" | CustomerSegment;
type Q = { q: string; segment: Seg; city: string; min: string; max: string; sort: string; page: number; size: number };
const DEFAULTS: Q = { q: "", segment: "all", city: "", min: "", max: "", sort: "recent", page: 1, size: 20 };
const SORTS = [["recent", "Last order"], ["spent", "Top spenders"], ["orders", "Most orders"], ["newest", "Newest customers"], ["name", "Name: A to Z"]] as const;
const TABS: { k: Seg; label: string; title?: string }[] = [
  { k: "all", label: "All" },
  { k: "repeat", label: "Repeat", title: "Two or more orders that weren't cancelled" },
  { k: "new", label: "New", title: "First order in the last 30 days" },
  { k: "open", label: "Open orders", title: "Has an order not yet delivered" },
  { k: "inactive", label: "Not seen lately", title: "No order in the last 60 days" },
];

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
function params(q: Q) {
  const p = new URLSearchParams({ sort: q.sort });
  if (q.q.trim()) p.set("q", q.q.trim());
  if (q.segment !== "all") p.set("segment", q.segment);
  for (const [k, v] of [["city", q.city], ["min_spent", q.min], ["max_spent", q.max]] as const) if (v) p.set(k, v);
  return p;
}
const avg = (c: Customer) => (c.live_orders ? Number(c.spent) / c.live_orders : 0);
const day = (s: string) => new Date(s).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
const NEW_MS = 30 * 864e5;

function Tags({ c }: { c: Customer }) {
  const t: [string, string][] = [];
  if (c.live_orders >= 2) t.push(["Repeat", "bg-leaf-100 text-leaf-600"]);
  if (Date.now() - new Date(c.first_order).getTime() < NEW_MS) t.push(["New", "bg-sky-50 text-sky-800"]);
  if (c.open_orders > 0) t.push([`${c.open_orders} open`, "bg-marigold-100 text-ink-900"]);
  return <span className="flex flex-wrap gap-1">{t.map(([l, cls]) => <span key={l} className={`whitespace-nowrap rounded-full px-2 py-0.5 text-[11px] font-semibold ${cls}`}>{l}</span>)}</span>;
}

export default function Customers() {
  const id = useStoreId();
  const noExport = locked(useStorePlan(id), "exports");
  const [q, setQState] = useState<Q>(DEFAULTS);
  const [search, setSearch] = useState("");
  const [ready, setReady] = useState(false);
  const [data, setData] = useState<CustomerPage | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [openKey, setOpenKey] = useState<string | null>(null);
  const [showFilters, setShowFilters] = useState(false);
  const [exporting, setExporting] = useState(false);
  const { toast, toasts } = useToasts();
  const req = useRef(0);
  const box = useRef<HTMLInputElement>(null);
  useSlashFocus(box, !!openKey);

  useEffect(() => {
    const init = readQ();
    setQState(init); setSearch(init.q);
    if (init.city || init.min || init.max) setShowFilters(true);
    setOpenKey(new URLSearchParams(window.location.search).get("open"));
    setReady(true);
  }, []);

  const setQ = useCallback((patch: Partial<Q>, keepPage = false) => {
    setQState((cur) => ({ ...cur, ...patch, page: keepPage ? (patch.page ?? cur.page) : 1 }));
  }, []);

  const debounced = useDebounce(search);
  useEffect(() => {
    if (ready && debounced !== q.q) setQ({ q: debounced });
  }, [debounced, q.q, setQ, ready]);

  useEffect(() => { if (ready) writeQ(q); }, [q, ready]);

  const load = useCallback(async () => {
    const n = ++req.current;
    setLoading(true);
    try {
      const p = params(q); p.set("page", String(q.page)); p.set("size", String(q.size));
      const d = await call<CustomerPage>(`/store/customers?${p}`, { storeId: id });
      if (n !== req.current) return;
      if (d.items.length === 0 && d.total > 0 && q.page > 1) { setQ({ page: Math.ceil(d.total / q.size) }, true); return; }
      setData(d); setError("");
    } catch (e) { if (n === req.current) setError((e as Error).message); }
    finally { if (n === req.current) setLoading(false); }
  }, [id, q, setQ]);

  useEffect(() => { if (ready) load(); }, [load, ready]);

  function openCustomer(key: string | null) {
    setOpenKey(key);
    const u = new URL(window.location.href);
    if (key) u.searchParams.set("open", key); else u.searchParams.delete("open");
    window.history.replaceState(null, "", u);
  }

  async function exportXlsx() {
    setExporting(true);
    try { await download(`/store/customers/export?${params(q)}`, id, "customers.xlsx"); toast(`Exported ${data?.total ?? ""} customers to Excel`); }
    catch (e) { toast((e as Error).message, "err"); }
    finally { setExporting(false); }
  }

  const items = data?.items ?? [];
  const total = data?.total ?? 0;
  const pages = Math.max(1, Math.ceil(total / q.size));
  const s = data?.summary;
  const chips: Chip[] = [];
  if (q.q) chips.push({ k: "q", label: `“${q.q}”`, clear: () => { setSearch(""); setQ({ q: "" }); } });
  if (q.city) chips.push({ k: "city", label: q.city, clear: () => setQ({ city: "" }) });
  if (q.min || q.max) chips.push({ k: "spent", label: q.min && q.max ? `Spent Rs. ${q.min}–${q.max}` : q.min ? `Spent over Rs. ${q.min}` : `Spent under Rs. ${q.max}`, clear: () => setQ({ min: "", max: "" }) });
  const filterCount = chips.filter((c) => c.k !== "q").length;
  const filtered = chips.length > 0 || q.segment !== "all";
  const clearAll = () => { setSearch(""); setQ({ ...DEFAULTS, segment: q.segment, sort: q.sort, size: q.size }); };
  const idx = items.findIndex((c) => c.key === openKey);

  return (
    <>
      <PageHeader title="Customers" sub={s ? `${s.customers} ${s.customers === 1 ? "customer" : "customers"}, grouped by phone number` : undefined}>
        <Button variant="ghost" busy={exporting} onClick={exportXlsx} disabled={!total || noExport} title={noExport ? "Excel exports are part of the premium plans. See Billing." : undefined}>
          {!exporting && <DownloadIcon />}{exporting ? "Exporting…" : filtered ? `Export ${total} to Excel` : "Export to Excel"}{noExport && <PremiumTag />}
        </Button>
      </PageHeader>

      {s?.customers === 0 && !filtered ? (
        <Panel><Empty icon="users" title="No customers yet" text="Anyone who places an order shows up here, with their order history." /></Panel>
      ) : (
        <>
          <div className="mb-6">
            <StatTiles stats={[
              { label: "Customers", value: s?.customers, icon: "users", tone: "ink", note: s && `${s.new_30d} new in the last 30 days` },
              { label: "Came back", value: s && `${s.repeat_rate}%`, icon: "sparkle", tone: "marigold", note: s && `${s.repeat} ordered more than once` },
              { label: "Average spend", value: s && formatPrice(s.avg_spent), icon: "cash", tone: "leaf", note: "Per customer, cancelled orders left out" },
              { label: "With open orders", value: data?.counts.open, icon: "truck", tone: "magenta", note: "Waiting for delivery" },
            ]} />
          </div>

          <div className="no-scrollbar mb-5 flex items-center gap-1 overflow-x-auto overflow-y-hidden shadow-[inset_0_-1px_0_var(--color-ink-200)]" role="tablist" aria-label="Customer groups">
            {TABS.map((t) => {
              const on = q.segment === t.k;
              const n = data?.counts[t.k];
              return (
                <button key={t.k} role="tab" aria-selected={on} title={t.title} onClick={() => setQ({ segment: t.k })}
                  className={`inline-flex shrink-0 items-center gap-2 border-b-2 px-3.5 py-2.5 text-sm font-semibold transition focus:outline-none focus-visible:bg-ink-50 ${on ? "border-ink-900 text-ink-900" : "border-transparent text-ink-500 hover:text-ink-800"}`}>
                  {t.label}
                  {n != null ? <span className={`tnum rounded-full px-2 py-0.5 text-xs ${on ? "bg-ink-900 text-white" : "bg-ink-100 text-ink-500"}`}>{n}</span> : <Skel className="h-5 w-6 !rounded-full" />}
                </button>
              );
            })}
          </div>

          <div className="mb-3 flex flex-wrap items-center gap-2">
            <SearchBox ref={box} value={search} applied={q.q} onChange={setSearch} onClear={() => { setSearch(""); setQ({ q: "" }); }} placeholder="Search name, phone, email or city" label="Search customers" />
            <FiltersButton open={showFilters} count={filterCount} onClick={() => setShowFilters((v) => !v)} />
            <Dropdown label="Sort customers" hideLabel prefix="Sort:" align="right" highlight={false} className="w-[230px]"
              value={q.sort} onChange={(v) => setQ({ sort: v })} options={SORTS.map(([value, label]) => ({ value, label }))} />
          </div>

          {showFilters && (
            <Panel className="dash-in relative z-20 mb-3 p-4">
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                <Dropdown label="City" value={q.city} onChange={(v) => setQ({ city: v })} options={[{ value: "", label: "All cities" }, ...(data?.cities ?? []).map((c) => ({ value: c, label: c }))]} />
                <div className="lg:col-span-2">
                  <p className="mb-1.5 text-xs font-semibold text-ink-600">Total spent (Rs.)</p>
                  <div className="max-w-sm"><Range a={q.min} b={q.max} type="number" onApply={(min, max) => setQ({ min, max })} labels={["Minimum spent", "Maximum spent"]} placeholders={["Min", "Max"]} /></div>
                </div>
              </div>
            </Panel>
          )}

          <Chips chips={chips} onClearAll={clearAll} />

          {error && (
            <div className="mb-3 flex items-center justify-between gap-3 rounded-xl bg-magenta-100 px-4 py-3 text-sm text-magenta-600" role="alert">
              <span>Couldn&apos;t load customers: {error}</span>
              <button type="button" onClick={load} className="font-semibold underline">Try again</button>
            </div>
          )}

          <Panel className="overflow-hidden">
            {!data && loading ? <ListSkeleton /> : items.length === 0 ? (
              <Empty icon="search" title="No customers match" text={q.q ? `Nothing for “${q.q}” with these filters.` : "Try another tab or loosen the filters."}>
                <Button variant="ghost" onClick={() => { setSearch(""); setQ({ ...DEFAULTS, sort: q.sort, size: q.size }); }}>Clear filters</Button>
              </Empty>
            ) : (
              <div className={`transition-opacity ${loading ? "pointer-events-none opacity-50" : ""}`}>
                <table className="hidden w-full text-sm lg:table">
                  <thead>
                    <tr className="border-b border-ink-100 text-left text-[11px] font-semibold uppercase tracking-wider text-ink-400">
                      <th className="py-3 pl-5 pr-3">Customer</th>
                      <th className="py-3 pr-3">City</th>
                      <th className="py-3 pr-3 text-right">Orders</th>
                      <th className="py-3 pr-3 text-right">Spent</th>
                      <th className="py-3 pr-3 text-right">Avg. order</th>
                      <th className="py-3 pr-3">Last order</th>
                      <th className="py-3 pr-5"><span className="sr-only">Tags</span></th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-ink-100">
                    {items.map((c) => (
                      <tr key={c.key} onClick={() => openCustomer(c.key)} className={`cursor-pointer transition-colors ${openKey === c.key ? "bg-ink-50" : "hover:bg-ink-50/70"}`}>
                        <td className="py-3 pl-5 pr-3">
                          <div className="flex items-center gap-3">
                            <Avatar name={c.name} size={34} />
                            <div className="min-w-0">
                              <button type="button" onClick={(e) => { e.stopPropagation(); openCustomer(c.key); }} className="block max-w-[220px] truncate text-left font-semibold focus:outline-none focus-visible:underline">{c.name}</button>
                              <p className="max-w-[240px] truncate text-xs text-ink-500">{c.phone}{c.email && ` · ${c.email}`}</p>
                            </div>
                          </div>
                        </td>
                        <td className="py-3 pr-3 text-ink-700">{c.city}</td>
                        <td className="tnum py-3 pr-3 text-right font-semibold">{c.live_orders}{c.orders > c.live_orders && <span className="block text-xs font-normal text-ink-400">+{c.orders - c.live_orders} cancelled</span>}</td>
                        <td className="tnum py-3 pr-3 text-right font-display font-bold">{formatPrice(c.spent)}</td>
                        <td className="tnum py-3 pr-3 text-right text-ink-600">{c.live_orders ? formatPrice(avg(c)) : "–"}</td>
                        <td className="py-3 pr-3 text-ink-600" title={day(c.last_order)}>{when(c.last_order)}</td>
                        <td className="py-3 pr-5"><Tags c={c} /></td>
                      </tr>
                    ))}
                  </tbody>
                </table>

                <ul className="divide-y divide-ink-100 lg:hidden">
                  {items.map((c) => (
                    <li key={c.key}>
                      <button type="button" onClick={() => openCustomer(c.key)} className="flex w-full items-start gap-3 px-4 py-3.5 text-left">
                        <Avatar name={c.name} size={38} />
                        <span className="min-w-0 flex-1">
                          <span className="flex items-start justify-between gap-2">
                            <span className="truncate font-semibold">{c.name}</span>
                            <span className="tnum shrink-0 font-display font-bold">{formatPrice(c.spent)}</span>
                          </span>
                          <span className="mt-0.5 block truncate text-xs text-ink-500">{c.city} · {c.live_orders} {c.live_orders === 1 ? "order" : "orders"} · last {when(c.last_order)}</span>
                          <span className="mt-1.5 block"><Tags c={c} /></span>
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {data && total > 0 && (
              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-ink-100 px-5 py-3 text-sm">
                <p className="tnum text-ink-500">Showing <b className="text-ink-900">{(q.page - 1) * q.size + 1}–{Math.min(q.page * q.size, total)}</b> of <b className="text-ink-900">{total}</b></p>
                <div className="flex items-center gap-3">
                  <div className="hidden items-center gap-2 text-ink-500 sm:flex">Per page
                    <Dropdown label="Customers per page" hideLabel size="sm" highlight={false} className="w-[76px]" value={q.size} onChange={(v) => setQ({ size: v })} options={[10, 20, 50, 100].map((n) => ({ value: n, label: String(n) }))} />
                  </div>
                  <Pager page={q.page} pages={pages} go={(page) => { setQ({ page }, true); window.scrollTo({ top: 0, behavior: "smooth" }); }} />
                </div>
              </div>
            )}
          </Panel>
        </>
      )}

      {openKey && <Drawer k={openKey} storeId={id} onClose={() => openCustomer(null)}
        onPrev={idx > 0 ? () => openCustomer(items[idx - 1].key) : undefined}
        onNext={idx >= 0 && idx < items.length - 1 ? () => openCustomer(items[idx + 1].key) : undefined} />}
      {toasts}
    </>
  );
}

/* ------------------------------------------------------------------ customer drawer */
function Drawer({ k, storeId, onClose, onPrev, onNext }: { k: string; storeId: string; onClose: () => void; onPrev?: () => void; onNext?: () => void }) {
  const [d, setD] = useState<CustomerDetail | null>(null);
  const [err, setErr] = useState("");
  const [copied, setCopied] = useState("");
  const c = d?.key === k ? d : null;

  useEffect(() => {
    setErr("");
    call<CustomerDetail>(`/store/customers/${encodeURIComponent(k)}`, { storeId }).then(setD).catch((e) => setErr((e as Error).message));
  }, [k, storeId]);

  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (["INPUT", "TEXTAREA"].includes((e.target as HTMLElement).tagName)) return;
      if (e.key === "Escape") onClose();
      if (e.key === "ArrowUp" || e.key === "k") onPrev?.();
      if (e.key === "ArrowDown" || e.key === "j") onNext?.();
    };
    window.addEventListener("keydown", key);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { window.removeEventListener("keydown", key); document.body.style.overflow = prev; };
  }, [onClose, onPrev, onNext]);

  const copy = (text: string, what: string) => navigator.clipboard?.writeText(text).then(() => { setCopied(what); setTimeout(() => setCopied(""), 1500); });

  return createPortal(
    <div className="fixed inset-0 z-[100]" role="dialog" aria-modal="true" aria-label={c ? c.name : "Customer"}>
      <div className="dialog-fade absolute inset-0 bg-ink-950/40" onClick={onClose} />
      <aside className="drawer-in absolute inset-y-0 right-0 flex w-full max-w-[520px] flex-col bg-white shadow-2xl">
        <header className="flex items-center gap-3 border-b border-ink-100 px-5 py-4">
          {c ? <Avatar name={c.name} size={40} /> : <Skel className="h-10 w-10 !rounded-full" />}
          <div className="min-w-0 flex-1">
            {c ? <h2 className="truncate text-lg font-bold">{c.name}</h2> : <Skel className="h-5 w-36" />}
            {c ? <p className="text-xs text-ink-500">Customer since {day(c.first_order)}</p> : <Skel className="mt-1.5 h-3 w-24" />}
          </div>
          <div className="flex items-center">
            <IconBtn label="Previous customer (↑)" onClick={onPrev} d="M15 18l-6-6 6-6" />
            <IconBtn label="Next customer (↓)" onClick={onNext} d="M9 18l6-6-6-6" />
            <IconBtn label="Close (Esc)" onClick={onClose} d="M6 6l12 12M18 6L6 18" />
          </div>
        </header>

        <div className="flex-1 overflow-y-auto px-5 py-5">
          {err ? <p className="rounded-xl bg-magenta-100 p-4 text-sm text-magenta-600">{err}</p> : !c ? (
            <div className="space-y-3"><Skel className="h-12 w-full" /><Skel className="h-20 w-full" /><Skel className="h-40 w-full" /></div>
          ) : (
            <>
              <div className="grid grid-cols-3 gap-2">
                <a href={`tel:${c.phone}`} className="flex flex-col items-center gap-1 rounded-xl bg-ink-50 py-2.5 text-xs font-semibold text-ink-700 hover:bg-ink-100"><Svg d="M5 4h4l2 5-2.5 1.5a11 11 0 005 5L15 13l5 2v4a2 2 0 01-2 2A16 16 0 013 6a2 2 0 012-2" />Call</a>
                <a href={waLink(c.phone)} target="_blank" rel="noreferrer" className="flex flex-col items-center gap-1 rounded-xl bg-ink-50 py-2.5 text-xs font-semibold text-ink-700 hover:bg-ink-100"><Svg d="M4 20l1.3-3.9A8 8 0 1112 20a8 8 0 01-3.9-1z" />WhatsApp</a>
                <button type="button" onClick={() => copy(c.phone, "phone")} className="flex flex-col items-center gap-1 rounded-xl bg-ink-50 py-2.5 text-xs font-semibold text-ink-700 hover:bg-ink-100"><Svg d="M9 9h10v10H9zM5 15V5h10" />{copied === "phone" ? "Copied" : c.phone}</button>
              </div>
              {c.email && (
                <p className="mt-3 flex items-center justify-between gap-2 text-sm">
                  <a href={`mailto:${c.email}`} className="truncate text-ink-700 underline-offset-2 hover:underline">{c.email}</a>
                  <button type="button" onClick={() => copy(c.email!, "email")} className="shrink-0 rounded-lg px-2 py-1 text-xs font-semibold text-ink-500 hover:bg-ink-100 hover:text-ink-900">{copied === "email" ? "Copied ✓" : "Copy"}</button>
                </p>
              )}

              <dl className="mt-5 grid grid-cols-2 gap-px overflow-hidden rounded-2xl border border-ink-200 bg-ink-200 text-sm">
                {([
                  ["Orders", `${c.live_orders}${c.orders > c.live_orders ? ` (+${c.orders - c.live_orders} cancelled)` : ""}`],
                  ["Total spent", formatPrice(c.spent)],
                  ["Average order", c.live_orders ? formatPrice(avg(c)) : "–"],
                  ["Last order", when(c.last_order)],
                ] as const).map(([l, v]) => (
                  <div key={l} className="bg-white p-3.5"><dt className="text-xs text-ink-500">{l}</dt><dd className="tnum mt-0.5 font-display text-base font-bold">{v}</dd></div>
                ))}
              </dl>
              {Number(c.to_collect) > 0 && <p className="mt-3 rounded-xl bg-marigold-100 px-3.5 py-2.5 text-sm text-ink-900"><b>{formatPrice(c.to_collect)}</b> to collect on {c.open_orders} open {c.open_orders === 1 ? "order" : "orders"}.</p>}

              <section className="mt-6">
                <h3 className="mb-2 text-sm font-semibold">{c.addresses.length > 1 ? "Delivery addresses" : "Delivery address"}</h3>
                <ul className="space-y-1.5">
                  {c.addresses.map((a, i) => (
                    <li key={a} className="flex items-center justify-between gap-2 rounded-xl border border-ink-200 px-3.5 py-2.5 text-sm">
                      <span className="min-w-0 text-ink-800">{a}{i === 0 && c.addresses.length > 1 && <span className="ml-2 text-xs text-ink-400">latest</span>}</span>
                      <button type="button" onClick={() => copy(`${c.name}\n${a}\n${c.phone}`, a)} className="shrink-0 rounded-lg px-2 py-1 text-xs font-semibold text-ink-500 hover:bg-ink-100 hover:text-ink-900">{copied === a ? "Copied ✓" : "Copy"}</button>
                    </li>
                  ))}
                </ul>
              </section>

              {c.top_products.length > 0 && (
                <section className="mt-6">
                  <h3 className="mb-2 text-sm font-semibold">Buys most</h3>
                  <ul className="divide-y divide-ink-100 rounded-2xl border border-ink-200">
                    {c.top_products.map((p) => (
                      <li key={p.product_title} className="flex items-center gap-3 p-3 text-sm">
                        <span className="h-10 w-10 shrink-0 overflow-hidden rounded-lg bg-ink-100">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          {p.image && <img src={mediaUrl(p.image)} alt="" className="h-full w-full object-cover" />}
                        </span>
                        <span className="min-w-0 flex-1 truncate font-medium">{p.product_title}</span>
                        <span className="tnum text-right"><span className="block font-semibold">{p.qty} bought</span><span className="block text-xs text-ink-400">{formatPrice(p.spent)}</span></span>
                      </li>
                    ))}
                  </ul>
                </section>
              )}

              <section className="mt-6">
                <h3 className="mb-2 text-sm font-semibold">Orders ({c.orders_list.length})</h3>
                <ul className="space-y-1.5">
                  {c.orders_list.map((o) => (
                    <li key={o.id}>
                      <a href={dash(`/store/${storeId}/orders?open=${o.id}`)} className="flex items-center gap-3 rounded-xl border border-ink-200 px-3.5 py-2.5 text-sm transition hover:border-ink-400">
                        <span className="min-w-0 flex-1 truncate"><span className="font-semibold">#{o.number}</span> <span className="text-ink-500">· {day(o.created_at)} · {o.items.reduce((a, i) => a + i.quantity, 0)} items</span></span>
                        <StatusPill s={o.status} />
                        <span className="tnum w-24 text-right font-semibold">{formatPrice(o.total)}</span>
                      </a>
                    </li>
                  ))}
                </ul>
              </section>
            </>
          )}
        </div>
      </aside>
    </div>,
    document.body,
  );
}

const Svg = ({ d }: { d: string }) => <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d={d} /></svg>;

function IconBtn({ label, onClick, d }: { label: string; onClick?: () => void; d: string }) {
  return (
    <button type="button" onClick={onClick} disabled={!onClick} aria-label={label} title={label}
      className="grid h-9 w-9 place-items-center rounded-lg text-ink-500 transition hover:bg-ink-100 hover:text-ink-900 disabled:opacity-30 disabled:hover:bg-transparent focus:outline-none focus-visible:ring-4 focus-visible:ring-marigold-500/25">
      <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d={d} /></svg>
    </button>
  );
}

function ListSkeleton() {
  return (
    <div role="status" aria-label="Loading customers" className="divide-y divide-ink-100">
      {Array.from({ length: 7 }, (_, i) => (
        <div key={i} className="flex items-center gap-4 px-5 py-4">
          <Skel className="h-9 w-9 !rounded-full" /><div className="flex-1"><Skel className="h-3.5 w-40" /><Skel className="mt-2 h-3 w-28" /></div>
          <Skel className="hidden h-3.5 w-20 md:block" /><Skel className="h-4 w-20" /><Skel className="hidden h-3.5 w-16 sm:block" />
        </div>
      ))}
    </div>
  );
}
