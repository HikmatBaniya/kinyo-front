"use client";
import { usePathname } from "next/navigation";
import { useCart } from "./CartProvider";
import { useWishlist } from "./Wishlist";
import { usePrefix } from "./StorePrefix";

const I = {
  home: <path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z" />,
  search: <><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></>,
  heart: <path d="M12 20s-7-4.4-9.2-9A5 5 0 0 1 12 6a5 5 0 0 1 9.2 5C19 15.6 12 20 12 20z" />,
  bag: <><path d="M5 8h14l-1 12H6z" /><path d="M9 8V6a3 3 0 0 1 6 0v2" /></>,
  box: <><path d="M3 7.5 12 3l9 4.5v9L12 21l-9-4.5z" /><path d="m3 7.5 9 4.5 9-4.5M12 12v9" /></>,
};

/** Phone-only bottom navigation, so the storefront feels like an app. Product and checkout pages have their own action bar instead. */
export default function MobileTabBar() {
  const prefix = usePrefix();
  const path = usePathname() ?? "/";
  const { count } = useCart();
  const { slugs } = useWishlist();
  const rel = path.startsWith(prefix) ? path.slice(prefix.length) || "/" : path;
  if (/^\/(products\/|checkout)/.test(rel)) return null;

  const tabs = [
    { key: "home", label: "Home", href: `${prefix}/`, on: rel === "/" || rel.startsWith("/collections") || rel.startsWith("/pages") },
    { key: "search", label: "Search", href: `${prefix}/?focus=search`, on: false, search: true },
    { key: "heart", label: "Saved", href: `${prefix}/wishlist`, on: rel.startsWith("/wishlist"), badge: slugs.length },
    { key: "bag", label: "Cart", href: `${prefix}/cart`, on: rel.startsWith("/cart"), badge: count },
    { key: "box", label: "Orders", href: `${prefix}/track`, on: rel.startsWith("/track") || rel.startsWith("/order") },
  ] as const;

  function focusSearch(e: React.MouseEvent) {
    const input = document.querySelector<HTMLInputElement>('.sf input[name="q"]');
    if (!input || input.offsetParent === null) return; // not on screen: follow the link
    e.preventDefault();
    window.scrollTo({ top: 0, behavior: "smooth" });
    input.focus();
  }

  return (
    <>
      <div aria-hidden className="sf-tabbar-space md:hidden" />
      <nav aria-label="Store navigation" className="sf-tabbar fixed inset-x-0 bottom-0 z-40 border-t border-ink-100 bg-surface/95 backdrop-blur-xl md:hidden">
        <ul className="mx-auto grid max-w-md grid-cols-5">
          {tabs.map((t) => (
            <li key={t.key}>
              <a href={t.href} onClick={"search" in t ? focusSearch : undefined} aria-current={t.on ? "page" : undefined}
                className="sf-tap relative flex h-14 flex-col items-center justify-center gap-0.5 text-[10.5px] font-semibold"
                style={{ color: t.on ? "var(--brand-ink)" : "var(--color-ink-400)" }}>
                <span className="relative">
                  <svg width="23" height="23" viewBox="0 0 24 24" fill={t.on ? "currentColor" : "none"} fillOpacity={0.14} stroke="currentColor" strokeWidth={t.on ? 2.1 : 1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden>{I[t.key]}</svg>
                  {"badge" in t && t.badge > 0 && (
                    <span className="absolute -right-2.5 -top-1.5 grid h-[18px] min-w-[18px] place-items-center rounded-full px-1 text-[10px] font-bold ring-2 ring-[var(--color-surface)]" style={{ background: "var(--accent)", color: "var(--on-accent)" }}>{t.badge > 99 ? "99+" : t.badge}</span>
                  )}
                </span>
                {t.label}
                {t.on && <span aria-hidden className="absolute top-0 h-0.5 w-8 rounded-full" style={{ background: "var(--brand-ink)" }} />}
              </a>
            </li>
          ))}
        </ul>
      </nav>
    </>
  );
}
