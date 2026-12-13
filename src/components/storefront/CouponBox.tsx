"use client";
import { useState } from "react";
import { formatPrice } from "@/lib/api";
import { useCart } from "./CartProvider";

/** Discount code field for the cart and checkout. Shows the applied code with a remove button, or why it stopped working. */
export default function CouponBox() {
  const { cart, applyCoupon, removeCoupon } = useCart();
  const [code, setCode] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  if (!cart) return null;
  const R = { borderRadius: "var(--btn-r)" };

  async function run(fn: () => Promise<string | null>) {
    if (busy) return;
    setBusy(true); setErr("");
    const e = await fn();
    setBusy(false);
    if (e) setErr(e); else setCode("");
  }

  if (cart.coupon_code) {
    const ok = cart.coupon_ok;
    return (
      <div className="mt-4">
        <div className={`flex items-center justify-between gap-3 border px-3 py-2.5 text-sm ${ok ? "border-ink-200 bg-ink-50" : "border-magenta-600/40 bg-magenta-100"}`} style={{ borderRadius: "var(--r)" }}>
          <span className="min-w-0">
            <span className="block font-semibold tracking-wide">{cart.coupon_code}</span>
            <span className={`block text-xs ${ok ? "text-ink-500" : "text-magenta-600"}`}>
              {ok ? `${cart.coupon_note} · you save ${formatPrice(cart.discount)}` : `${cart.coupon_note}. You are not being discounted.`}
            </span>
          </span>
          <button type="button" disabled={busy} onClick={() => run(removeCoupon)} className="shrink-0 text-xs font-semibold text-ink-600 underline disabled:opacity-40" aria-label={`Remove code ${cart.coupon_code}`}>Remove</button>
        </div>
        {err && <p role="alert" className="mt-1.5 text-xs text-magenta-600">{err}</p>}
      </div>
    );
  }
  return (
    <form className="mt-4" onSubmit={(e) => { e.preventDefault(); if (code.trim()) run(() => applyCoupon(code.trim())); }}>
      <label htmlFor="coupon-code" className="mb-1.5 block text-xs font-medium text-ink-600">Discount code</label>
      <div className="flex gap-2">
        <input id="coupon-code" value={code} onChange={(e) => { setCode(e.target.value); setErr(""); }} maxLength={40} autoCapitalize="characters" autoComplete="off" spellCheck={false}
          placeholder="Enter code" aria-invalid={!!err} aria-describedby={err ? "coupon-err" : undefined}
          className="min-w-0 flex-1 border border-ink-200 bg-surface px-3 py-2 text-sm uppercase placeholder:normal-case focus:border-ink-700 focus:outline-none focus:ring-2 focus:ring-marigold-500/40" style={R} />
        <button type="submit" disabled={busy || !code.trim()} className="shrink-0 border border-ink-300 px-4 py-2 text-sm font-semibold transition hover:bg-ink-50 disabled:opacity-40" style={R}>{busy ? "Checking…" : "Apply"}</button>
      </div>
      {err && <p id="coupon-err" role="alert" className="mt-1.5 text-xs text-magenta-600">{err}</p>}
    </form>
  );
}
