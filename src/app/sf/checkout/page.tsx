"use client";
import { useState, useRef, useEffect } from "react";
import { formatPrice } from "@/lib/api";
import { cartKey, detailText, ordersKey, sf, useCart } from "@/components/storefront/CartProvider";
import { usePrefix } from "@/components/storefront/StorePrefix";
import { PageLoading, Spinner } from "@/components/ui";
import CouponBox from "@/components/storefront/CouponBox";

const field = "w-full border border-ink-200 bg-surface px-3 py-3 sm:py-2.5 focus:border-ink-700 focus:outline-none focus:ring-2 focus:ring-marigold-500/40";

export default function Checkout() {
  const { cart, clear, refresh } = useCart();
  const prefix = usePrefix();
  const [f, setF] = useState({ name: "", phone: "", email: "", address: "", city: "", notes: "" });
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState<"cod" | "khalti">("cod");
  const [store, setStore] = useState<{ payment_mode?: "cod" | "khalti" | "both" } | null>(null);
  const lock = useRef(false); // blocks a second submit before the first request settles
  const set = (k: string) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setF({ ...f, [k]: e.target.value });
  useEffect(() => { sf<{ payment_mode?: "cod" | "khalti" | "both" }>("/store").then((r) => { if (r.ok) { setStore(r.data); if (r.data.payment_mode === "khalti") setPaymentMethod("khalti"); } }); }, []);

  if (!cart) return <PageLoading />;
  if (!cart.lines.length) return <div className="py-16 text-center sm:py-24"><p className="text-xl font-semibold">Your cart is empty</p><a href={`${prefix}/`} className="mt-3 inline-block underline">Back to the store</a></div>;

  async function submit(e: React.FormEvent) {
    e.preventDefault(); if (lock.current) return; lock.current = true; setBusy(true); setErr("");
    const token = localStorage.getItem(cartKey());
    const r = await sf<{ number: number; checkout_url?: string | null }>("/checkout", { method: "POST", token, json: { ...f, email: f.email || null, payment_method: paymentMethod } });
    if (r.ok) {
      if (paymentMethod === "khalti" && r.data.checkout_url) {
        const seen = JSON.parse(localStorage.getItem(ordersKey()) ?? "[]") as { number: number; phone: string }[];
        localStorage.setItem(ordersKey(), JSON.stringify([{ number: r.data.number, phone: f.phone }, ...seen.filter((o) => o.number !== r.data.number)].slice(0, 10)));
        clear(); window.location.href = r.data.checkout_url; return;
      }
      const seen = JSON.parse(localStorage.getItem(ordersKey()) ?? "[]") as { number: number; phone: string }[];
      localStorage.setItem(ordersKey(), JSON.stringify([{ number: r.data.number, phone: f.phone }, ...seen.filter((o) => o.number !== r.data.number)].slice(0, 10)));
      clear();
      window.location.href = `${prefix}/order/${r.data.number}?phone=${encodeURIComponent(f.phone)}&new=1`;
      return;
    }
    setErr(detailText(r.data.detail));
    if (r.status === 409) { await refresh(); }
    setBusy(false); lock.current = false;
  }

  const R = { borderRadius: "var(--r)" };
  const card = "border border-ink-200 bg-surface p-4 sm:p-6";
  const label = "mb-1.5 block text-sm font-medium";
  const opt = <span className="font-normal text-ink-500">(optional)</span>;
  const step = (n: number, title: string, sub?: string) => (
    <div className="mb-4 flex items-start gap-3 sm:mb-5">
      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-sm font-bold" style={{ background: "var(--brand)", color: "var(--on-brand)" }}>{n}</span>
      <div><h2 className="text-lg font-semibold leading-7">{title}</h2>{sub && <p className="text-sm text-ink-500">{sub}</p>}</div>
    </div>
  );
  const methods = [
    { v: "cod" as const, title: "Cash on delivery", sub: "Pay in cash when your order arrives", show: store?.payment_mode !== "khalti" },
    { v: "khalti" as const, title: "Pay with Khalti", sub: "Pay online now, securely via Khalti", show: store?.payment_mode === "khalti" || store?.payment_mode === "both" },
  ].filter((m) => m.show);
  const items = cart.lines.reduce((n, l) => n + l.quantity, 0);
  const subtotal = cart.lines.reduce((n, l) => n + Number(l.line_total), 0);

  return (
    <div className="mx-auto max-w-6xl">
      <div className="mb-5 sm:mb-8">
        <a href={`${prefix}/cart`} className="text-sm text-ink-500 hover:underline">← Back to cart</a>
        <h1 className="mt-1 text-2xl font-bold sm:mt-2 sm:text-3xl">Checkout</h1>
      </div>
      <div className="grid min-w-0 items-start gap-6 lg:grid-cols-[minmax(0,1fr)_380px] lg:gap-8">
        <form id="checkout" onSubmit={submit} className="space-y-4 sm:space-y-6">
          {err && <p role="alert" className="bg-magenta-100 px-4 py-3 text-sm text-magenta-600" style={R}>{err} {(err.includes("no longer available") || err.includes("Remove the code")) && <a href={`${prefix}/cart`} className="font-semibold underline">Review your cart</a>}</p>}
          <section className={card} style={R}>
            {step(1, "Contact", "We'll use this to confirm your order.")}
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block"><span className={label}>Full name</span><input required className={field} style={R} value={f.name} onChange={set("name")} autoComplete="name" /></label>
              <label className="block"><span className={label}>Phone number</span><input required inputMode="tel" className={field} style={R} value={f.phone} onChange={set("phone")} autoComplete="tel" placeholder="98XXXXXXXX" /><span className="mt-1 block text-xs text-ink-500">The seller calls this number before delivery.</span></label>
              <label className="block sm:col-span-2"><span className={label}>Email {opt}</span><input type="email" className={field} style={R} value={f.email} onChange={set("email")} autoComplete="email" placeholder="For order updates" /></label>
            </div>
          </section>
          <section className={card} style={R}>
            {step(2, "Delivery address")}
            <div className="grid gap-4 sm:grid-cols-[1fr_220px]">
              <label className="block"><span className={label}>Street address</span><input required className={field} style={R} value={f.address} onChange={set("address")} autoComplete="street-address" placeholder="Tole, ward, landmark" /></label>
              <label className="block"><span className={label}>City</span><input required className={field} style={R} value={f.city} onChange={set("city")} autoComplete="address-level2" /></label>
              <label className="block sm:col-span-2"><span className={label}>Note for the seller {opt}</span><textarea rows={3} maxLength={500} className={`${field} resize-none`} style={R} value={f.notes} onChange={set("notes")} placeholder="Delivery time, directions, gift message…" /></label>
            </div>
          </section>
          <section className={card} style={R}>
            {step(3, "Payment")}
            <div className="grid gap-3 sm:grid-cols-2" role="radiogroup">
              {methods.map((m) => {
                const on = paymentMethod === m.v;
                return (
                  <label key={m.v} className={`flex cursor-pointer items-start gap-3 border-2 p-4 transition ${on ? "" : "border-ink-200 hover:border-ink-300"}`} style={{ ...R, borderColor: on ? "var(--brand)" : undefined }}>
                    <input type="radio" name="payment" className="mt-1 accent-[var(--brand)]" checked={on} onChange={() => setPaymentMethod(m.v)} />
                    <span><span className="block font-semibold">{m.title}</span><span className="block text-sm text-ink-500">{m.sub}</span></span>
                  </label>
                );
              })}
            </div>
          </section>
        </form>
        <aside className={`${card} min-w-0 lg:sticky lg:top-24`} style={R}>
          <h2 className="flex items-baseline justify-between text-lg font-semibold">Order summary <span className="text-sm font-normal text-ink-500">{items} item{items === 1 ? "" : "s"}</span></h2>
          <ul aria-label="Items in your order" className="mt-4 max-h-64 divide-y divide-ink-100 overflow-y-auto overscroll-contain pr-2 text-sm">
            {cart.lines.map((l) => (
              <li key={l.variant_id} className="flex min-w-0 items-start justify-between gap-3 py-3">
                <span className="min-w-0"><span className="block break-words font-medium">{l.product_title}</span><span className="block text-xs text-ink-500">{l.variant_title !== "Default" ? `${l.variant_title} · ` : ""}Qty {l.quantity}</span></span>
                <span className="tnum shrink-0 font-medium">{formatPrice(l.line_total)}</span>
              </li>
            ))}
          </ul>
          <CouponBox />
          <dl className="tnum mt-4 space-y-2 border-t border-ink-200 pt-4 text-sm">
            <div className="flex justify-between"><dt className="text-ink-500">Subtotal</dt><dd>{formatPrice(subtotal)}</dd></div>
            {Number(cart.discount) > 0 && <div className="flex justify-between"><dt className="text-ink-500">Discount{cart.coupon_code ? ` (${cart.coupon_code})` : ""}</dt><dd className="font-medium text-emerald-700">−{formatPrice(cart.discount)}</dd></div>}
            <div className="flex justify-between"><dt className="text-ink-500">Delivery</dt><dd>{Number(cart.shipping) === 0 ? "Free" : formatPrice(cart.shipping)}</dd></div>
            <div className="flex justify-between border-t border-ink-100 pt-3 text-lg font-bold"><dt>Total</dt><dd>{formatPrice(cart.total)}</dd></div>
          </dl>
          <div aria-hidden className="sf-actionbar-space lg:hidden" />
          <div className="sf-actionbar fixed inset-x-0 bottom-0 z-40 border-t border-ink-100 bg-surface/95 px-4 pt-3 backdrop-blur-xl md:!pb-3 lg:hidden">
            <button form="checkout" disabled={busy} aria-busy={busy} className="sf-tap flex h-12 w-full items-center justify-center gap-2 font-semibold disabled:opacity-70" style={{ background: "var(--brand)", color: "var(--on-brand)", borderRadius: "var(--btn-r)" }}>{busy ? <><Spinner />Placing your order…</> : paymentMethod === "khalti" ? `Pay ${formatPrice(cart.total)}` : `Place order · ${formatPrice(cart.total)}`}</button>
          </div>
          <button form="checkout" disabled={busy} aria-busy={busy} className="mt-5 hidden w-full lg:flex items-center justify-center gap-2 py-3.5 font-semibold shadow-sm transition hover:brightness-110 disabled:opacity-70" style={{ background: "var(--brand)", color: "var(--on-brand)", borderRadius: "var(--btn-r)" }}>{busy ? <><Spinner />Placing your order…</> : paymentMethod === "khalti" ? `Pay ${formatPrice(cart.total)}` : `Place order · ${formatPrice(cart.total)}`}</button>
          <p className="mt-3 text-center text-xs text-ink-500">{paymentMethod === "cod" ? "No payment now — pay when it arrives." : "You'll be redirected to Khalti to pay."}</p>
        </aside>
      </div>
    </div>
  );
}
