"use client";
import { useMemo, useState } from "react";
import { useStoreId } from "@/components/StoreShell";
import { Avatar, Badge, Empty, ErrorText, Ico, PageHeader, Panel, Pills, Skel, SkelRows, SkelTiles, StatTiles, icons } from "@/components/ui";
import { Order, formatPrice } from "@/lib/api";
import { dash } from "@/lib/routes";
import { call, useLoad } from "@/lib/client";

type Customer = {
  key: string; name: string; phone: string; email: string | null; city: string; address: string;
  orders: Order[]; spent: number; first: string; last: string;
};
type Sort = "recent" | "spent" | "orders";

const day = (iso: string) => new Date(iso).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });

/** Customers are built from order history: one per phone number, the way a COD seller knows them. */
function group(orders: Order[]): Customer[] {
  const map = new Map<string, Customer>();
  for (const o of [...orders].sort((a, b) => a.created_at.localeCompare(b.created_at))) {
    const key = o.phone.replace(/\D/g, "") || o.customer_name.toLowerCase();
    const c = map.get(key) ?? { key, name: o.customer_name, phone: o.phone, email: o.email, city: o.city, address: o.address, orders: [], spent: 0, first: o.created_at, last: o.created_at };
    c.orders.push(o);
    if (o.status !== "cancelled") c.spent += Number(o.total);
    c.last = o.created_at; c.name = o.customer_name; c.city = o.city; c.address = o.address; c.email = o.email ?? c.email;
    map.set(key, c);
  }
  return [...map.values()];
}

export default function Customers() {
  const id = useStoreId();
  const { data, error } = useLoad(() => call<Order[]>("/store/orders?limit=200", { storeId: id }), [id]);
  const [q, setQ] = useState(() => (typeof window === "undefined" ? "" : new URLSearchParams(window.location.search).get("q") ?? ""));
  const [sort, setSort] = useState<Sort>("recent");
  const [open, setOpen] = useState<string | null>(null);

  const all = useMemo(() => (data ? group(data) : []), [data]);
  const shown = useMemo(() => {
    const t = q.trim().toLowerCase();
    const list = t ? all.filter((c) => c.name.toLowerCase().includes(t) || c.phone.includes(t) || c.city.toLowerCase().includes(t)) : all;
    return [...list].sort((a, b) => sort === "spent" ? b.spent - a.spent : sort === "orders" ? b.orders.length - a.orders.length : b.last.localeCompare(a.last));
  }, [all, q, sort]);

  const repeat = all.filter((c) => c.orders.length > 1).length;
  const top = [...all].sort((a, b) => b.spent - a.spent)[0];
  const avgSpend = all.length ? all.reduce((a, c) => a + c.spent, 0) / all.length : 0;
  const cities = Object.entries(all.reduce<Record<string, number>>((m, c) => ({ ...m, [c.city]: (m[c.city] ?? 0) + 1 }), {})).sort((a, b) => b[1] - a[1]).slice(0, 4);

  return (
    <>
      <PageHeader eyebrow="Your regulars" title="Customers" sub="Everyone who has ordered from you, grouped by phone number." />
      <ErrorText>{error}</ErrorText>

      {!data ? !error && (
        <div aria-busy="true"><SkelTiles /><div className="mt-6 grid gap-6 lg:grid-cols-[1fr_280px]"><div><Skel className="mb-4 h-11 !rounded-xl" /><Panel className="overflow-hidden"><SkelRows rows={6} label="Loading customers" /></Panel></div><Panel className="h-fit p-5"><Skel className="h-5 w-32" /><div className="mt-5 space-y-4">{[0, 1, 2].map((i) => <Skel key={i} className="h-6" />)}</div><Skel className="mt-6 h-24 !rounded-2xl" /></Panel></div></div>
      ) : !all.length ? (
        <Panel><Empty icon="users" title="No customers yet" text="Every customer who places an order shows up here, with what they bought and how often they come back." /></Panel>
      ) : (
        <>
          <div className="mb-6"><StatTiles stats={[
            { label: "Customers", value: all.length, icon: "users", tone: "ink", note: "Unique phone numbers" },
            { label: "Came back", value: repeat, icon: "sparkle", tone: "marigold", note: `${Math.round((repeat / all.length) * 100)}% ordered more than once` },
            { label: "Average spend", value: formatPrice(avgSpend), icon: "cash", tone: "leaf", note: "Per customer, excluding cancelled" },
            { label: "Top customer", value: top?.name.split(" ")[0] ?? "–", icon: "bag", tone: "magenta", note: top ? `${formatPrice(top.spent)} over ${top.orders.length} order${top.orders.length > 1 ? "s" : ""}` : "" },
          ]} /></div>

          <div className="grid gap-6 lg:grid-cols-[1fr_280px]">
            <div>
              <div className="mb-4 flex flex-wrap items-center gap-3">
                <div className="relative min-w-56 flex-1">
                  <Ico d={icons.search} s={17} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-ink-400" />
                  <input type="search" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search customers" placeholder="Search by name, phone or city"
                    className="w-full rounded-xl border border-ink-200 bg-white py-2.5 pl-10 pr-3.5 text-sm shadow-sm placeholder:text-ink-400 focus:border-ink-900 focus:outline-none focus:ring-4 focus:ring-marigold-500/25" />
                </div>
                <Pills label="Sort customers" value={sort} onChange={setSort} options={[{ v: "recent", label: "Recent" }, { v: "spent", label: "Top spend" }, { v: "orders", label: "Most orders" }]} />
              </div>

              <Panel className="dash-in overflow-hidden">
                {!shown.length ? <Empty icon="search" title={`No customers match “${q}”`} /> : (
                  <ul className="divide-y divide-ink-100">
                    {shown.map((c) => (
                      <li key={c.key}>
                        <button onClick={() => setOpen(open === c.key ? null : c.key)} aria-expanded={open === c.key}
                          className={`flex w-full items-center gap-4 px-5 py-3.5 text-left transition-colors hover:bg-ink-50 ${open === c.key ? "bg-ink-50" : ""}`}>
                          <Avatar name={c.name} size={40} />
                          <span className="min-w-0 flex-1">
                            <span className="flex items-center gap-2">
                              <span className="truncate font-semibold">{c.name}</span>
                              {c.orders.length > 1 && <span className="shrink-0 rounded-full bg-marigold-100 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-marigold-600">Repeat</span>}
                              {c === top && <span className="shrink-0 rounded-full bg-ink-900 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-marigold-400">Top</span>}
                            </span>
                            <span className="block truncate text-sm text-ink-500">{c.phone} · {c.city}</span>
                          </span>
                          <span className="hidden text-right sm:block"><span className="tnum block text-sm font-semibold">{c.orders.length} order{c.orders.length > 1 ? "s" : ""}</span><span className="block text-xs text-ink-500">last {day(c.last)}</span></span>
                          <span className="tnum w-28 text-right font-display font-bold">{formatPrice(c.spent)}</span>
                        </button>
                        {open === c.key && (
                          <div className="grid gap-5 border-t border-ink-100 bg-ink-50/70 px-5 py-5 md:grid-cols-[1fr_1.4fr]">
                            <div className="rounded-2xl border border-ink-200 bg-white p-4 text-sm">
                              <p className="font-semibold">{c.name}</p>
                              <p className="mt-1 text-ink-600">{c.address}, {c.city}</p>
                              {c.email && <p className="text-ink-500">{c.email}</p>}
                              <p className="mt-2 text-xs text-ink-500">Customer since {day(c.first)}</p>
                              <div className="mt-4 grid grid-cols-2 gap-2">
                                <a href={`tel:${c.phone}`} className="rounded-xl bg-ink-900 px-3 py-2 text-center text-sm font-semibold text-white hover:bg-ink-700">Call</a>
                                <a href={`https://wa.me/${c.phone.replace(/\D/g, "").replace(/^(?!977)(9\d{9})$/, "977$1")}`} target="_blank" rel="noreferrer" className="rounded-xl border border-ink-200 px-3 py-2 text-center text-sm font-semibold hover:bg-ink-50">WhatsApp ↗</a>
                              </div>
                            </div>
                            <div>
                              <p className="mb-2 text-sm font-semibold">Order history</p>
                              <ul className="space-y-2">
                                {[...c.orders].reverse().map((o) => (
                                  <li key={o.id}><a href={dash(`/store/${id}/orders?open=${o.id}`)} className="flex items-center justify-between gap-3 rounded-xl border border-ink-200 bg-white px-3.5 py-2.5 text-sm transition hover:border-ink-300">
                                    <span className="min-w-0"><span className="font-semibold">#{o.number}</span> <span className="text-ink-500">· {day(o.created_at)} · {o.items.reduce((a, i) => a + i.quantity, 0)} items</span></span>
                                    <span className="flex shrink-0 items-center gap-3"><Badge v={o.status} /><span className="tnum font-semibold">{formatPrice(o.total)}</span></span>
                                  </a></li>
                                ))}
                              </ul>
                            </div>
                          </div>
                        )}
                      </li>
                    ))}
                  </ul>
                )}
              </Panel>
              {data.length >= 200 && <p className="mt-3 text-xs text-ink-400">Built from your latest 200 orders.</p>}
            </div>

            <Panel className="dash-in h-fit p-5">
              <h2 className="font-display text-lg font-bold">Where they live</h2>
              <p className="text-xs text-ink-500">Customers by city</p>
              <ul className="mt-4 space-y-3">
                {cities.map(([city, n]) => (
                  <li key={city}>
                    <div className="flex justify-between text-sm"><span className="truncate font-medium">{city}</span><span className="tnum font-semibold">{n}</span></div>
                    <div className="mt-1 h-1.5 rounded-full bg-ink-100"><div className="h-full rounded-full bg-gradient-to-r from-ink-900 to-ink-600" style={{ width: `${(n / cities[0][1]) * 100}%` }} /></div>
                  </li>
                ))}
              </ul>
              <div className="mt-5 rounded-2xl bg-marigold-100 p-4">
                <p className="text-sm font-bold text-ink-900">Tip</p>
                <p className="mt-1 text-sm text-ink-700">Repeat customers are your best ad. A quick thank-you message after delivery brings them back.</p>
              </div>
            </Panel>
          </div>
        </>
      )}
    </>
  );
}
