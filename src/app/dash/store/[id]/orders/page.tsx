"use client";
import { useEffect, useState } from "react";
import { useStoreId } from "@/components/StoreShell";
import { Avatar, Badge, Button, Empty, ErrorText, Ico, PageHeader, Panel, Skel, SkelRows, icons } from "@/components/ui";
import { Order, OrderStatus, formatPrice, mediaUrl } from "@/lib/api";
import { call, useLoad } from "@/lib/client";

const filters: [string, (o: Order) => boolean][] = [
  ["All", () => true],
  ["New", (o) => o.status === "pending"],
  ["In progress", (o) => o.status === "confirmed" || o.status === "out_for_delivery"],
  ["Delivered", (o) => o.status === "delivered"],
  ["Cancelled", (o) => o.status === "cancelled"],
];
const flow: [OrderStatus, string][] = [["pending", "Placed"], ["confirmed", "Confirmed"], ["out_for_delivery", "On the way"], ["delivered", "Delivered"]];
const tabTone = ["bg-ink-900", "bg-marigold-500", "bg-ink-600", "bg-leaf-600", "bg-magenta-600"];
const tabIcon = [icons.receipt, icons.bag, icons.truck, icons.check, icons.alert];
const next: Partial<Record<OrderStatus, [OrderStatus, string]>> = {
  pending: ["confirmed", "Confirm order"],
  confirmed: ["out_for_delivery", "Send out for delivery"],
  out_for_delivery: ["delivered", "Delivered, cash collected"],
};

export default function Orders() {
  const id = useStoreId();
  const { data, error, reload } = useLoad(() => call<Order[]>("/store/orders", { storeId: id }), [id]);
  const [f, setF] = useState(0);
  const [open, setOpen] = useState<string | null>(null);
  // Links from search and the bell (?open=<id>) expand that order and scroll to it.
  useEffect(() => {
    const want = new URLSearchParams(window.location.search).get("open");
    if (!want || !data?.some((o) => o.id === want)) return;
    setOpen(want);
    requestAnimationFrame(() => document.getElementById(`order-${want}`)?.scrollIntoView({ block: "center" }));
  }, [data]);
  const [err, setErr] = useState("");
  const shown = data?.filter(filters[f][1]) ?? [];

  async function move(o: Order, status: OrderStatus) {
    setErr("");
    if (status === "cancelled" && !confirm(`Cancel order #${o.number}? The reserved stock goes back on sale.`)) return;
    try { await call(`/store/orders/${o.id}/status`, { body: { status }, storeId: id }); reload(); }
    catch (e) { setErr((e as Error).message); }
  }

  return (
    <>
      <PageHeader eyebrow="Cash on delivery" title="Orders" sub="Move each order along as it happens. Customers see the same stage on their tracking page." />
      <div className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5" role="tablist" aria-label="Filter orders">
        {filters.map(([label, fn], i) => (
          <button key={label} role="tab" aria-selected={f === i} onClick={() => setF(i)}
            className={`dash-in group relative overflow-hidden rounded-2xl border p-4 text-left transition-all ${f === i ? "border-ink-900 bg-ink-900 text-white shadow-[0_14px_30px_-16px_rgba(20,24,58,0.6)]" : "border-ink-200 bg-white hover:-translate-y-0.5 hover:border-ink-300"}`}>
            <span className={`grid h-8 w-8 place-items-center rounded-lg text-white ${f === i ? "bg-white/15" : tabTone[i]}`}><Ico d={tabIcon[i]} s={15} /></span>
            {data ? <span className="tnum mt-3 block font-display text-2xl font-extrabold">{data.filter(fn).length}</span> : <Skel className={`mb-1 mt-4 h-6 w-10 ${f === i ? "!bg-none !bg-white/15" : ""}`} />}
            <span className={`text-sm font-medium ${f === i ? "text-ink-300" : "text-ink-500"}`}>{label}</span>
          </button>
        ))}
      </div>
      <ErrorText>{err || error}</ErrorText>
      <Panel className="mt-2 overflow-hidden">
        {!data ? (error ? null : <SkelRows label="Loading orders" />) : shown.length === 0 ? (
          data?.length ? <Empty icon="receipt" title="Nothing here right now" text="No orders match this filter. Try another tab above." />
            : <Empty icon="bag" title="No orders yet" text="They appear here the moment a customer checks out on your storefront." />
        ) : (
          <ul className="divide-y divide-ink-100">
            {shown.map((o) => {
              const n = next[o.status];
              return (
                <li key={o.id} id={`order-${o.id}`}>
                  <button className={`flex w-full items-center gap-4 px-5 py-4 text-left transition-colors hover:bg-ink-50 ${open === o.id ? "bg-ink-50" : ""}`} aria-expanded={open === o.id} onClick={() => setOpen(open === o.id ? null : o.id)}>
                    <Avatar name={o.customer_name} size={40} />
                    <div className="min-w-0 flex-1"><p className="truncate font-semibold">{o.customer_name} <span className="font-normal text-ink-400">#{o.number}</span></p>
                      <p className="truncate text-sm text-ink-500">{o.city} · {new Date(o.created_at).toLocaleString(undefined, { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" })} · {o.items.reduce((a, i) => a + i.quantity, 0)} items</p></div>
                    <div className="hidden sm:block"><Badge v={o.status} /></div>
                    <span className="tnum w-24 text-right font-display font-bold sm:w-28">{formatPrice(o.total)}</span>
                    <span className={`text-ink-400 transition-transform ${open === o.id ? "rotate-90" : ""}`}>›</span>
                  </button>
                  {open === o.id && (
                    <div className="border-t border-ink-100 bg-ink-50/70 px-5 py-5">
                    {o.status !== "cancelled" && (
                      <ol className="mb-6 flex items-center" aria-label="Order progress">
                        {flow.map(([st, label], k) => {
                          const at = flow.findIndex(([x]) => x === o.status);
                          const done = k <= at;
                          return (
                            <li key={st} className="flex flex-1 items-center last:flex-none">
                              <span className="flex flex-col items-center gap-1.5">
                                <span className={`grid h-8 w-8 place-items-center rounded-full text-xs font-bold ${done ? "bg-leaf-600 text-white" : k === at + 1 ? "bg-marigold-500 text-ink-950 ring-4 ring-marigold-100" : "border-2 border-ink-200 bg-white text-ink-400"}`}>{done ? <Ico d={icons.check} s={14} /> : k + 1}</span>
                                <span className={`whitespace-nowrap text-[11px] font-semibold ${done ? "text-ink-900" : "text-ink-400"}`}>{label}</span>
                              </span>
                              {k < flow.length - 1 && <span className={`mx-1 mb-5 h-0.5 flex-1 rounded ${k < at ? "bg-leaf-600" : "bg-ink-200"}`} />}
                            </li>
                          );
                        })}
                      </ol>
                    )}
                    <div className="grid gap-6 md:grid-cols-2">
                      <div>
                        <h3 className="mb-3 text-sm font-semibold">Items</h3>
                        <ul className="space-y-2">
                          {o.items.map((i, k) => (
                            <li key={k} className="flex items-center gap-3 text-sm">
                              <div className="h-10 w-10 shrink-0 overflow-hidden rounded-lg bg-ink-200">
                                {/* eslint-disable-next-line @next/next/no-img-element */}
                                {i.image && <img src={mediaUrl(i.image)} alt="" className="h-full w-full object-cover" />}</div>
                              <span className="flex-1">{i.product_title} <span className="text-ink-500">{i.variant_title !== "Default" && `· ${i.variant_title}`} · {i.sku}</span></span>
                              <span className="tnum">{i.quantity} × {formatPrice(i.unit_price)}</span>
                            </li>
                          ))}
                        </ul>
                        <dl className="tnum mt-3 space-y-1 border-t border-ink-200 pt-3 text-sm">
                          <div className="flex justify-between"><dt className="text-ink-500">Subtotal</dt><dd>{formatPrice(o.subtotal)}</dd></div>
                          <div className="flex justify-between"><dt className="text-ink-500">Delivery</dt><dd>{formatPrice(o.shipping)}</dd></div>
                          <div className="flex justify-between font-semibold"><dt>Collect on delivery</dt><dd>{formatPrice(o.total)}</dd></div>
                        </dl>
                      </div>
                      <div className="rounded-2xl border border-ink-200 bg-white p-4 text-sm">
                        <h3 className="mb-2 font-semibold">Deliver to</h3>
                        <p>{o.customer_name}</p><p>{o.address}, {o.city}</p>
                        <p className="mt-1"><a className="font-medium underline" href={`tel:${o.phone}`}>{o.phone}</a></p>
                        {o.email && <p className="text-ink-500">{o.email}</p>}
                        {o.notes && <p className="mt-3 rounded-lg bg-white p-3 text-ink-700">“{o.notes}”</p>}
                        <p className="mt-3"><Badge v={o.payment_status}>{o.payment_status === "paid" ? "Cash collected" : "Not paid yet"}</Badge></p>
                        <div className="mt-4 flex flex-wrap gap-2">
                          {n && <Button variant="accent" onClick={() => move(o, n[0])}>{n[1]}</Button>}
                          {(o.status === "pending" || o.status === "confirmed" || o.status === "out_for_delivery") && <Button variant="ghost" onClick={() => move(o, "cancelled")}>Cancel order</Button>}
                        </div>
                      </div>
                    </div>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </Panel>
    </>
  );
}
