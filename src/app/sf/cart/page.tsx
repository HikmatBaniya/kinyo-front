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
      <div className="py-16 text-center sm:py-24">
        <h1 className="text-2xl font-bold sm:text-3xl">Your cart is empty</h1>
        <p className="mt-2 text-ink-500">Add something you like and it will wait here.</p>
        <a href={`${prefix}/`} className="mt-6 inline-block px-6 py-3 font-semibold" style={{ background: "var(--brand)", color: "var(--on-brand)", borderRadius: "var(--btn-r)" }}>Browse products</a>
      </div>
    );
  const blocked = cart.lines.some((l) => !l.ok);
  const toFree = cart.free_shipping_over ? Number(cart.free_shipping_over) - (Number(cart.subtotal) - Number(cart.discount)) : 0;

  return (
    <div className="grid min-w-0 gap-6 lg:grid-cols-[minmax(0,1fr)_360px] lg:gap-10">
      <div>
        <h1 className="mb-4 text-2xl font-bold sm:mb-6 sm:text-3xl">Your cart <span className="text-base font-medium text-ink-500 sm:hidden">· {cart.lines.reduce((n, l) => n + l.quantity, 0)}</span></h1>
        {err && <p role="alert" className="mb-4 rounded-lg bg-magenta-100 px-3 py-2 text-sm text-magenta-600">{err}</p>}
        <ul className="divide-y divide-ink-100 border-y border-ink-100">
          {cart.lines.map((l) => (
            <li key={l.variant_id} className="flex min-w-0 gap-3 py-4 sm:gap-4 sm:py-5">
              <a href={`${prefix}/products/${l.product_slug}`} className="h-20 w-16 shrink-0 overflow-hidden bg-ink-100 sm:h-24 sm:w-20" style={{ borderRadius: "var(--r)" }}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                {l.image ? <img src={mediaUrl(l.image)} srcSet={optimizedMediaSrcSet(l.image)} sizes="48px" alt="" loading="lazy" decoding="async" className="h-full w-full object-cover" /> : <Placeholder text={l.product_title} className="!text-xl" />}
              </a>
              <div className="flex min-w-0 flex-1 flex-col justify-between gap-3">
                <div className="flex min-w-0 flex-col gap-1 sm:flex-row sm:justify-between sm:gap-3">
                  <div className="min-w-0"><a href={`${prefix}/products/${l.product_slug}`} className="break-words font-semibold">{l.product_title}</a>
                    {l.variant_title !== "Default" && <p className="text-sm text-ink-500">{l.variant_title}</p>}
                    {!l.ok && <p className="mt-1 text-sm font-medium text-magenta-600">{l.available === 0 ? "Sold out" : `Only ${l.available} left`}. Lower the quantity or remove it.</p>}</div>
                  <p className="tnum shrink-0 text-sm font-semibold sm:text-base">{formatPrice(l.line_total)}</p>
                </div>
                <div className="flex flex-wrap items-center gap-x-3 gap-y-2 sm:gap-4">
                  <div className="flex h-9 items-center rounded-full border border-ink-200 sm:h-auto sm:rounded-lg" role="group" aria-label={`Quantity of ${l.product_title}`}>
                    <button className="sf-tap h-full px-3 disabled:opacity-30 sm:py-1.5" aria-label="Fewer" disabled={busy} onClick={() => run(async () => setErr((await setQty(l.variant_id, l.quantity - 1)) ?? ""))}>−</button>
                    <span className="tnum w-8 text-center">{l.quantity}</span>
                    <button className="sf-tap h-full px-3 disabled:opacity-30 sm:py-1.5" aria-label="More" disabled={busy || (l.available !== null && l.quantity >= l.available)} onClick={() => run(async () => setErr((await setQty(l.variant_id, l.quantity + 1)) ?? ""))}>+</button>
                  </div>
                  <button className="text-sm text-ink-500 underline disabled:opacity-40" disabled={busy} onClick={() => run(async () => setErr((await setQty(l.variant_id, 0)) ?? ""))}>Remove</button>
                  <span className="tnum ml-auto text-right text-xs text-ink-500 sm:text-sm">{formatPrice(l.unit_price)} each</span>
                </div>
              </div>
            </li>
          ))}
        </ul>
      </div>
      <aside className="h-fit min-w-0 border border-ink-200 bg-surface p-4 sm:p-6 lg:sticky lg:top-24" style={{ borderRadius: "var(--r)" }}>
        <h2 className="text-lg font-semibold">Order summary</h2>
        <CouponBox />
        <dl className="tnum mt-4 space-y-2 text-sm">
          <div className="flex justify-between gap-3"><dt className="text-ink-500">Subtotal</dt><dd className="shrink-0 text-right">{formatPrice(cart.subtotal)}</dd></div>
          {Number(cart.discount) > 0 && <div className="flex justify-between gap-3"><dt className="min-w-0 break-words text-ink-500">Discount{cart.coupon_code ? ` (${cart.coupon_code})` : ""}</dt><dd className="shrink-0 text-right font-medium text-emerald-700">−{formatPrice(cart.discount)}</dd></div>}
          <div className="flex justify-between gap-3"><dt className="text-ink-500">Delivery</dt><dd className="shrink-0 text-right">{Number(cart.shipping) === 0 ? "Free" : formatPrice(cart.shipping)}</dd></div>
          <div className="flex justify-between gap-3 border-t border-ink-100 pt-3 text-base font-semibold"><dt>Pay on delivery</dt><dd className="shrink-0 text-right">{formatPrice(cart.total)}</dd></div>
        </dl>
        {toFree > 0 && Number(cart.shipping) > 0 && <p className="mt-3 rounded-lg bg-marigold-100 px-3 py-2 text-xs text-marigold-600">Add {formatPrice(toFree)} more for free delivery.</p>}
        <div aria-hidden className="sf-actionbar-space lg:hidden" />
        <div className="sf-actionbar fixed inset-x-0 bottom-[calc(3.5rem+env(safe-area-inset-bottom))] z-30 flex items-center gap-3 border-t border-ink-100 bg-surface/95 px-4 !pb-3 pt-3 backdrop-blur-xl md:bottom-0 lg:hidden">
          <div className="min-w-0"><p className="text-xs text-ink-500">Total</p><p className="tnum truncate text-lg font-bold leading-tight">{formatPrice(cart.total)}</p></div>
          <a href={blocked ? undefined : `${prefix}/checkout`} aria-disabled={blocked} className={`sf-tap ml-auto flex h-12 flex-1 items-center justify-center font-semibold ${blocked ? "pointer-events-none opacity-40" : ""}`} style={{ background: "var(--brand)", color: "var(--on-brand)", borderRadius: "var(--btn-r)" }}>Checkout</a>
        </div>
        <a href={blocked ? undefined : `${prefix}/checkout`} aria-disabled={blocked}
          className={`mt-5 hidden py-3.5 lg:block text-center font-semibold ${blocked ? "pointer-events-none opacity-40" : ""}`} style={{ background: "var(--brand)", color: "var(--on-brand)", borderRadius: "var(--btn-r)" }}>Checkout</a>
        <p className="mt-3 text-center text-xs text-ink-500">You pay in cash when the order arrives.</p>
      </aside>
    </div>
  );
}
