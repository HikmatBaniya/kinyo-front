"use client";
import { useState } from "react";
import { Variant, formatPrice } from "@/lib/api";
import { useBusy } from "@/lib/client";
import { Spinner } from "./ui";
import { useCart } from "./storefront/CartProvider";

export default function VariantPicker({ variants, currency }: { variants: Variant[]; currency: string }) {
  const { add, cart } = useCart();
  const first = variants.find((v) => !v.track_inventory || v.on_hand - v.reserved > 0) ?? variants[0];
  const [sel, setSel] = useState(first.id);
  const [qty, setQty] = useState(1);
  const [err, setErr] = useState("");
  const [busy, run] = useBusy();
  const v = variants.find((x) => x.id === sel)!;
  const left = v.on_hand - v.reserved;
  const out = v.track_inventory && left <= 0;
  const inCart = cart?.lines.find((l) => l.variant_id === sel)?.quantity ?? 0;
  const max = v.track_inventory ? Math.max(left - inCart, 0) : 99;

  return (
    <div>
      <p className="flex flex-wrap items-baseline gap-x-3">
        <span className="tnum font-display text-2xl font-bold sm:text-3xl" style={{ color: "var(--brand-ink)" }}>{formatPrice(v.price, currency)}</span>
        {v.compare_at_price && Number(v.compare_at_price) > Number(v.price) && (<>
          <s className="tnum text-lg text-ink-400">{formatPrice(v.compare_at_price, currency)}</s>
          <span className="rounded-full bg-magenta-100 px-2 py-0.5 text-xs font-bold text-magenta-600">Save {Math.round((1 - Number(v.price) / Number(v.compare_at_price)) * 100)}%</span>
        </>)}
      </p>
      {variants.length > 1 && (
        <fieldset className="mt-5 sm:mt-6"><legend className="mb-2 text-sm font-medium">Option</legend>
          <div className="flex flex-wrap gap-2">
            {variants.map((x) => {
              const gone = x.track_inventory && x.on_hand - x.reserved <= 0;
              return (
                <button key={x.id} type="button" onClick={() => { setSel(x.id); setQty(1); setErr(""); }} aria-pressed={sel === x.id}
                  className={`border px-4 py-2 text-sm font-medium ${sel === x.id ? "border-transparent" : "border-ink-200 hover:border-ink-400"} ${gone ? "line-through opacity-50" : ""}`}
                  style={{ borderRadius: "var(--r)", ...(sel === x.id ? { background: "var(--brand)", color: "var(--on-brand)" } : {}) }}>{x.title}</button>
              );
            })}
          </div>
        </fieldset>
      )}
      <p className={`mt-4 text-sm ${out ? "text-magenta-600" : left <= 3 && v.track_inventory ? "text-marigold-600" : "text-leaf-600"}`}>
        {out ? "Sold out" : v.track_inventory && left <= 3 ? `Only ${left} left` : "In stock"}
      </p>
      {/* phones: pinned to the bottom of the screen like an app's buy bar */}
      <div aria-hidden className="sf-actionbar-space md:hidden" />
      <div className="sf-actionbar fixed inset-x-0 bottom-0 z-40 flex items-center gap-3 border-t border-ink-100 bg-surface/95 px-4 pt-3 backdrop-blur-xl md:static md:mt-5 md:border-0 md:bg-transparent md:p-0 md:backdrop-blur-none">
        <div className="flex h-12 items-center rounded-xl border border-ink-200 bg-surface md:h-auto md:rounded-lg" role="group" aria-label="Quantity">
          <button type="button" className="h-full px-3.5 text-lg disabled:opacity-30 md:px-3 md:py-2 md:text-base" aria-label="Fewer" disabled={qty <= 1 || out} onClick={() => setQty(qty - 1)}>−</button>
          <span className="tnum w-8 text-center" aria-live="polite">{qty}</span>
          <button type="button" className="h-full px-3.5 text-lg disabled:opacity-30 md:px-3 md:py-2 md:text-base" aria-label="More" disabled={qty >= max || out} onClick={() => setQty(qty + 1)}>+</button>
        </div>
        <button type="button" disabled={out || max === 0 || busy} aria-busy={busy} onClick={() => run(async () => { setErr((await add(sel, qty)) ?? ""); setQty(1); })}
          className="flex h-12 flex-1 items-center justify-center gap-2 px-2 text-center text-sm font-semibold leading-tight disabled:opacity-60 sm:text-base md:h-auto md:py-3.5" style={{ background: "var(--brand)", color: "var(--on-brand)", borderRadius: "var(--btn-r)" }}>
          {busy ? <><Spinner />Adding…</> : out ? "Sold out" : max === 0 ? "All available units are in your cart" : "Add to cart"}
        </button>
      </div>
      {err && <p role="alert" className="mt-2 text-sm text-magenta-600">{err}</p>}
      <p className="mt-3 text-xs text-ink-500">Pay in cash when your order arrives.</p>
    </div>
  );
}
