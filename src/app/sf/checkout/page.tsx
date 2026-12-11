"use client";
import { useState, useRef } from "react";
import { formatPrice } from "@/lib/api";
import { cartKey, detailText, ordersKey, sf, useCart } from "@/components/storefront/CartProvider";
import { usePrefix } from "@/components/storefront/StorePrefix";
import { PageLoading, Spinner } from "@/components/ui";

const field = "w-full border border-ink-200 bg-surface px-3 py-2.5 focus:border-ink-700 focus:outline-none focus:ring-2 focus:ring-marigold-500/40";

export default function Checkout() {
  const { cart, clear, refresh } = useCart();
  const prefix = usePrefix();
  const [f, setF] = useState({ name: "", phone: "", email: "", address: "", city: "", notes: "" });
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const lock = useRef(false); // blocks a second submit before the first request settles
  const set = (k: string) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setF({ ...f, [k]: e.target.value });

  if (!cart) return <PageLoading />;
  if (!cart.lines.length) return <div className="py-24 text-center"><p className="text-xl font-semibold">Your cart is empty</p><a href={`${prefix}/`} className="mt-3 inline-block underline">Back to the store</a></div>;

  async function submit(e: React.FormEvent) {
    e.preventDefault(); if (lock.current) return; lock.current = true; setBusy(true); setErr("");
    const token = localStorage.getItem(cartKey());
    const r = await sf<{ number: number }>("/checkout", { method: "POST", token, json: { ...f, email: f.email || null } });
    if (r.ok) {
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

  return (
    <div className="grid gap-10 lg:grid-cols-[1fr_360px]">
      <form onSubmit={submit} className="space-y-5">
        <h1 className="text-3xl font-bold">Delivery details</h1>
        {err && <p role="alert" className="bg-magenta-100 px-3 py-2 text-sm text-magenta-600" style={{ borderRadius: "var(--r)" }}>{err} {err.includes("no longer available") && <a href={`${prefix}/cart`} className="font-semibold underline">Review your cart</a>}</p>}
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block text-sm"><span className="mb-1.5 block font-medium">Full name</span><input required className={field} style={{ borderRadius: "var(--r)" }} value={f.name} onChange={set("name")} autoComplete="name" /></label>
          <label className="block text-sm"><span className="mb-1.5 block font-medium">Phone number</span><input required inputMode="tel" className={field} style={{ borderRadius: "var(--r)" }} value={f.phone} onChange={set("phone")} autoComplete="tel" placeholder="98XXXXXXXX" /><span className="mt-1 block text-xs text-ink-500">The seller calls this number before delivery.</span></label>
        </div>
        <label className="block text-sm"><span className="mb-1.5 block font-medium">Email <span className="font-normal text-ink-500">(optional)</span></span><input type="email" className={field} style={{ borderRadius: "var(--r)" }} value={f.email} onChange={set("email")} autoComplete="email" /></label>
        <div className="grid gap-4 sm:grid-cols-[1fr_200px]">
          <label className="block text-sm"><span className="mb-1.5 block font-medium">Street address</span><input required className={field} style={{ borderRadius: "var(--r)" }} value={f.address} onChange={set("address")} autoComplete="street-address" placeholder="Tole, ward, landmark" /></label>
          <label className="block text-sm"><span className="mb-1.5 block font-medium">City</span><input required className={field} style={{ borderRadius: "var(--r)" }} value={f.city} onChange={set("city")} autoComplete="address-level2" /></label>
        </div>
        <label className="block text-sm"><span className="mb-1.5 block font-medium">Note for the seller <span className="font-normal text-ink-500">(optional)</span></span><textarea rows={3} maxLength={500} className={field} style={{ borderRadius: "var(--r)" }} value={f.notes} onChange={set("notes")} /></label>
        <div className="bg-ink-50 p-4 text-sm" style={{ borderRadius: "var(--r)" }}><p className="font-semibold">Payment: cash on delivery</p><p className="text-ink-600">Nothing is charged now. Pay the delivery person when your order arrives.</p></div>
        <button disabled={busy} aria-busy={busy} className="flex w-full items-center justify-center gap-2 py-3.5 font-semibold disabled:opacity-70" style={{ background: "var(--brand)", color: "var(--on-brand)", borderRadius: "var(--btn-r)" }}>{busy ? <><Spinner />Placing your order…</> : `Place order · ${formatPrice(cart.total)}`}</button>
      </form>
      <aside className="h-fit border border-ink-200 bg-surface p-6" style={{ borderRadius: "var(--r)" }}>
        <h2 className="text-lg font-semibold">Your order</h2>
        <ul className="mt-4 space-y-2 text-sm">
          {cart.lines.map((l) => <li key={l.variant_id} className="flex justify-between gap-3"><span>{l.quantity} × {l.product_title}{l.variant_title !== "Default" ? ` (${l.variant_title})` : ""}</span><span className="tnum">{formatPrice(l.line_total)}</span></li>)}
        </ul>
        <dl className="tnum mt-4 space-y-1 border-t border-ink-100 pt-3 text-sm">
          <div className="flex justify-between"><dt className="text-ink-500">Delivery</dt><dd>{Number(cart.shipping) === 0 ? "Free" : formatPrice(cart.shipping)}</dd></div>
          <div className="flex justify-between text-base font-semibold"><dt>Total</dt><dd>{formatPrice(cart.total)}</dd></div>
        </dl>
      </aside>
    </div>
  );
}
