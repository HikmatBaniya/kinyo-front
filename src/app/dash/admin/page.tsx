"use client";
import { useState } from "react";
import Shell from "@/components/Shell";
import SalesChart, { Point } from "@/components/SalesChart";
import { Avatar, Badge, Empty, ErrorText, PageHeader, Panel, Pills, SkelChart, SkelRows, StatTiles } from "@/components/ui";
import { formatPrice } from "@/lib/api";
import { dash } from "@/lib/routes";
import { call, useLoad } from "@/lib/client";

type Period = { orders: number; sales: number; avg_order: number; new_stores: number; new_sellers: number };
type Row = { id: string; name: string; slug: string; status: string };
type PlatformOverview = {
  days: number; from: string; to: string;
  period: Period; change: Record<keyof Period, number | null>;
  all_time: { orders: number; sales: number; collected: number; sellers: number; products: number };
  stores: { pending: number; active: number; suspended: number; total: number };
  series: Point[];
  top_stores: (Row & { orders: number; sales: number })[];
  recent_stores: (Row & { created_at: string })[];
};

const Delta = ({ v }: { v: number | null | undefined }) =>
  v == null ? <span>no earlier data</span>
    : <span className={v >= 0 ? "font-semibold text-leaf-600" : "font-semibold text-magenta-600"}>{v >= 0 ? "▲" : "▼"} {Math.abs(v)}% vs previous</span>;

const n = (v: number) => v.toLocaleString("en-IN");

export default function PlatformOverviewPage() {
  const [days, setDays] = useState(30);
  const { data: d, error } = useLoad(() => call<PlatformOverview>(`/admin/overview?days=${days}`), [days]);
  const p = d?.period, c = d?.change;

  return (
    <Shell path="/admin">
      <PageHeader title="Platform overview" sub="Sales and growth across every store on Kinyo.">
        <Pills label="Period" value={days} onChange={setDays} options={[{ v: 7, label: "7 days" }, { v: 30, label: "30 days" }, { v: 90, label: "90 days" }, { v: 365, label: "1 year" }]} />
      </PageHeader>
      <ErrorText>{error}</ErrorText>

      <StatTiles cols={4} stats={[
        { label: "Sales", value: p && formatPrice(p.sales), icon: "cash", tone: "marigold", note: <Delta v={c?.sales} /> },
        { label: "Orders", value: p && n(p.orders), icon: "receipt", tone: "ink", note: <Delta v={c?.orders} /> },
        { label: "Average order", value: p && formatPrice(p.avg_order), icon: "bag", tone: "leaf", note: <Delta v={c?.avg_order} /> },
        { label: "New stores", value: p && n(p.new_stores), icon: "store", tone: "magenta", note: p && `${n(p.new_sellers)} new seller${p.new_sellers === 1 ? "" : "s"}` },
      ]} />

      <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_320px]">
        <Panel className="p-5">
          <h2 className="font-display text-lg font-bold">Sales across all stores</h2>
          <p className="mb-4 text-sm text-ink-500">Cancelled orders are left out.</p>
          {!d ? <SkelChart /> : d.series.some((x) => x.orders) ? <SalesChart data={d.series} /> : <Empty icon="chart" title="No orders in this period" />}
        </Panel>
        <Panel className="p-5">
          <h2 className="font-display text-lg font-bold">All time</h2>
          <dl className="mt-4 space-y-3 text-sm">
            {([
              ["Total sales", d && formatPrice(d.all_time.sales)],
              ["Cash collected (delivered)", d && formatPrice(d.all_time.collected)],
              ["Orders", d && n(d.all_time.orders)],
              ["Sellers", d && n(d.all_time.sellers)],
              ["Published products", d && n(d.all_time.products)],
            ] as const).map(([k, v]) => (
              <div key={k} className="flex items-baseline justify-between gap-3 border-b border-ink-100 pb-3 last:border-0">
                <dt className="text-ink-500">{k}</dt><dd className="tnum font-semibold">{v ?? "…"}</dd>
              </div>
            ))}
          </dl>
          <h3 className="mt-6 text-xs font-bold uppercase tracking-wider text-ink-500">Stores</h3>
          <div className="mt-3 grid grid-cols-3 gap-2 text-center">
            {([["Live", d?.stores.active, "text-leaf-600"], ["Waiting", d?.stores.pending, "text-marigold-600"], ["Suspended", d?.stores.suspended, "text-magenta-600"]] as const).map(([k, v, cls]) => (
              <a key={k} href={dash("/admin/stores")} className="rounded-xl bg-ink-50 py-3 hover:bg-ink-100">
                <p className={`tnum font-display text-xl font-extrabold ${cls}`}>{v ?? "…"}</p><p className="text-xs text-ink-500">{k}</p>
              </a>
            ))}
          </div>
        </Panel>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <Panel className="overflow-hidden">
          <h2 className="px-5 pt-5 font-display text-lg font-bold">Top stores</h2>
          <p className="px-5 pb-3 text-sm text-ink-500">By sales in the last {days} days.</p>
          {!d ? <SkelRows rows={4} label="Loading top stores" /> : d.top_stores.length === 0 ? <Empty icon="store" title="No sales yet" /> : (
            <ol className="divide-y divide-ink-100">
              {d.top_stores.map((s, i) => (
                <li key={s.id} className="flex items-center gap-3 px-5 py-3">
                  <span className="w-4 text-xs font-bold text-ink-400">{i + 1}</span>
                  <Avatar name={s.name} size={32} />
                  <a href={dash(`/admin/stores/${s.id}`)} className="min-w-0 flex-1 truncate font-semibold hover:underline">{s.name}</a>
                  <span className="text-right"><span className="tnum block font-semibold">{formatPrice(s.sales)}</span><span className="text-xs text-ink-500">{s.orders} order{s.orders === 1 ? "" : "s"}</span></span>
                </li>
              ))}
            </ol>
          )}
        </Panel>
        <Panel className="overflow-hidden">
          <div className="flex items-baseline justify-between px-5 pb-3 pt-5">
            <h2 className="font-display text-lg font-bold">Newest stores</h2>
            <a href={dash("/admin/stores")} className="text-sm font-semibold text-ink-600 hover:underline">All stores →</a>
          </div>
          {!d ? <SkelRows rows={4} label="Loading new stores" /> : d.recent_stores.length === 0 ? <Empty icon="store" title="No stores yet" /> : (
            <ul className="divide-y divide-ink-100">
              {d.recent_stores.map((s) => (
                <li key={s.id} className="flex items-center gap-3 px-5 py-3">
                  <Avatar name={s.name} size={32} />
                  <a href={dash(`/admin/stores/${s.id}`)} className="min-w-0 flex-1 hover:underline"><span className="block truncate font-semibold">{s.name}</span><span className="text-xs text-ink-500">Joined {new Date(s.created_at).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" })}</span></a>
                  <Badge v={s.status} />
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>
    </Shell>
  );
}
