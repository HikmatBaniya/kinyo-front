"use client";
import { useState } from "react";
import { useParams } from "next/navigation";
import Shell from "@/components/Shell";
import SalesChart, { Point } from "@/components/SalesChart";
import StatusAction from "@/components/admin/StatusAction";
import StorePlanPanel from "@/components/admin/StorePlanPanel";
import { StorePlan } from "@/lib/plans";
import { Activity, detail, verb, when } from "@/lib/activity";
import { Avatar, Badge, Empty, ErrorText, Panel, Pills, SkelChart, SkelRows, StatTiles } from "@/components/ui";
import { formatPrice, mediaUrl } from "@/lib/api";
import { dash, storefrontLabel, storefrontUrl } from "@/lib/routes";
import { call, useLoad } from "@/lib/client";

type Delta = number | null;
type Detail = {
  store: { id: string; name: string; slug: string; status: "pending" | "active" | "suspended"; currency: string; logo_url: string | null; created_at: string; shipping_fee: number; free_shipping_over: number | null };
  all_time: { orders: number; sales: number; collected: number; open_orders: number; customers: number; products: number; products_live: number };
  period: {
    days: number; sales: number; orders: number; visitors: number; avg_order: number; conversion: number | null;
    delta: { sales: Delta; orders: Delta; visitors: Delta; avg_order: Delta; conversion: Delta };
    series: Point[]; top_products: { title: string; units: number; revenue: number; orders: number }[];
  };
  team: { full_name: string; email: string; role: string; joined_at: string }[];
  plan: StorePlan;
  recent_orders: { id: string; number: number; customer_name: string; city: string; total: number; status: string; created_at: string }[];
};

const date = (iso: string) => new Date(iso).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });
const Change = ({ v }: { v: Delta }) =>
  v == null ? <span>no earlier data</span>
    : <span className={v >= 0 ? "font-semibold text-leaf-600" : "font-semibold text-magenta-600"}>{v >= 0 ? "▲" : "▼"} {Math.abs(v)}% vs previous</span>;

export default function AdminStoreDetail() {
  const { id } = useParams<{ id: string }>();
  const [days, setDays] = useState(30);
  const { data: d, error, reload } = useLoad(() => call<Detail>(`/admin/stores/${id}/detail?days=${days}`), [id, days]);
  const { data: log } = useLoad(() => call<Activity[]>(`/admin/activity?target_id=${id}&limit=10`), [id, d]);
  const s = d?.store, p = d?.period, a = d?.all_time;

  return (
    <Shell path="/admin/stores" title={s?.name ?? "Store"}>
      <a href={dash("/admin/stores")} className="mb-4 inline-block text-sm font-semibold text-ink-500 hover:text-ink-900">← All stores</a>
      <ErrorText>{error}</ErrorText>

      <Panel className="mb-6 flex flex-wrap items-center gap-4 p-5">
        {s?.logo_url
          // eslint-disable-next-line @next/next/no-img-element
          ? <img src={mediaUrl(s.logo_url)} alt="" className="h-14 w-14 rounded-2xl border border-ink-100 object-contain" />
          : <Avatar name={s?.name ?? "?"} size={56} />}
        <div className="min-w-0 flex-1">
          <h1 className="flex flex-wrap items-center gap-3 text-2xl font-bold">{s?.name ?? "…"}{s && <Badge v={s.status} />}</h1>
          {s && <p className="mt-1 text-sm text-ink-500">{storefrontLabel(s.slug)} · joined {date(s.created_at)} · shipping {formatPrice(s.shipping_fee)}{s.free_shipping_over != null && `, free over ${formatPrice(s.free_shipping_over)}`}</p>}
        </div>
        {s && <div className="flex gap-2">
          {s.status === "active" && <a href={storefrontUrl(s.slug)} target="_blank" rel="noreferrer" className="inline-flex h-10 items-center rounded-xl border border-ink-200 px-4 text-sm font-semibold hover:bg-ink-50">View storefront ↗</a>}
          <StatusAction id={s.id} status={s.status} onDone={reload} />
        </div>}
      </Panel>

      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-display text-lg font-bold">Performance</h2>
        <Pills label="Period" value={days} onChange={setDays} options={[{ v: 7, label: "7 days" }, { v: 30, label: "30 days" }, { v: 90, label: "90 days" }, { v: 365, label: "1 year" }]} />
      </div>
      <StatTiles cols={4} stats={[
        { label: "Sales", value: p && formatPrice(p.sales), icon: "cash", tone: "marigold", note: p && <Change v={p.delta.sales} /> },
        { label: "Orders", value: p?.orders, icon: "receipt", tone: "ink", note: p && <Change v={p.delta.orders} /> },
        { label: "Visitors", value: p?.visitors, icon: "eye", tone: "leaf", note: p && <Change v={p.delta.visitors} /> },
        { label: "Conversion", value: p && (p.conversion == null ? "—" : `${p.conversion}%`), icon: "percent", tone: "magenta", note: p && `Avg order ${formatPrice(p.avg_order)}` },
      ]} />

      <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_320px]">
        <Panel className="p-5">
          <h3 className="mb-4 font-display text-lg font-bold">Sales</h3>
          {!p ? <SkelChart /> : p.series.some((x) => x.orders) ? <SalesChart data={p.series} /> : <Empty icon="chart" title="No orders in this period" />}
        </Panel>
        <Panel className="p-5">
          <h3 className="font-display text-lg font-bold">All time</h3>
          <dl className="mt-4 space-y-3 text-sm">
            {([
              ["Total sales", a && formatPrice(a.sales)],
              ["Cash collected", a && formatPrice(a.collected)],
              ["Orders", a?.orders],
              ["Open orders", a?.open_orders],
              ["Customers", a?.customers],
              ["Products (published / all)", a && `${a.products_live} / ${a.products}`],
            ] as const).map(([k, v]) => (
              <div key={k} className="flex items-baseline justify-between gap-3 border-b border-ink-100 pb-3 last:border-0">
                <dt className="text-ink-500">{k}</dt><dd className="tnum font-semibold">{v ?? "…"}</dd>
              </div>
            ))}
          </dl>
        </Panel>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <Panel className="overflow-hidden">
          <h3 className="px-5 pb-3 pt-5 font-display text-lg font-bold">Recent orders</h3>
          {!d ? <SkelRows rows={4} avatar={false} label="Loading orders" /> : d.recent_orders.length === 0 ? <Empty icon="receipt" title="No orders yet" /> : (
            <ul className="divide-y divide-ink-100">
              {d.recent_orders.map((o) => (
                <li key={o.id} className="flex items-center gap-3 px-5 py-3 text-sm">
                  <span className="w-14 font-semibold text-ink-500">#{o.number}</span>
                  <span className="min-w-0 flex-1"><span className="block truncate font-semibold">{o.customer_name}</span><span className="text-xs text-ink-500">{o.city} · {date(o.created_at)}</span></span>
                  <Badge v={o.status} />
                  <span className="tnum w-28 text-right font-semibold">{formatPrice(o.total)}</span>
                </li>
              ))}
            </ul>
          )}
        </Panel>
        <div className="space-y-6">
          {d && <StorePlanPanel key={JSON.stringify(d.plan)} storeId={d.store.id} plan={d.plan} onSaved={reload} />}
          <Panel className="overflow-hidden">
            <h3 className="px-5 pb-3 pt-5 font-display text-lg font-bold">Top products</h3>
            {!p ? <SkelRows rows={3} avatar={false} label="Loading products" /> : p.top_products.length === 0 ? <Empty icon="box" title="No sales in this period" /> : (
              <ul className="divide-y divide-ink-100">
                {p.top_products.slice(0, 5).map((t) => (
                  <li key={t.title} className="flex items-center justify-between gap-3 px-5 py-3 text-sm">
                    <span className="min-w-0 truncate font-semibold">{t.title}</span>
                    <span className="tnum shrink-0 text-right">{formatPrice(t.revenue)} <span className="text-xs text-ink-500">· {t.units} sold</span></span>
                  </li>
                ))}
              </ul>
            )}
          </Panel>
          <Panel className="overflow-hidden">
            <h3 className="px-5 pb-3 pt-5 font-display text-lg font-bold">Team</h3>
            {!d ? <SkelRows rows={2} label="Loading team" /> : (
              <ul className="divide-y divide-ink-100">
                {d.team.map((m) => (
                  <li key={m.email} className="flex items-center gap-3 px-5 py-3 text-sm">
                    <Avatar name={m.full_name} size={32} />
                    <span className="min-w-0 flex-1"><span className="block truncate font-semibold">{m.full_name}</span><span className="text-xs text-ink-500">{m.email}</span></span>
                    <span className="rounded-full bg-ink-100 px-2.5 py-0.5 text-xs font-semibold capitalize text-ink-600">{m.role}</span>
                  </li>
                ))}
              </ul>
            )}
          </Panel>
        </div>
      </div>
      <Panel className="mt-6 overflow-hidden">
        <h3 className="px-5 pb-3 pt-5 font-display text-lg font-bold">Admin history</h3>
        {!log ? <SkelRows rows={2} avatar={false} label="Loading history" /> : log.length === 0 ? <p className="px-5 pb-5 text-sm text-ink-500">No admin changes yet.</p> : (
          <ol className="divide-y divide-ink-100">
            {log.map((x) => (
              <li key={x.id} className="flex flex-wrap gap-x-3 px-5 py-3 text-sm">
                <span className="w-40 shrink-0 text-xs text-ink-500">{when(x.created_at)}</span>
                <span className="flex-1"><b>{x.actor_name}</b> {verb(x).replace(/ store$| of$/, "")}{detail(x) && <span className="text-ink-500"> · {detail(x)}</span>}</span>
              </li>
            ))}
          </ol>
        )}
      </Panel>
    </Shell>
  );
}
