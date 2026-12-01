"use client";
import { useState } from "react";
import { useStoreId } from "@/components/StoreShell";
import { Badge, Card, PageHeader, Panel } from "@/components/ui";
import { MyStore, Order, Overview, formatPrice } from "@/lib/api";
import { dash, storefrontLabel, storefrontUrl } from "@/lib/routes";
import { call, useLoad } from "@/lib/client";

export default function Home() {
  const id = useStoreId();
  const { data: stores } = useLoad(() => call<MyStore[]>("/stores/mine"));
  const { data: ov } = useLoad(() => call<Overview>("/store/overview", { storeId: id }), [id]);
  const { data: orders } = useLoad(() => call<Order[]>("/store/orders?limit=5", { storeId: id }), [id]);
  const [copied, setCopied] = useState(false);
  const store = stores?.find((s) => s.id === id);
  const url = store ? storefrontUrl(store.slug) : "";

  const steps = [
    { done: !!store?.logo_url, text: "Add your logo", href: dash(`/store/${id}/settings`) },
    { done: (ov?.published ?? 0) > 0, text: "Publish your first product", href: dash(`/store/${id}/products`) },
    { done: !!store && (Number(store.shipping_fee) > 0 || store.free_shipping_over !== null), text: "Set your delivery charge", href: dash(`/store/${id}/settings`) },
  ];
  const stats = [
    { label: "New orders", value: ov?.pending_orders ?? "-", warn: !!ov?.pending_orders },
    { label: "Being delivered", value: ov?.open_orders ?? "-" },
    { label: "Cash collected", value: ov ? formatPrice(ov.revenue) : "-" },
    { label: "Running low on stock", value: ov?.low_stock ?? "-" },
  ];

  return (
    <>
      <PageHeader title={store?.name ?? "Overview"} sub="How your store is doing right now." />

      {store && (
        <Card className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <div><p className="text-sm text-ink-500">Your storefront address</p>
            <a href={url} target="_blank" rel="noreferrer" className="font-display text-xl font-bold underline-offset-2 hover:underline">{storefrontLabel(store.slug)}</a></div>
          <button className="rounded-lg border border-ink-200 px-4 py-2 text-sm font-semibold hover:bg-ink-100"
            onClick={() => { navigator.clipboard.writeText(url); setCopied(true); setTimeout(() => setCopied(false), 1800); }}>{copied ? "Copied" : "Copy link"}</button>
        </Card>
      )}

      <dl className="mb-6 grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-ink-200 bg-ink-200 lg:grid-cols-4">
        {stats.map((s) => (
          <div key={s.label} className="bg-white px-5 py-4">
            <dd className={`font-display text-3xl font-bold tnum ${s.warn ? "text-magenta-600" : ""}`}>{s.value}</dd>
            <dt className="text-sm text-ink-500">{s.label}</dt>
          </div>
        ))}
      </dl>

      <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
        <Panel className="overflow-hidden">
          <div className="flex items-center justify-between border-b border-ink-100 px-5 py-3"><h2 className="font-semibold">Latest orders</h2><a href={dash(`/store/${id}/orders`)} className="text-sm font-medium underline">See all</a></div>
          {!orders?.length ? (
            <p className="px-5 py-12 text-center text-sm text-ink-500">No orders yet. Share your storefront link to get the first one.</p>
          ) : (
            <ul className="divide-y divide-ink-100">
              {orders.map((o) => (
                <li key={o.id} className="flex items-center justify-between px-5 py-3 text-sm">
                  <div><p className="font-semibold">#{o.number} · {o.customer_name}</p><p className="text-ink-500">{o.city}</p></div>
                  <div className="flex items-center gap-4"><Badge v={o.status} /><span className="tnum w-28 text-right font-semibold">{formatPrice(o.total)}</span></div>
                </li>
              ))}
            </ul>
          )}
        </Panel>
        <Card className="h-fit">
          <h2 className="mb-3 font-semibold">Get set up</h2>
          <ul className="space-y-3">
            {steps.map((s) => (
              <li key={s.text}><a href={s.href} className="flex items-center gap-3 text-sm">
                <span className={`grid h-6 w-6 place-items-center rounded-full border-2 text-xs ${s.done ? "border-leaf-600 bg-leaf-600 text-white" : "border-ink-300"}`}>{s.done ? "✓" : ""}</span>
                <span className={s.done ? "text-ink-400 line-through" : "font-medium"}>{s.text}</span></a></li>
            ))}
          </ul>
        </Card>
      </div>
    </>
  );
}
