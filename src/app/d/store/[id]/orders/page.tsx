"use client";
import { useState } from "react";
import { useStoreId } from "@/components/StoreShell";
import { Badge, Button, ErrorText, PageHeader, Panel } from "@/components/ui";
import { Order, OrderStatus, formatPrice, mediaUrl } from "@/lib/api";
import { call, useLoad } from "@/lib/client";

const filters: [string, (o: Order) => boolean][] = [
  ["All", () => true],
  ["New", (o) => o.status === "pending"],
  ["In progress", (o) => o.status === "confirmed" || o.status === "out_for_delivery"],
  ["Delivered", (o) => o.status === "delivered"],
  ["Cancelled", (o) => o.status === "cancelled"],
];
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
      <PageHeader title="Orders" sub="Customers pay in cash when the order arrives." />
      <div className="mb-4 flex flex-wrap gap-2" role="tablist">
        {filters.map(([label, fn], i) => (
          <button key={label} role="tab" aria-selected={f === i} onClick={() => setF(i)}
            className={`rounded-full px-4 py-1.5 text-sm font-medium ${f === i ? "bg-ink-900 text-white" : "bg-white text-ink-700 ring-1 ring-ink-200 hover:bg-ink-100"}`}>
            {label}{data ? ` (${data.filter(fn).length})` : ""}
          </button>
        ))}
      </div>
      <ErrorText>{err || error}</ErrorText>
      <Panel className="mt-2 overflow-hidden">
        {shown.length === 0 ? (
          <p className="px-6 py-14 text-center text-sm text-ink-500">{data?.length ? "No orders in this view." : "No orders yet. They appear here the moment a customer checks out."}</p>
        ) : (
          <ul className="divide-y divide-ink-100">
            {shown.map((o) => {
              const n = next[o.status];
              return (
                <li key={o.id}>
                  <button className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left hover:bg-ink-50" aria-expanded={open === o.id} onClick={() => setOpen(open === o.id ? null : o.id)}>
                    <div><p className="font-semibold">#{o.number} · {o.customer_name}</p>
                      <p className="text-sm text-ink-500">{new Date(o.created_at).toLocaleString()} · {o.items.reduce((a, i) => a + i.quantity, 0)} items</p></div>
                    <div className="flex items-center gap-3"><Badge v={o.status} /><span className="tnum w-28 text-right font-semibold">{formatPrice(o.total)}</span></div>
                  </button>
                  {open === o.id && (
                    <div className="grid gap-6 bg-ink-50 px-5 py-5 md:grid-cols-2">
                      <div>
                        <h3 className="mb-2 text-sm font-semibold">Items</h3>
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
                      <div className="text-sm">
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
