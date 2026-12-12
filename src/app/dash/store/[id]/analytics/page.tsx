"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useStoreId } from "@/components/StoreShell";
import Dropdown from "@/components/Select";
import { DownloadIcon, Range, STATUS, useToasts } from "@/components/list";
import { Button, Empty, PageHeader, Panel, Skel, SkelChart, SkelTiles, StatTiles } from "@/components/ui";
import { Analytics, AnalyticsPoint, OrderStatus, formatPrice, mediaUrl } from "@/lib/api";
import { call, download } from "@/lib/client";
import { PremiumTag } from "@/components/PlanSummary";
import Locations from "@/components/analytics/Locations";
import { locked, useStorePlan } from "@/lib/plans";

/* ------------------------------------------------------------------ range in the URL */
const PRESETS = [
  ["1", "Today"], ["7", "Last 7 days"], ["30", "Last 30 days"], ["90", "Last 90 days"],
  ["month", "This month"], ["last_month", "Last month"], ["year", "This year"], ["custom", "Custom dates…"],
]  as const;
// ranges that always reach further back than 30 days (custom dates are checked by the server)
const OLDER = new Set<string>(["90", "last_month", "year"]);
type Preset = (typeof PRESETS)[number][0];
type R = { range: Preset; from: string; to: string; compare: boolean };
const DEFAULT: R = { range: "30", from: "", to: "", compare: true };

const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
function query(r: R): string | null {
  const t = new Date();
  const p = new URLSearchParams();
  if (r.range === "month") { p.set("date_from", iso(new Date(t.getFullYear(), t.getMonth(), 1))); p.set("date_to", iso(t)); }
  else if (r.range === "last_month") { p.set("date_from", iso(new Date(t.getFullYear(), t.getMonth() - 1, 1))); p.set("date_to", iso(new Date(t.getFullYear(), t.getMonth(), 0))); }
  else if (r.range === "year") { p.set("date_from", iso(new Date(t.getFullYear(), 0, 1))); p.set("date_to", iso(t)); }
  else if (r.range === "custom") { if (!r.from || !r.to) return null; p.set("date_from", r.from); p.set("date_to", r.to); }
  else p.set("days", r.range);
  return p.toString();
}
function readR(): R {
  const u = new URLSearchParams(window.location.search);
  const range = (PRESETS.find(([v]) => v === u.get("range"))?.[0] ?? DEFAULT.range) as Preset;
  return { range, from: u.get("from") ?? "", to: u.get("to") ?? "", compare: u.get("compare") !== "0" };
}
function writeR(r: R) {
  const u = new URLSearchParams();
  if (r.range !== DEFAULT.range) u.set("range", r.range);
  if (r.range === "custom") { if (r.from) u.set("from", r.from); if (r.to) u.set("to", r.to); }
  if (!r.compare) u.set("compare", "0");
  const s = u.toString();
  window.history.replaceState(null, "", `${window.location.pathname}${s ? `?${s}` : ""}`);
}

/* ------------------------------------------------------------------ formatting */
const short = (s: string) => new Date(`${s}T00:00`).toLocaleDateString("en-GB", { day: "numeric", month: "short" });
const span = (a: string, b: string) => (a === b ? short(a) : `${short(a)} – ${short(b)}`);
const trim = (n: number) => String(Math.round(n * 10) / 10);
const compact = (n: number) => (n >= 1e7 ? `${trim(n / 1e7)}Cr` : n >= 1e5 ? `${trim(n / 1e5)}L` : n >= 1000 ? `${trim(n / 1000)}k` : String(Math.round(n)));
/** Whole rupees for headline numbers, where paise only add width. */
const rupees = (n: number) => `Rs. ${Math.round(n).toLocaleString("en-IN")}`;
const pct = (a: number, b: number) => (b ? Math.round((a / b) * 1000) / 10 : 0);

type Metric = "sales" | "orders" | "visitors" | "avg_order";
const METRICS: { key: Metric; label: string; money?: boolean }[] = [
  { key: "sales", label: "Sales", money: true }, { key: "orders", label: "Orders" },
  { key: "avg_order", label: "Average order", money: true }, { key: "visitors", label: "Visitors" },
];
const valueOf = (p: AnalyticsPoint, m: Metric) => (m === "avg_order" ? (p.orders ? p.sales / p.orders : 0) : p[m]);

function Delta({ v, prev }: { v: number | null; prev: string }) {
  if (v === null) return <span className="text-ink-400">No data for {prev}</span>;
  const up = v >= 0;
  return (
    <span title={`Compared with ${prev}`}>
      <span className={`font-semibold ${v === 0 ? "text-ink-500" : up ? "text-leaf-600" : "text-magenta-600"}`}>{v === 0 ? "No change" : `${up ? "↑" : "↓"} ${Math.abs(v)}%`}</span>
      <span className="text-ink-400"> vs {prev}</span>
    </span>
  );
}

/* ------------------------------------------------------------------ page */
export default function AnalyticsPage() {
  const id = useStoreId();
  const [r, setRState] = useState<R>(DEFAULT);
  const [ready, setReady] = useState(false);
  const [a, setA] = useState<Analytics | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [metric, setMetric] = useState<Metric>("sales");
  const [exporting, setExporting] = useState(false);
  const { toast, toasts } = useToasts();
  const req = useRef(0);
  const plan = useStorePlan(id);
  const noHistory = locked(plan, "analytics_full"), noExport = locked(plan, "exports");
  // a saved link or URL may point at a range the plan no longer covers
  useEffect(() => { if (noHistory && OLDER.has(r.range)) setRState((cur) => ({ ...cur, range: DEFAULT.range })); }, [noHistory, r.range]);

  useEffect(() => { setRState(readR()); setReady(true); }, []);
  useEffect(() => { if (ready) writeR(r); }, [r, ready]);
  const setR = (patch: Partial<R>) => setRState((cur) => ({ ...cur, ...patch }));

  const qs = query(r);
  const load = useCallback(async () => {
    if (!qs) return;
    const n = ++req.current;
    setLoading(true);
    try {
      const d = await call<Analytics>(`/store/analytics?${qs}`, { storeId: id });
      if (n === req.current) { setA(d); setError(""); }
    } catch (e) { if (n === req.current) setError((e as Error).message); }
    finally { if (n === req.current) setLoading(false); }
  }, [id, qs]);
  useEffect(() => { if (ready) load(); }, [load, ready]);

  async function exportXlsx() {
    if (!qs) return;
    setExporting(true);
    try { await download(`/store/analytics/export?${qs}`, id, "analytics.xlsx"); toast("Analytics exported to Excel"); }
    catch (e) { toast((e as Error).message, "err"); }
    finally { setExporting(false); }
  }

  const prev = a ? span(a.prev_from, a.prev_to) : "";
  const forbidden = error.includes("Insufficient") || error.includes("permission");
  const empty = a && a.orders + a.visitors === 0;

  return (
    <>
      <PageHeader title="Analytics" sub={a ? `${span(a.from, a.to)}${a.days > 1 ? ` · ${a.days} days` : ""}` : undefined}>
        <div className="flex flex-wrap items-center gap-2">
          <Dropdown label="Time range" hideLabel align="right" highlight={false} className="w-[190px]"
            value={r.range} onChange={(v) => setR({ range: v as Preset })} options={PRESETS.map(([value, label]) => noHistory && OLDER.has(value)
              ? { value, label: `${label} · premium`, hint: "Upgrade under Billing", disabled: true }
              : { value, label, hint: noHistory && value === "custom" ? "Within the last 30 days" : undefined })} />
          <Button variant="ghost" busy={exporting} onClick={exportXlsx} disabled={!a || !qs || noExport} title={noExport ? "Excel exports are part of the premium plans. See Billing." : undefined}>{!exporting && <DownloadIcon />}{exporting ? "Exporting…" : "Export"}{noExport && <PremiumTag />}</Button>
        </div>
      </PageHeader>

      {r.range === "custom" && (
        <Panel className="dash-in relative z-20 mb-5 flex flex-wrap items-end gap-3 p-4">
          <div className="w-full max-w-sm">
            <p className="mb-1.5 text-xs font-semibold text-ink-600">Between</p>
            <Range a={r.from} b={r.to} type="date" onApply={(from, to) => setR({ from, to })} labels={["From date", "To date"]} />
          </div>
          {!qs && <p className="pb-2.5 text-sm text-ink-500">Pick both dates to see the numbers.</p>}
        </Panel>
      )}

      {error && (
        <div className="mb-5 flex items-center justify-between gap-3 rounded-xl bg-magenta-100 px-4 py-3 text-sm text-magenta-600" role="alert">
          <span>{forbidden ? "Analytics are only visible to owners and managers." : `Couldn't load analytics: ${error}`}</span>
          {!forbidden && <button type="button" onClick={load} className="font-semibold underline">Try again</button>}
        </div>
      )}

      {!a ? (!error && <Loading />) : (
        <div className={`space-y-5 transition-opacity ${loading ? "pointer-events-none opacity-60" : ""}`} aria-busy={loading}>
          <StatTiles cols={5} stats={[
            { label: "Sales", value: rupees(a.sales), icon: "cash", tone: "leaf", note: <Delta v={a.delta.sales} prev={prev} /> },
            { label: "Orders", value: a.orders, icon: "receipt", tone: "marigold", note: <Delta v={a.delta.orders} prev={prev} /> },
            { label: "Average order", value: rupees(a.avg_order), icon: "bag", tone: "ink", note: <Delta v={a.delta.avg_order} prev={prev} /> },
            { label: "Visitors", value: a.visitors, icon: "users", tone: "magenta", note: <Delta v={a.delta.visitors} prev={prev} /> },
            { label: "Visitors who ordered", value: a.conversion === null ? "–" : `${a.conversion}%`, icon: "percent", tone: "ink", note: a.conversion === null ? "No visits yet" : <Delta v={a.delta.conversion} prev={prev} /> },
          ]} />

          <Panel className="p-5 sm:p-6">
            <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
              <div role="tablist" aria-label="Chart metric" className="flex flex-wrap gap-1 rounded-xl bg-ink-100 p-1">
                {METRICS.map((m) => (
                  <button key={m.key} role="tab" aria-selected={metric === m.key} onClick={() => setMetric(m.key)}
                    className={`rounded-lg px-3 py-1.5 text-sm font-semibold transition focus:outline-none focus-visible:ring-2 focus-visible:ring-marigold-500 ${metric === m.key ? "bg-white text-ink-900 shadow-sm" : "text-ink-500 hover:text-ink-800"}`}>{m.label}</button>
                ))}
              </div>
              <label className="flex cursor-pointer items-center gap-2 text-sm text-ink-600">
                <input type="checkbox" checked={r.compare} onChange={(e) => setR({ compare: e.target.checked })} className="h-4 w-4 accent-ink-900" />
                Compare with {prev}
              </label>
            </div>
            {empty ? <Empty icon="chart" title="Nothing in this period" text="Pick a longer range, or share your shop link to get visits and orders." />
              : <Trend a={a} metric={metric} compare={r.compare} />}
          </Panel>

          <div className="grid gap-5 lg:grid-cols-2">
            <Panel className="p-5 sm:p-6">
              <h2 className="text-base font-bold">From visit to order</h2>
              <Funnel f={a.funnel} />
            </Panel>
            <Panel className="p-5 sm:p-6">
              <h2 className="text-base font-bold">Orders by status</h2>
              <StatusBreakdown a={a} />
            </Panel>
          </div>

          <Panel className="overflow-hidden">
            <div className="flex items-center justify-between px-5 pb-2 pt-5 sm:px-6"><h2 className="text-base font-bold">Best sellers</h2><p className="tnum text-sm text-ink-500">{a.units} units sold</p></div>
            <BestSellers a={a} />
          </Panel>

          <div className="grid gap-5 lg:grid-cols-[1.6fr_1fr]">
            <Panel className="p-5 sm:p-6">
              <h2 className="text-base font-bold">When orders come in</h2>
              <Heatmap cells={a.heatmap} />
            </Panel>
            <Panel className="p-5 sm:p-6">
              <h2 className="text-base font-bold">Customers</h2>
              <NewReturning c={a.customers} />
            </Panel>
          </div>

          {plan && <Locations storeId={id} qs={qs} locked={noHistory} />}

          <div className="grid gap-5 lg:grid-cols-2">
            <Panel className="p-5 sm:p-6">
              <h2 className="mb-3 text-base font-bold">Sales by city</h2>
              <Bars rows={a.top_cities.map((c) => ({ k: c.city, v: c.sales, sub: `${c.orders} ${c.orders === 1 ? "order" : "orders"}` }))} format={formatPrice} />
            </Panel>
            <Panel className="p-5 sm:p-6">
              <h2 className="mb-3 text-base font-bold">Most viewed products</h2>
              <Bars rows={a.top_pages.map((p) => ({ k: decodeURIComponent(p.path.replace("/products/", "")).replace(/-/g, " "), v: p.visitors }))} format={(n) => `${n} ${n === 1 ? "visitor" : "visitors"}`} capitalize />
            </Panel>
          </div>
        </div>
      )}
      {toasts}
    </>
  );
}

/* ------------------------------------------------------------------ trend chart */
function Trend({ a, metric, compare }: { a: Analytics; metric: Metric; compare: boolean }) {
  const [hover, setHover] = useState<number | null>(null);
  const box = useRef<SVGSVGElement>(null);
  const m = METRICS.find((x) => x.key === metric)!;
  const fmt = (n: number) => (m.money ? formatPrice(n) : Math.round(n).toLocaleString("en-IN"));
  const cur = a.series.map((p) => valueOf(p, metric));
  const prv = a.series_prev.map((p) => valueOf(p, metric)).slice(-cur.length);
  const max = Math.max(...cur, ...(compare ? prv : []), 1);
  // Four gridlines with a round step (1, 2, 2.5 or 5 × 10ⁿ), so labels read 5k, 10k, 15k, 20k rather than 6.3k, 13k.
  const nice = useMemo(() => { const raw = max / 4; const p = 10 ** Math.floor(Math.log10(raw)); return 4 * [1, 2, 2.5, 5, 10].find((x) => x * p >= raw)! * p; }, [max]);
  const W = 960, H = 280, L = 52, R = 12, T = 12, B = 30;
  const n = cur.length;
  const x = (i: number) => L + (n === 1 ? (W - L - R) / 2 : (i * (W - L - R)) / (n - 1));
  const y = (v: number) => T + (H - T - B) * (1 - v / nice);
  const path = (vals: number[]) => vals.map((v, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join("");
  const label = (s: string) => (a.bucket === "week" ? `Week of ${short(s)}` : new Date(`${s}T00:00`).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" }));
  const ticks = Math.min(n, 7);
  const tickIdx = Array.from(new Set(Array.from({ length: ticks }, (_, k) => Math.round((k * (n - 1)) / Math.max(ticks - 1, 1)))));

  function move(e: React.PointerEvent) {
    const r = box.current!.getBoundingClientRect();
    const px = ((e.clientX - r.left) / r.width) * W;
    setHover(Math.max(0, Math.min(n - 1, Math.round(((px - L) / (W - L - R)) * (n - 1)))));
  }
  const total = cur.reduce((s, v) => s + v, 0);
  const prevTotal = prv.reduce((s, v) => s + v, 0);

  return (
    <div className="relative">
      <div className="mb-3 flex flex-wrap items-baseline gap-x-4 gap-y-1">
        <p className="tnum text-2xl font-bold">{metric === "avg_order" ? formatPrice(a.avg_order) : metric === "visitors" ? a.visitors.toLocaleString("en-IN") : fmt(total)}</p>
        {compare && <p className="tnum text-sm text-ink-500">{metric === "avg_order" ? formatPrice(a.previous.avg_order) : metric === "visitors" ? a.previous.visitors : fmt(prevTotal)} in the previous period</p>}
      </div>
      <svg ref={box} viewBox={`0 0 ${W} ${H}`} className="w-full touch-none select-none" role="img" aria-label={`${m.label} per ${a.bucket}`}
        onPointerMove={move} onPointerLeave={() => setHover(null)}>
        {[0, 0.25, 0.5, 0.75, 1].map((t) => (
          <g key={t}>
            <line x1={L} x2={W - R} y1={y(nice * t)} y2={y(nice * t)} stroke="#ecedf4" />
            <text x={L - 10} y={y(nice * t) + 4} textAnchor="end" fontSize="11" fill="#8a8eb0">{m.money ? compact(nice * t) : trim(nice * t)}</text>
          </g>
        ))}
        {tickIdx.map((i) => <text key={i} x={x(i)} y={H - 8} textAnchor={i === 0 ? "start" : i === n - 1 ? "end" : "middle"} fontSize="11" fill="#6a6f96">{short(a.series[i].date)}</text>)}
        <path d={`${path(cur)}L${x(n - 1)},${y(0)}L${x(0)},${y(0)}Z`} fill="#14183a" opacity="0.06" />
        {compare && prv.length === n && <path d={path(prv)} fill="none" stroke="#b4b7d0" strokeWidth="2" strokeDasharray="5 5" />}
        <path d={path(cur)} fill="none" stroke="#14183a" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" />
        {n <= 31 && cur.map((v, i) => <circle key={i} cx={x(i)} cy={y(v)} r="2.5" fill="#14183a" />)}
        {hover !== null && (
          <g>
            <line x1={x(hover)} x2={x(hover)} y1={T} y2={H - B} stroke="#14183a" strokeOpacity="0.25" />
            {compare && prv[hover] !== undefined && <circle cx={x(hover)} cy={y(prv[hover])} r="4" fill="#fff" stroke="#b4b7d0" strokeWidth="2" />}
            <circle cx={x(hover)} cy={y(cur[hover])} r="5" fill="#F2A900" stroke="#fff" strokeWidth="2" />
          </g>
        )}
      </svg>
      {hover !== null && (
        <div className="pointer-events-none absolute top-12 z-10 min-w-44 rounded-xl bg-ink-900 px-3.5 py-2.5 text-xs text-white shadow-xl"
          style={{ left: `${(x(hover) / W) * 100}%`, transform: `translateX(${x(hover) > W * 0.7 ? "calc(-100% - 12px)" : "12px"})` }}>
          <p className="font-semibold">{label(a.series[hover].date)}</p>
          <p className="tnum mt-1 flex justify-between gap-4"><span className="text-ink-300">{m.label}</span><b>{fmt(cur[hover])}</b></p>
          {compare && a.series_prev[hover] && <p className="tnum flex justify-between gap-4 text-ink-300"><span>{label(a.series_prev[hover].date)}</span><span>{fmt(prv[hover])}</span></p>}
        </div>
      )}
      {compare && (
        <div className="mt-2 flex gap-4 text-xs text-ink-500">
          <span className="flex items-center gap-1.5"><span className="h-0.5 w-4 rounded bg-ink-900" />{span(a.from, a.to)}</span>
          <span className="flex items-center gap-1.5"><span className="w-4 border-t-2 border-dashed border-ink-300" />{span(a.prev_from, a.prev_to)}</span>
        </div>
      )}
      <table className="sr-only"><caption>{m.label} per {a.bucket}</caption><tbody>{a.series.map((p, i) => <tr key={p.date}><th>{p.date}</th><td>{fmt(cur[i])}</td></tr>)}</tbody></table>
    </div>
  );
}

/* ------------------------------------------------------------------ panels */
function Funnel({ f }: { f: Analytics["funnel"] }) {
  const steps = [
    { label: "Visited your shop", n: f.visitors },
    { label: "Opened a product", n: f.product_viewers },
    { label: "Placed an order", n: f.orders },
  ];
  if (!f.visitors && !f.orders) return <p className="py-10 text-center text-sm text-ink-500">No visits in this period.</p>;
  const top = Math.max(f.visitors, f.orders, 1);
  return (
    <ol className="mt-4 space-y-4">
      {steps.map((s, i) => (
        <li key={s.label}>
          <div className="flex items-baseline justify-between gap-3 text-sm">
            <span className="font-medium text-ink-700">{s.label}</span>
            <span className="tnum"><b className="text-ink-900">{s.n.toLocaleString("en-IN")}</b>{i > 0 && <span className="ml-2 text-xs text-ink-500">{pct(s.n, steps[i - 1].n)}% of previous step</span>}</span>
          </div>
          <div className="mt-1.5 h-2.5 rounded-full bg-ink-100"><div className="h-full rounded-full bg-ink-900" style={{ width: `${Math.max((s.n / top) * 100, s.n ? 1.5 : 0)}%`, opacity: 1 - i * 0.22 }} /></div>
        </li>
      ))}
    </ol>
  );
}

const STATUS_ORDER: OrderStatus[] = ["pending", "confirmed", "out_for_delivery", "delivered", "cancelled"];
const STATUS_HEX: Record<OrderStatus, string> = { pending: "#f2a900", confirmed: "#0ea5e9", out_for_delivery: "#8b5cf6", delivered: "#1f7a4d", cancelled: "#b4b7d0" };
function StatusBreakdown({ a }: { a: Analytics }) {
  const total = Object.values(a.status).reduce((x, y) => x + y, 0);
  if (!total) return <p className="py-10 text-center text-sm text-ink-500">No orders in this period.</p>;
  const rows = STATUS_ORDER.filter((s) => a.status[s]);
  return (
    <>
      <div className="mt-4 flex h-2.5 gap-0.5 overflow-hidden rounded-full" role="img" aria-label="Orders by status">
        {rows.map((s) => <div key={s} style={{ width: `${(a.status[s] / total) * 100}%`, background: STATUS_HEX[s] }} />)}
      </div>
      <ul className="mt-4 grid grid-cols-2 gap-x-6 gap-y-2 text-sm">
        {rows.map((s) => (
          <li key={s} className="flex items-center justify-between gap-2">
            <span className="flex items-center gap-2 text-ink-700"><span className="h-2 w-2 rounded-full" style={{ background: STATUS_HEX[s] }} />{STATUS[s].label}</span>
            <span className="tnum"><b>{a.status[s]}</b> <span className="text-xs text-ink-400">{pct(a.status[s], total)}%</span></span>
          </li>
        ))}
      </ul>
      <dl className="mt-5 grid grid-cols-2 gap-3 border-t border-ink-100 pt-4 text-sm">
        <div><dt className="text-xs text-ink-500">Cash collected</dt><dd className="tnum font-bold text-leaf-600">{formatPrice(a.collected)}</dd></div>
        <div><dt className="text-xs text-ink-500">Still to collect</dt><dd className="tnum font-bold">{formatPrice(a.to_collect)}</dd></div>
      </dl>
    </>
  );
}

function BestSellers({ a }: { a: Analytics }) {
  if (!a.top_products.length) return <p className="px-6 pb-10 pt-6 text-center text-sm text-ink-500">No sales in this period.</p>;
  const total = a.sales || 1;
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[560px] text-sm">
        <thead><tr className="border-y border-ink-100 text-left text-[11px] font-semibold uppercase tracking-wider text-ink-400">
          <th className="py-2.5 pl-5 pr-3 sm:pl-6">Product</th><th className="py-2.5 pr-3 text-right">Units</th><th className="py-2.5 pr-3 text-right">Orders</th><th className="py-2.5 pr-3 text-right">Revenue</th><th className="w-40 py-2.5 pr-5 sm:pr-6">Share of sales</th>
        </tr></thead>
        <tbody className="divide-y divide-ink-100">
          {a.top_products.map((p, i) => (
            <tr key={p.title}>
              <td className="py-2.5 pl-5 pr-3 sm:pl-6">
                <div className="flex items-center gap-3">
                  <span className="tnum w-4 text-xs text-ink-400">{i + 1}</span>
                  <span className="h-9 w-9 shrink-0 overflow-hidden rounded-lg bg-ink-100">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    {p.image && <img src={mediaUrl(p.image)} alt="" className="h-full w-full object-cover" />}
                  </span>
                  <span className="truncate font-medium">{p.title}</span>
                </div>
              </td>
              <td className="tnum py-2.5 pr-3 text-right">{p.units}</td>
              <td className="tnum py-2.5 pr-3 text-right text-ink-600">{p.orders}</td>
              <td className="tnum py-2.5 pr-3 text-right font-semibold">{formatPrice(p.revenue)}</td>
              <td className="py-2.5 pr-5 sm:pr-6">
                <div className="flex items-center gap-2"><div className="h-1.5 flex-1 rounded-full bg-ink-100"><div className="h-full rounded-full bg-ink-900" style={{ width: `${(p.revenue / total) * 100}%` }} /></div><span className="tnum w-10 text-right text-xs text-ink-500">{pct(p.revenue, total)}%</span></div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const hourLabel = (h: number) => `${h % 12 || 12} ${h < 12 ? "AM" : "PM"}`;
function Heatmap({ cells }: { cells: Analytics["heatmap"] }) {
  const grid = Array.from({ length: 7 }, () => Array<number>(24).fill(0));
  for (const c of cells) grid[c.dow][c.hour] += c.orders;
  const max = Math.max(...grid.flat(), 0);
  if (!max) return <p className="py-10 text-center text-sm text-ink-500">No orders in this period.</p>;
  let best = { d: 0, h: 0, n: 0 };
  grid.forEach((row, d) => row.forEach((n, h) => { if (n > best.n) best = { d, h, n }; }));
  const byDay = grid.map((r) => r.reduce((s, v) => s + v, 0));
  const busiestDay = byDay.indexOf(Math.max(...byDay));
  return (
    <>
      <p className="mt-1 text-sm text-ink-500">Busiest: <b className="text-ink-900">{DAYS[best.d]} {hourLabel(best.h)}–{hourLabel((best.h + 1) % 24)}</b> · Best day: <b className="text-ink-900">{DAYS[busiestDay]}</b></p>
      <div className="mt-4 overflow-x-auto">
        <div className="min-w-[520px]" role="table" aria-label="Orders by weekday and hour">
          <div role="row" className="grid grid-cols-[34px_repeat(24,minmax(0,1fr))] gap-[3px]">
            <span role="columnheader" />
            {Array.from({ length: 24 }, (_, h) => (
              <span key={h} role="columnheader" className="relative h-4 text-[10px] text-ink-400">{h % 6 === 0 && <span className="absolute left-0 whitespace-nowrap">{hourLabel(h)}</span>}</span>
            ))}
          </div>
          {grid.map((row, d) => (
            <div key={d} role="row" className="mt-[3px] grid grid-cols-[34px_repeat(24,minmax(0,1fr))] gap-[3px]">
              <span role="rowheader" className="text-[11px] font-medium leading-5 text-ink-500">{DAYS[d]}</span>
              {row.map((n, h) => (
                <span key={h} role="cell" title={`${DAYS[d]} ${hourLabel(h)}: ${n} ${n === 1 ? "order" : "orders"}`} className="h-5 rounded-[4px]"
                  style={{ background: n ? `rgba(20,24,58,${0.18 + (n / max) * 0.82})` : "#ecedf4" }}><span className="sr-only">{n}</span></span>
              ))}
            </div>
          ))}
          <div className="mt-3 flex items-center justify-end gap-1.5 text-[11px] text-ink-400">
            Fewer<span className="h-3 w-3 rounded-[3px] bg-ink-100" />{[0.35, 0.6, 1].map((o) => <span key={o} className="h-3 w-3 rounded-[3px]" style={{ background: `rgba(20,24,58,${o})` }} />)}More
          </div>
        </div>
      </div>
    </>
  );
}

function NewReturning({ c }: { c: Analytics["customers"] }) {
  const total = c.new + c.returning;
  if (!total) return <p className="py-10 text-center text-sm text-ink-500">No buyers in this period.</p>;
  return (
    <>
      <p className="tnum mt-1 text-sm text-ink-500">{total} {total === 1 ? "person" : "people"} ordered</p>
      <div className="mt-4 flex h-2.5 gap-0.5 overflow-hidden rounded-full">
        <div className="bg-ink-900" style={{ width: `${(c.returning / total) * 100}%` }} />
        <div className="bg-marigold-500" style={{ width: `${(c.new / total) * 100}%` }} />
      </div>
      <dl className="mt-4 space-y-3 text-sm">
        <div className="flex items-center justify-between"><dt className="flex items-center gap-2"><span className="h-2 w-2 rounded-full bg-ink-900" />Returning</dt><dd className="tnum"><b>{c.returning}</b> <span className="text-xs text-ink-400">{pct(c.returning, total)}%</span></dd></div>
        <div className="flex items-center justify-between"><dt className="flex items-center gap-2"><span className="h-2 w-2 rounded-full bg-marigold-500" />First order</dt><dd className="tnum"><b>{c.new}</b> <span className="text-xs text-ink-400">{pct(c.new, total)}%</span></dd></div>
      </dl>
      <p className="mt-4 border-t border-ink-100 pt-3 text-xs text-ink-500">Returning means they had ordered before this period.</p>
    </>
  );
}

function Bars({ rows, format, capitalize }: { rows: { k: string; v: number; sub?: string }[]; format: (n: number) => string; capitalize?: boolean }) {
  if (!rows.length) return <p className="py-8 text-center text-sm text-ink-500">Nothing in this period.</p>;
  const max = Math.max(...rows.map((r) => r.v), 1);
  return (
    <ul className="space-y-3">
      {rows.map((r) => (
        <li key={r.k}>
          <div className="flex justify-between gap-3 text-sm"><span className={`truncate font-medium ${capitalize ? "capitalize" : ""}`}>{r.k}</span><span className="tnum shrink-0 font-semibold">{format(r.v)}</span></div>
          <div className="mt-1 h-1.5 rounded-full bg-ink-100"><div className="h-full rounded-full bg-ink-900" style={{ width: `${(r.v / max) * 100}%` }} /></div>
          {r.sub && <p className="mt-0.5 text-xs text-ink-500">{r.sub}</p>}
        </li>
      ))}
    </ul>
  );
}

function Loading() {
  return (
    <div className="space-y-5" aria-busy="true" aria-label="Loading analytics">
      <SkelTiles n={5} />
      <Panel className="p-5 sm:p-6"><Skel className="h-8 w-80 !rounded-xl" /><div className="mt-6"><SkelChart height="h-64" /></div></Panel>
      <div className="grid gap-5 lg:grid-cols-2">{[0, 1].map((k) => (
        <Panel key={k} className="p-5 sm:p-6"><Skel className="h-5 w-36" /><div className="mt-5 space-y-4">{[0, 1, 2].map((i) => <div key={i}><div className="flex justify-between"><Skel className="h-3 w-1/2" /><Skel className="h-3 w-14" /></div><Skel className="mt-2 h-2" style={{ width: `${90 - i * 22}%` }} /></div>)}</div></Panel>
      ))}</div>
    </div>
  );
}
