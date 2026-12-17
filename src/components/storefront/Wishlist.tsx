"use client";
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { PATH_MODE } from "@/lib/routes";

/** Shoppers have no accounts, so the wishlist lives in this browser, one list per store (like the cart token). */
const scope = () => (PATH_MODE ? window.location.pathname.split("/")[2] ?? "" : window.location.host);
export const wishKey = () => `kinyo_wishlist:${scope()}`;
const MAX = 60; // the API returns at most 60 products per request

type Ctx = { slugs: string[]; ready: boolean; has: (slug: string) => boolean; toggle: (slug: string) => void; remove: (slugs: string[]) => void };
const C = createContext<Ctx>({ slugs: [], ready: false, has: () => false, toggle: () => {}, remove: () => {} });
export const useWishlist = () => useContext(C);

function read(): string[] {
  try {
    const v = JSON.parse(localStorage.getItem(wishKey()) ?? "[]");
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === "string").slice(0, MAX) : [];
  } catch { return []; }
}

export function WishlistProvider({ children }: { children: React.ReactNode }) {
  const [slugs, setSlugs] = useState<string[]>([]);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    setSlugs(read()); setReady(true);
    // another tab of the same store changed the list
    const sync = (e: StorageEvent) => { if (e.key === wishKey()) setSlugs(read()); };
    window.addEventListener("storage", sync);
    return () => window.removeEventListener("storage", sync);
  }, []);

  const save = useCallback((next: string[]) => { setSlugs(next); try { localStorage.setItem(wishKey(), JSON.stringify(next)); } catch { /* storage full or blocked: the list still works until the page closes */ } }, []);
  const value = useMemo<Ctx>(() => ({
    slugs, ready, has: (s) => slugs.includes(s),
    toggle: (s) => { const cur = read(); save(cur.includes(s) ? cur.filter((x) => x !== s) : [s, ...cur].slice(0, MAX)); },
    remove: (list) => save(read().filter((x) => !list.includes(x))),
  }), [slugs, ready, save]);
  return <C.Provider value={value}>{children}</C.Provider>;
}

export const HeartIcon = ({ filled, size = 20 }: { filled?: boolean; size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill={filled ? "currentColor" : "none"} stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M12 20.5s-7.5-4.6-9.3-9.4C1.6 8 3.3 4.8 6.6 4.8c2 0 3.5 1.1 5.4 3.2 1.9-2.1 3.4-3.2 5.4-3.2 3.3 0 5 3.2 3.9 6.3-1.8 4.8-9.3 9.4-9.3 9.4z" /></svg>
);

/** Round heart for a product card. Sits over the photo, so it never lives inside the card's link. */
export function HeartButton({ slug, title, className = "" }: { slug: string; title: string; className?: string }) {
  const { has, toggle } = useWishlist();
  const on = has(slug);
  return (
    <button type="button" aria-pressed={on} aria-label={on ? `Remove ${title} from wishlist` : `Save ${title} to wishlist`} title={on ? "Remove from wishlist" : "Save to wishlist"}
      onClick={() => toggle(slug)}
      className={`grid h-8 w-8 place-items-center sm:h-9 sm:w-9 rounded-full bg-white/90 shadow-sm backdrop-blur transition hover:scale-110 hover:bg-white active:scale-95 ${on ? "text-magenta-600" : "text-ink-700"} ${className}`}>
      <HeartIcon filled={on} />
    </button>
  );
}

/** Text version for the product page. */
export function WishlistToggle({ slug, title }: { slug: string; title: string }) {
  const { has, toggle } = useWishlist();
  const on = has(slug);
  return (
    <button type="button" aria-pressed={on} aria-label={on ? `Remove ${title} from wishlist` : `Save ${title} to wishlist`} onClick={() => toggle(slug)}
      className={`inline-flex items-center gap-2 border border-ink-200 px-4 py-2.5 text-sm font-semibold transition hover:border-ink-400 ${on ? "text-magenta-600" : "text-ink-700"}`} style={{ borderRadius: "var(--btn-r)" }}>
      <HeartIcon filled={on} size={18} />{on ? "Saved to wishlist" : "Save to wishlist"}
    </button>
  );
}
