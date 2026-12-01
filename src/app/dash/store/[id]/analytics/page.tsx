"use client";
import { useState } from "react";
import { useStoreId } from "@/components/StoreShell";
import { ErrorText, PageHeader, Panel } from "@/components/ui";
import { Analytics, formatPrice } from "@/lib/api";
import { call, useLoad } from "@/lib/client";

type Metric = "sales" | "orders" | "visitors";
const metrics: { key: Metric; label: string }[] = [{ key: "sales", label: "Sales" }, { key: "orders", label: "Orders" }, { key: "visitors", label: "Visitors" }];
const ranges = [7, 30, 90];
const statusLabel: Record<string, string> = { pending: "New", confirmed: "Confirmed", out_for_delivery: "Out for delivery", delivered: "Delivered", cancelled: "Cancelled" };
const statusColor: Record<string, string> = { pending: "#F2A900", confirmed: "#6a6f96", out_for_delivery: "#2d3370", delivered: "#1f7a4d", cancelled: "#b8145a" };
const compact = (n: number) => (n >= 100000 ? `${(n / 100000).toFixed(1)}L` : n >= 1000 ? `${(n / 1000).toFixed(n >= 10000 ? 0 : 1)}k` : String(Math.round(n)));

function Delta({ v }: { v: number | null }) {
  if (v === null) return <span className="text-xs text-ink-400">no earlier data</span>;
  return <span className={`text-xs font-semibold ${v >= 0 ? "text-leaf-600" : "text-magenta-600"}`}>{v >= 0 ? "▲" : "▼"} {Math.abs(v)}% <span className="font-normal text-ink-400">vs previous period</span></span>;
}

function Bars({ data, metric }: { data: Analytics["series"]; metric: Metric }) {
  const [hover, setHover] = useState<number | null>(null);
  const vals = data.map((d) => d[metric]);
  const max = Math.max(...vals, 1);
  const nice = metric === "sales" ? Math.ceil(max / 1000) * 1000 || 1000 : Math.max(Math.ceil(max / 4) * 4, 4);
  const W = 900, H = 260, L = 48, B = 28, T = 10, bw = (W - L) / data.length;
  const fmt = (n: number) => (metric === "sales" ? formatPrice(n) : String(n));
  const h = hover !== null ? data[hover] : null;
  return (
    <div className="relative">
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label={`${metrics.find((m) => m.key === metric)?.label} per day`}>
        {[0, 0.25, 0.5, 0.75, 1].map((t) => {
          const y = T + (H - B - T) * (1 - t);
          return <g key={t}><line x1={L} x2={W} y1={y} y2={y} stroke="#ecedf4" /><text x={L - 8} y={y + 4} textAnchor="end" fontSize="11" fill="#8a8eb0">{metric === "sales" ? compact(nice * t) : Math.round(nice * t)}</text></g>;
        })}
        {data.map((d, i) => {
          const hh = ((H - B - T) * d[metric]) / nice;
          return (
            <g key={d.date} onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)}>
              <rect x={L + i * bw} y={T} width={bw} height={H - B - T} fill="transparent" />
              <rect x={L + i * bw + bw * 0.18} y={H - B - hh} width={bw * 0.64} height={Math.max(hh, d[metric] ? 2 : 0)} rx={Math.min(3, bw * 0.2)} fill={hover === i ? "#F2A900" : "#14183a"} />
            </g>
          );
        })}
        {data.map((d, i) => (i % Math.ceil(data.length / 8) === 0 || i === data.length - 1) && <text key={d.date} x={L + i * bw + bw / 2} y={H - 8} textAnchor="middle" fontSize="11" fill="#6a6f96">{new Date(d.date + "T00:00").toLocaleDateString(undefined, { day: "numeric", month: "short" })}</text>)}
      </svg>
      {h && <div className="pointer-events-none absolute right-2 top-0 rounded-lg bg-ink-900 px-3 py-2 text-xs text-white shadow-lg"><p className="font-semibold">{new Date(h.date + "T00:00").toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short" })}</p><p className="tnum">{fmt(h[metric])}</p></div>}
      <table className="sr-only"><caption>Daily {metric}</caption><tbody>{data.map((d) => <tr key={d.date}><th>{d.date}</th><td>{d[metric]}</td></tr>)}</tbody></table>
    </div>
  );
}

function HBars({ rows, value, label, format }: { rows: { k: string; v: number; sub?: string }[]; value: string; label: string; format: (n: number) => string }) {
  const max = Math.max(...rows.map((r) => r.v), 1);
  if (!rows.length) return <p className="py-8 text-center text-sm text-ink-500">Nothing yet for this period.</p>;
  return (
    <table className="w-full text-sm"><thead className="sr-only"><tr><th>{label}</th><th>{value}</th></tr></thead>
      <tbody>{rows.map((r) => (
        <tr key={r.k}><td className="w-full py-2 pr-3"><div className="flex justify-between gap-3"><span className="truncate font-medium">{r.k}</span><span className="tnum shrink-0 font-semibold">{format(r.v)}</span></div>
          <div className="mt-1 h-1.5 rounded-full bg-ink-100"><div className="h-full rounded-full bg-ink-900" style={{ width: `${(r.v / max) * 100}%` }} /></div>{r.sub && <p className="mt-0.5 text-xs text-ink-500">{r.sub}</p>}</td></tr>
      ))}</tbody></table>
  );
}

export default function AnalyticsPage() {
  const id = useStoreId();
  const [days, setDays] = useState(30);
  const [metric, setMetric] = useState<Metric>("sales");
  const { data: a, error } = useLoad(() => call<Analytics>(`/store/analytics?days=${days}`, { storeId: id }), [id, days]);

  const kpis = a && [
    { label: "Sales", value: formatPrice(a.sales), delta: a.delta.sales, note: "orders not cancelled" },
    { label: "Orders", value: String(a.orders), delta: a.delta.orders },
    { label: "Average order", value: formatPrice(a.avg_order) },
    { label: "Visitors", value: String(a.visitors), delta: a.delta.visitors },
    { label: "Visitors who ordered", value: a.conversion === null ? "No visits yet" : `${a.conversion}%`, note: "orders ÷ visitors" },
  ];
  const statusTotal = a ? Object.values(a.status).reduce((x, y) => x + y, 0) : 0;

  return (
    <>
      <PageHeader title="Analytics" sub="How customers find your store and what they buy.">
        <div role="group" aria-label="Time range" className="flex rounded-lg border border-ink-200 bg-white p-0.5">
          {ranges.map((r) => <button key={r} onClick={() => setDays(r)} aria-pressed={days === r} className={`rounded-md px-3.5 py-1.5 text-sm font-semibold ${days === r ? "bg-ink-900 text-white" : "text-ink-600 hover:bg-ink-50"}`}>{r} days</button>)}
        </div>
      </PageHeader>
      <ErrorText>{error.includes("Insufficient") ? "Analytics are only visible to owners and managers." : error}</ErrorText>
      {!a ? !error && <p className="text-ink-500">Loading…</p> : (
        <div className="space-y-6">
          <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-ink-200 bg-ink-200 lg:grid-cols-5">
            {kpis!.map((k) => (
              <div key={k.label} className="bg-white px-5 py-4">
                <dt className="text-sm text-ink-500">{k.label}</dt>
                <dd className="tnum mt-1 font-display text-2xl font-bold">{k.value}</dd>
                <div className="mt-1 min-h-4">{"delta" in k ? <Delta v={k.delta ?? null} /> : <span className="text-xs text-ink-400">{k.note}</span>}</div>
              </div>
            ))}
          </dl>

          <Panel className="p-5">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <h2 className="font-semibold">Per day</h2>
              <div role="tablist" className="flex gap-1">{metrics.map((m) => <button key={m.key} role="tab" aria-selected={metric === m.key} onClick={() => setMetric(m.key)} className={`rounded-full px-3.5 py-1 text-sm font-medium ${metric === m.key ? "bg-marigold-100 text-ink-900 ring-1 ring-marigold-500" : "text-ink-600 hover:bg-ink-100"}`}>{m.label}</button>)}</div>
            </div>
            {a.orders + a.visitors === 0 ? <p className="py-16 text-center text-sm text-ink-500">No visits or orders in this period yet. Share your storefront link to get started.</p> : <Bars data={a.series} metric={metric} />}
          </Panel>

          <div className="grid gap-6 lg:grid-cols-2">
            <Panel className="p-5"><h2 className="mb-3 font-semibold">Best sellers</h2>
              <HBars label="Product" value="Revenue" format={formatPrice} rows={a.top_products.map((p) => ({ k: p.title, v: p.revenue, sub: `${p.units} sold` }))} /></Panel>
            <Panel className="p-5"><h2 className="mb-3 font-semibold">Where orders go</h2>
              <HBars label="City" value="Sales" format={formatPrice} rows={a.top_cities.map((c) => ({ k: c.city, v: c.sales, sub: `${c.orders} order${c.orders > 1 ? "s" : ""}` }))} /></Panel>
            <Panel className="p-5"><h2 className="mb-3 font-semibold">Most viewed products</h2>
              <HBars label="Page" value="Visitors" format={(n) => `${n} visitor${n > 1 ? "s" : ""}`} rows={a.top_pages.map((p) => ({ k: decodeURIComponent(p.path.replace("/products/", "")).replace(/-/g, " "), v: p.visitors }))} /></Panel>
            <Panel className="p-5"><h2 className="mb-3 font-semibold">Order status</h2>
              {statusTotal === 0 ? <p className="py-8 text-center text-sm text-ink-500">No orders in this period.</p> : (
                <>
                  <div className="flex h-3 overflow-hidden rounded-full" role="img" aria-label="Orders by status">
                    {Object.entries(a.status).map(([s, n]) => <div key={s} style={{ width: `${(n / statusTotal) * 100}%`, background: statusColor[s] }} />)}
                  </div>
                  <ul className="mt-4 space-y-2 text-sm">{Object.entries(a.status).map(([s, n]) => <li key={s} className="flex items-center justify-between"><span className="flex items-center gap-2"><span className="h-2.5 w-2.5 rounded-full" style={{ background: statusColor[s] }} />{statusLabel[s]}</span><span className="tnum font-semibold">{n}</span></li>)}</ul>
                  <p className="mt-4 border-t border-ink-100 pt-3 text-sm text-ink-600">Cash collected so far: <b className="tnum">{formatPrice(a.collected)}</b></p>
                </>
              )}</Panel>
          </div>
        </div>
      )}
    </>
  );
}
