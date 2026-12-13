"use client";
import { useDebounce } from "@/lib/useDebounce";
import Pager, { usePager } from "@/components/Pager";
import { useMemo, useState } from "react";
import Shell from "@/components/Shell";
import { Avatar, Badge, Empty, ErrorText, PageHeader, Panel, Pills, SkelRows, StatTiles } from "@/components/ui";
import { formatPrice } from "@/lib/api";
import { dash } from "@/lib/routes";
import { call, useLoad } from "@/lib/client";
import StatusAction from "@/components/admin/StatusAction";

type AdminStoreRow = {
  id: string; name: string; slug: string; status: "pending" | "active" | "suspended"; logo_url: string | null; created_at: string;
  owner_name: string | null; owner_email: string | null; members: number; products: number; products_live: number;
  orders: number; sales: number; sales_30d: number; last_order_at: string | null; plan: string; plan_expires_at: string | null;
};
type Filter = "all" | AdminStoreRow["status"];
type Sort = "newest" | "sales" | "sales_30d" | "orders" | "last_order";

const date = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" }) : "—");


export default function AdminStores() {
  const { data, error, reload } = useLoad(() => call<AdminStoreRow[]>("/admin/stores/table"));
  const [filter, setFilter] = useState<Filter>("all");
  const [sort, setSort] = useState<Sort>("newest");
  const [q, setQ] = useState("");
  const count = (s: Filter) => data?.filter((r) => s === "all" || r.status === s).length ?? 0;

  const dq = useDebounce(q);
  const rows = useMemo(() => {
    const term = dq.trim().toLowerCase();
    const list = (data ?? []).filter((r) => (filter === "all" || r.status === filter) &&
      (!term || [r.name, r.slug, r.owner_name, r.owner_email].some((v) => v?.toLowerCase().includes(term))));
    const key: Record<Sort, (r: AdminStoreRow) => number> = {
      newest: (r) => +new Date(r.created_at), sales: (r) => r.sales, sales_30d: (r) => r.sales_30d, orders: (r) => r.orders,
      last_order: (r) => (r.last_order_at ? +new Date(r.last_order_at) : 0),
    };
    return [...list].sort((a, b) => key[sort](b) - key[sort](a));
  }, [data, filter, sort, dq]);
  const pager = usePager(rows, `${filter}|${sort}|${dq}`);

  return (
    <Shell path="/admin/stores">
      <PageHeader title="Stores" sub="Every store on Kinyo, with its owner and sales." />
      <div className="mb-6"><StatTiles cols={4} stats={[
        { label: "All stores", value: data?.length, icon: "store", tone: "ink" },
        { label: "Waiting for approval", value: data ? count("pending") : undefined, icon: "alert", tone: "marigold", alert: count("pending") > 0, note: count("pending") ? "Review below" : "Queue is clear" },
        { label: "Live", value: data ? count("active") : undefined, icon: "check", tone: "leaf" },
        { label: "Sales, last 30 days", value: data && formatPrice(data.reduce((s, r) => s + r.sales_30d, 0)), icon: "cash", tone: "magenta" },
      ]} /></div>
      <ErrorText>{error}</ErrorText>

      <div className="mb-4 flex flex-wrap items-center gap-3">
        <Pills label="Status" value={filter} onChange={setFilter} options={[
          { v: "all", label: `All ${count("all")}` }, { v: "pending", label: `Waiting ${count("pending")}` },
          { v: "active", label: `Live ${count("active")}` }, { v: "suspended", label: `Suspended ${count("suspended")}` },
        ]} />
        <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search store, address or owner" aria-label="Search stores"
          className="h-10 min-w-[220px] flex-1 rounded-xl border border-ink-200 bg-white px-3 text-sm outline-none focus:border-ink-400" />
        <label className="flex items-center gap-2 text-sm text-ink-500">Sort
          <select value={sort} onChange={(e) => setSort(e.target.value as Sort)} className="h-10 rounded-xl border border-ink-200 bg-white px-2 text-sm text-ink-900">
            <option value="newest">Newest</option><option value="sales">Total sales</option><option value="sales_30d">Sales, 30 days</option>
            <option value="orders">Orders</option><option value="last_order">Last order</option>
          </select>
        </label>
      </div>

      <Panel className="overflow-hidden">
        <div className="overflow-x-auto"><table className="w-full min-w-[1020px] text-left text-sm">
          <thead className="bg-ink-50/80 text-xs uppercase tracking-wider text-ink-500"><tr>
            <th className="px-5 py-3 font-semibold">Store</th><th className="font-medium">Owner</th><th className="font-medium">Status</th><th className="font-medium">Plan</th>
            <th className="text-right font-medium">Products</th><th className="text-right font-medium">Orders</th>
            <th className="text-right font-medium">Total sales</th><th className="text-right font-medium">30 days</th>
            <th className="pl-4 font-medium">Last order</th><th className="font-medium">Joined</th><th />
          </tr></thead>
          <tbody className="divide-y divide-ink-100">
            {pager.slice.map((s) => (
              <tr key={s.id} className="transition-colors hover:bg-ink-50/60">
                <td className="px-5 py-3.5"><a href={dash(`/admin/stores/${s.id}`)} className="flex items-center gap-3 font-semibold hover:underline"><Avatar name={s.name} size={34} /><span><span className="block">{s.name}</span><span className="text-xs font-normal text-ink-500">{s.slug}</span></span></a></td>
                <td><span className="block">{s.owner_name ?? "—"}</span><span className="text-xs text-ink-500">{s.owner_email}</span></td>
                <td><Badge v={s.status} /></td>
                <td><span className="block font-medium">{s.plan}</span>{s.plan_expires_at && <span className="text-xs text-ink-500">until {date(s.plan_expires_at)}</span>}</td>
                <td className="tnum text-right">{s.products_live}<span className="text-ink-400"> / {s.products}</span></td>
                <td className="tnum text-right">{s.orders.toLocaleString("en-IN")}</td>
                <td className="tnum text-right font-semibold">{formatPrice(s.sales)}</td>
                <td className="tnum text-right">{formatPrice(s.sales_30d)}</td>
                <td className="pl-4 text-ink-500">{date(s.last_order_at)}</td>
                <td className="text-ink-500">{date(s.created_at)}</td>
                <td className="px-5 text-right"><StatusAction id={s.id} status={s.status} onDone={reload} /></td>
              </tr>
            ))}
          </tbody>
        </table></div>
        <Pager {...pager} />
        {!data && !error && <SkelRows rows={5} avatar label="Loading stores" />}
        {data && rows.length === 0 && <Empty icon="store" title={data.length ? "No stores match" : "No stores yet"} text={data.length ? "Try another status or search." : "New stores appear here for approval as sellers register."} />}
      </Panel>
      <p className="mt-3 text-xs text-ink-400">Products shows published / total. Sales leave out cancelled orders.</p>
    </Shell>
  );
}
