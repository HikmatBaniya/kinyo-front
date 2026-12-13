"use client";
import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { BROWSER_API, Cart } from "@/lib/api";

import { PATH_MODE } from "@/lib/routes";
import { usePrefix } from "./StorePrefix";

/** One browser can hold carts for many stores in path mode, so every key is scoped to the store. */
const scope = () => (PATH_MODE ? window.location.pathname.split("/")[2] ?? "" : window.location.host);
export const cartKey = () => `kinyo_cart:${scope()}`;
export const ordersKey = () => `kinyo_orders:${scope()}`;
type Ctx = {
  cart: Cart | null; count: number; toast: string;
  add: (variantId: string, qty?: number) => Promise<string | null>;
  setQty: (variantId: string, qty: number) => Promise<string | null>;
  refresh: () => Promise<void>; clear: () => void;
  /** Returns an error message to show, or null when the code was applied (or removed). */
  applyCoupon: (code: string) => Promise<string | null>;
  removeCoupon: () => Promise<string | null>;
};
const C = createContext<Ctx | null>(null);
export const useCart = () => useContext(C)!;

/** Browser calls to the public storefront API. The tenant comes from the page's own Host. */
export async function sf<T>(path: string, init: RequestInit & { json?: unknown; token?: string | null } = {}): Promise<{ ok: boolean; status: number; data: T & { detail?: unknown } }> {
  const headers: Record<string, string> = PATH_MODE ? { "X-Store-Slug": scope() } : { "X-Store-Host": window.location.host };
  if (init.token) headers["X-Cart-Token"] = init.token;
  if (init.json !== undefined) headers["Content-Type"] = "application/json";
  const r = await fetch(`${BROWSER_API}/v1/public${path}`, { ...init, headers: { ...headers, ...(init.headers as object) }, body: init.json !== undefined ? JSON.stringify(init.json) : init.body });
  return { ok: r.ok, status: r.status, data: await r.json().catch(() => ({})) };
}
export const detailText = (d: unknown) => (typeof d === "string" ? d : d && typeof (d as { message?: string }).message === "string" ? (d as { message: string }).message : Array.isArray(d) ? d.map((e: { loc: string[]; msg: string }) => `${e.loc.slice(-1)[0]}: ${e.msg}`).join(". ") : "Something went wrong. Try again.");

export default function CartProvider({ children }: { children: React.ReactNode }) {
  const [cart, setCart] = useState<Cart | null>(null);
  const [toast, setToast] = useState("");
  const prefix = usePrefix();

  const refresh = useCallback(async () => {
    const t = localStorage.getItem(cartKey());
    if (!t) return setCart(null);
    const r = await sf<Cart>("/cart", { token: t });
    if (r.ok) setCart(r.data); else if (r.status === 404) { localStorage.removeItem(cartKey()); setCart(null); }
  }, []);
  useEffect(() => { refresh(); }, [refresh]);

  async function token() {
    let t = localStorage.getItem(cartKey());
    if (!t) { const r = await sf<Cart>("/cart", { method: "POST" }); if (!r.ok) return null; t = r.data.token; localStorage.setItem(cartKey(), t); }
    return t;
  }
  async function put(variantId: string, qty: number) {
    let t = await token();
    if (!t) return "Could not start your cart. Try again.";
    let r = await sf<Cart>("/cart/items", { method: "PUT", token: t, json: { variant_id: variantId, quantity: qty } });
    if (r.status === 404 && typeof r.data.detail === "string" && r.data.detail.startsWith("Cart")) { localStorage.removeItem(cartKey()); t = await token(); r = await sf<Cart>("/cart/items", { method: "PUT", token: t, json: { variant_id: variantId, quantity: qty } }); }
    if (!r.ok) return detailText(r.data.detail);
    setCart(r.data); return null;
  }
  const value: Ctx = {
    cart, count: cart?.count ?? 0, toast,
    add: async (id, qty = 1) => {
      const current = cart?.lines.find((l) => l.variant_id === id)?.quantity ?? 0;
      const e = await put(id, current + qty);
      if (!e) { setToast("Added to your cart"); setTimeout(() => setToast(""), 2600); }
      return e;
    },
    setQty: put, refresh,
    applyCoupon: async (code) => {
      const t = localStorage.getItem(cartKey());
      if (!t) return "Add something to your cart first";
      const r = await sf<Cart>("/cart/coupon", { method: "PUT", token: t, json: { code } });
      if (!r.ok) return detailText(r.data.detail);
      setCart(r.data); return null;
    },
    removeCoupon: async () => {
      const t = localStorage.getItem(cartKey());
      if (!t) return null;
      const r = await sf<Cart>("/cart/coupon", { method: "DELETE", token: t });
      if (!r.ok) return detailText(r.data.detail);
      setCart(r.data); return null;
    },
    clear: () => { localStorage.removeItem(cartKey()); setCart(null); },
  };
  return (
    <C.Provider value={value}>
      {children}
      <div aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-6 z-50 flex justify-center">
        {toast && <a href={`${prefix}/cart`} className="pointer-events-auto rounded-full bg-ink-900 px-5 py-3 text-sm font-semibold text-surface shadow-xl">{toast}. View cart</a>}
      </div>
    </C.Provider>
  );
}
