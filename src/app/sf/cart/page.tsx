"use client";
import { useState } from "react";
import { Placeholder } from "@/components/ui";
import { formatPrice, mediaUrl, optimizedMediaSrcSet } from "@/lib/api";
import { useCart } from "@/components/storefront/CartProvider";
import { usePrefix } from "@/components/storefront/StorePrefix";
import { useBusy } from "@/lib/client";
import { PageLoading } from "@/components/ui";
import CouponBox from "@/components/storefront/CouponBox";

export default function CartPage() {
  const { cart, setQty } = useCart();
  const prefix = usePrefix();
  const [busy, run] = useBusy();
  const [err, setErr] = useState("");
  if (!cart) return <PageLoading label="Loading your cart…" />;
  if (!cart.lines.length)
    return (
      <div className="py-24 text-center">
        <h1 className="text-3xl font-bold">Your cart is empty</h1>
        <p className="mt-2 text-ink-500">Add something you like and it will wait here.</p>
        <a href={`${prefix}/`} className="mt-6 inline-block px-6 py-3 font-semibold" style={{ background: "var(--brand)", color: "var(--on-brand)", borderRadius: "var(--btn-r)" }}>Browse products</a>
      </div>
    );
  const blocked = cart.lines.some((l) => !l.ok);
  const toFree = cart.free_shipping_over ? Number(cart.free_shipping_over) - (Number(cart.subtotal) - Number(cart.discount)) : 0;

  return (
    <div className="grid gap-10 lg:grid-cols-[1fr_360px]">
      <div>
        <h1 className="mb-6 text-3xl font-bold">Your cart</h1>
        {err && <p role="alert" className="mb-4 rounded-lg bg-magenta-100 px-3 py-2 text-sm text-magenta-600">{err}</p>}
        <ul className="divide-y divide-ink-100 border-y border-ink-100">
          {cart.lines.map((l) => (
            <li key={l.variant_id} className="flex gap-4 py-5">
              <a href={`${prefix}/products/${l.product_slug}`} className="h-24 w-20 shrink-0 overflow-hidden bg-ink-100" style={{ borderRadius: "var(--r)" }}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                {l.image ? <img src={mediaUrl(l.image)} srcSet={optimizedMediaSrcSet(l.image)} sizes="48px" alt="" loading="lazy" decoding="async" className="h-full w-full object-cover" /> : <Placeholder text={l.product_title} className="!text-xl" />}
              </a>
              <div className="flex flex-1 flex-col justify-between">
                <div className="flex justify-between gap-3">
                  <div><a href={`${prefix}/products/${l.product_slug}`} className="font-semibold">{l.product_title}</a>
                    {l.variant_title !== "Default" && <p className="text-sm text-ink-500">{l.variant_title}</p>}
                    {!l.ok && <p className="mt-1 text-sm font-medium text-magenta-600">{l.available === 0 ? "Sold out" : `Only ${l.available} left`}. Lower the quantity or remove it.</p>}</div>
                  <p className="tnum font-semibold">{formatPrice(l.line_total)}</p>
                </div>
                <div className="flex items-center gap-4">
                  <div className="flex items-center rounded-lg border border-ink-200" role="group" aria-label={`Quantity of ${l.product_title}`}>
                    <button className="px-3 py-1.5 disabled:opacity-30" aria-label="Fewer" disabled={busy} onClick={() => run(async () => setErr((await setQty(l.variant_id, l.quantity - 1)) ?? ""))}>−</button>
                    <span className="tnum w-8 text-center">{l.quantity}</span>
                    <button className="px-3 py-1.5 disabled:opacity-30" aria-label="More" disabled={busy || (l.available !== null && l.quantity >= l.available)} onClick={() => run(async () => setErr((await setQty(l.variant_id, l.quantity + 1)) ?? ""))}>+</button>
                  </div>
                  <button className="text-sm text-ink-500 underline disabled:opacity-40" disabled={busy} onClick={() => run(async () => setErr((await setQty(l.variant_id, 0)) ?? ""))}>Remove</button>
                  <span className="tnum ml-auto text-sm text-ink-500">{formatPrice(l.unit_price)} each</span>
                </div>
              </div>
            </li>
          ))}
        </ul>
      </div>
      <aside className="h-fit border border-ink-200 bg-surface p-6" style={{ borderRadius: "var(--r)" }}>
        <h2 className="text-lg font-semibold">Order summary</h2>
        <CouponBox />
        <dl className="tnum mt-4 space-y-2 text-sm">
          <div className="flex justify-between"><dt className="text-ink-500">Subtotal</dt><dd>{formatPrice(cart.subtotal)}</dd></div>
          {Number(cart.discount) > 0 && <div className="flex justify-between"><dt className="text-ink-500">Discount{cart.coupon_code ? ` (${cart.coupon_code})` : ""}</dt><dd className="font-medium text-emerald-700">−{formatPrice(cart.discount)}</dd></div>}
          <div className="flex justify-between"><dt className="text-ink-500">Delivery</dt><dd>{Number(cart.shipping) === 0 ? "Free" : formatPrice(cart.shipping)}</dd></div>
          <div className="flex justify-between border-t border-ink-100 pt-3 text-base font-semibold"><dt>Pay on delivery</dt><dd>{formatPrice(cart.total)}</dd></div>
        </dl>
        {toFree > 0 && Number(cart.shipping) > 0 && <p className="mt-3 rounded-lg bg-marigold-100 px-3 py-2 text-xs text-marigold-600">Add {formatPrice(toFree)} more for free delivery.</p>}
        <a href={blocked ? undefined : `${prefix}/checkout`} aria-disabled={blocked}
          className={`mt-5 block py-3.5 text-center font-semibold ${blocked ? "pointer-events-none opacity-40" : ""}`} style={{ background: "var(--brand)", color: "var(--on-brand)", borderRadius: "var(--btn-r)" }}>Checkout</a>
        <p className="mt-3 text-center text-xs text-ink-500">You pay in cash when the order arrives.</p>
      </aside>
    </div>
  );
}
