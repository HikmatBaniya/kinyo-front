"use client";
import { useEffect, useState } from "react";
import { useParams, useSearchParams } from "next/navigation";
import { Order, OrderStatus, formatPrice, mediaUrl, optimizedMediaSrcSet } from "@/lib/api";
import { detailText, sf } from "@/components/storefront/CartProvider";
import { usePrefix } from "@/components/storefront/StorePrefix";

const stages: [OrderStatus, string, string][] = [
  ["pending", "Order placed", "The seller has your order and will confirm it soon."],
  ["confirmed", "Confirmed", "The seller confirmed your order and is packing it."],
  ["out_for_delivery", "Out for delivery", "Keep your phone nearby and cash ready."],
  ["delivered", "Delivered", "Thank you for your order."],
];

export default function OrderPage() {
  const { number } = useParams<{ number: string }>();
  const sp = useSearchParams();
  const prefix = usePrefix();
  const [phone, setPhone] = useState(sp.get("phone") ?? "");
  const [order, setOrder] = useState<Order | null>(null);
  const [err, setErr] = useState("");
  const [retrying, setRetrying] = useState(false);
  const fresh = sp.get("new") === "1";
  const paymentReturn = sp.get("payment");

  async function load(p: string) {
    setErr("");
    await sf(`/orders/${number}/payment?phone=${encodeURIComponent(p)}`);
    const r = await sf<Order>(`/orders/${number}?phone=${encodeURIComponent(p)}`);
    if (r.ok) setOrder(r.data); else setErr(detailText(r.data.detail));
  }
  async function retryPayment() {
    if (!order || retrying) return;
    setRetrying(true); setErr("");
    const r = await sf<{ checkout_url: string | null }>(`/orders/${order.number}/payment/checkout?phone=${encodeURIComponent(phone)}`, { method: "POST" });
    if (r.ok && r.data.checkout_url) { window.location.href = r.data.checkout_url; return; }
    setErr(detailText(r.data.detail)); setRetrying(false);
  }
  useEffect(() => {
    const p = sp.get("phone");
    if (!p) return;
    load(p);
    const t = setInterval(() => load(p), 20000); // pick up status changes without a manual refresh
    return () => clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (!order)
    return (
      <form className="mx-auto max-w-sm py-16" onSubmit={(e) => { e.preventDefault(); load(phone); }}>
        <h1 className="text-2xl font-bold">Track order #{number}</h1>
        <p className="mt-1 text-sm text-ink-500">Enter the phone number you used at checkout.</p>
        <input required inputMode="tel" value={phone} onChange={(e) => setPhone(e.target.value)} className="mt-4 w-full border border-ink-200 px-3 py-2.5" style={{ borderRadius: "var(--r)" }} aria-label="Phone number" />
        {err && <p role="alert" className="mt-2 text-sm text-magenta-600">{err}</p>}
        <button className="mt-4 w-full py-3 font-semibold" style={{ background: "var(--brand)", color: "var(--on-brand)", borderRadius: "var(--btn-r)" }}>Find my order</button>
      </form>
    );

  const cancelled = order.status === "cancelled";
  const at = stages.findIndex(([s]) => s === order.status);
  return (
    <div className="mx-auto max-w-2xl">
      {fresh && <div className="mb-8 bg-leaf-100 p-5" style={{ borderRadius: "var(--r)" }}><p className="font-display text-2xl font-bold text-leaf-600">Order placed. Thank you, {order.customer_name.split(" ")[0]}.</p>
        <p className="mt-1 text-sm text-ink-700">Your order number is <b>#{order.number}</b>. Save it, with your phone number, to check progress here any time.</p></div>}
      <h1 className="text-2xl font-bold sm:text-3xl">Order #{order.number}</h1>
      {paymentReturn === "success" && order.payment_status === "paid" && <p className="mt-3 rounded-xl bg-leaf-100 px-4 py-3 text-sm text-leaf-600">Khalti payment verified successfully.</p>}
      {paymentReturn === "cancelled" && order.payment_status !== "paid" && <div className="mt-3 rounded-xl border border-marigold-500/20 bg-marigold-100 px-4 py-3 text-sm text-ink-800"><p className="font-semibold">Payment cancelled. Your order is still saved.</p><p className="mt-1">Nothing was charged. You can try Khalti again below or contact the store.</p></div>}
      {cancelled ? <p className="mt-4 bg-magenta-100 px-4 py-3 text-magenta-600" style={{ borderRadius: "var(--r)" }}>This order was cancelled.</p> : (
        <ol className="mt-6 space-y-4 border-l-2 border-ink-200 pl-6">
          {stages.map(([s, name, text], i) => (
            <li key={s} className="relative">
              <span className={`absolute -left-[33px] top-1 grid h-4 w-4 place-items-center rounded-full ${i <= at ? "" : "bg-ink-200"}`} style={i <= at ? { background: "var(--brand)" } : undefined} />
              <p className={`font-semibold ${i > at ? "text-ink-400" : ""}`}>{name}</p>{i === at && <p className="text-sm text-ink-600">{text}</p>}
            </li>
          ))}
        </ol>
      )}
      <ul className="mt-8 divide-y divide-ink-100 border-y border-ink-100">
        {order.items.map((i, k) => (
          <li key={k} className="flex items-center gap-3 py-3 text-sm">
            <div className="h-14 w-12 shrink-0 overflow-hidden bg-ink-100">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              {i.image && <img src={mediaUrl(i.image)} srcSet={optimizedMediaSrcSet(i.image)} sizes="48px" alt="" loading="lazy" decoding="async" className="h-full w-full object-cover" />}
            </div>
            <span className="flex-1">{i.product_title}{i.variant_title !== "Default" && <span className="text-ink-500"> · {i.variant_title}</span>}<br /><span className="text-ink-500">{i.quantity} × {formatPrice(i.unit_price)}</span></span>
            <span className="tnum font-semibold">{formatPrice(i.line_total)}</span>
          </li>
        ))}
      </ul>
      <dl className="tnum mt-4 space-y-1 text-sm">
        <div className="flex justify-between"><dt className="text-ink-500">Subtotal</dt><dd>{formatPrice(order.subtotal)}</dd></div>
        {Number(order.discount) > 0 && <div className="flex justify-between"><dt className="text-ink-500">Discount{order.coupon_code ? ` (${order.coupon_code})` : ""}</dt><dd className="font-medium text-emerald-700">−{formatPrice(order.discount)}</dd></div>}
        <div className="flex justify-between"><dt className="text-ink-500">Delivery</dt><dd>{Number(order.shipping) === 0 ? "Free" : formatPrice(order.shipping)}</dd></div>
        <div className="flex justify-between text-base font-semibold"><dt>{order.payment_status === "paid" ? (order.payment_method === "khalti" ? "Paid with Khalti" : "Paid in cash") : order.payment_method === "khalti" ? "Khalti payment pending" : "Pay on delivery"}</dt><dd>{formatPrice(order.total)}</dd></div>
      </dl>
      {order.payment_method === "khalti" && order.payment_status === "unpaid" && order.status !== "cancelled" && <div className="mt-5 rounded-2xl border border-ink-200 bg-ink-50 p-4"><p className="text-sm font-semibold">Finish paying for this order</p><p className="mt-1 text-xs text-ink-500">Your order is saved, but the payment has not been confirmed yet.</p><button type="button" disabled={retrying} onClick={retryPayment} className="mt-3 rounded-xl px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-60" style={{ background: "var(--brand)", borderRadius: "var(--btn-r)" }}>{retrying ? "Opening Khalti…" : "Try Khalti again"}</button>{err && <p role="alert" className="mt-2 text-sm text-magenta-600">{err}</p>}</div>}
      <p className="mt-6 text-sm text-ink-600">Delivering to {order.address}, {order.city}.</p>
      <p className="mt-6 text-xs text-ink-500">This page updates by itself. To come back later, use Track order in the menu with order #{order.number} and your phone number.</p>
      <a href={`${prefix}/`} className="mt-4 inline-block font-semibold underline">Continue shopping</a>
    </div>
  );
}
