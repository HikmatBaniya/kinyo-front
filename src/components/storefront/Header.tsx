"use client";
import { Store, mediaUrl } from "@/lib/api";
import { Design, headingFont } from "@/lib/design";
import { useCart } from "./CartProvider";
import Search from "./Search";
import { usePrefix } from "./StorePrefix";

const CartIcon = () => (<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M3 4h2l2.4 11h10.2L20 7H6.2M9 20a1 1 0 100-2 1 1 0 000 2zM17 20a1 1 0 100-2 1 1 0 000 2z" /></svg>);

function Brand({ store, design, light }: { store: Store; design: Design; light?: boolean }) {
  const prefix = usePrefix();
  const font = `${headingFont(design.tokens)} ${design.tokens.headingFont === "serif" ? "font-semibold tracking-tight" : "font-extrabold"}`;
  const big = design.sections.header === "centered"; // a centred logo is the header's focal point
  // The owner picks logo, name or both; without a logo only the name can show.
  const mode = store.logo_url ? (store.theme.header ?? "both") : "name";
  const logoH = mode === "logo" ? (big ? "h-16" : "h-12") : (big ? "h-12" : "h-9");
  return (
    <a href={`${prefix}/`} className="flex items-center gap-3" aria-label={`${store.name} home`}>
      {mode !== "name" && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={mediaUrl(store.logo_url!)} alt={mode === "logo" ? store.name : ""} className={`max-w-[220px] object-contain ${logoH} ${light ? "rounded bg-white p-0.5" : ""}`} />
      )}
      {mode !== "logo" && (
        <span className={`${font} ${big ? "text-3xl" : "text-2xl"} ${mode === "both" && !big ? "hidden sm:inline" : ""}`} style={{ color: light ? "#fff" : "var(--brand)" }}>{store.name}</span>
      )}
    </a>
  );
}

function CartLink({ light }: { light?: boolean }) {
  const { count } = useCart();
  const prefix = usePrefix();
  return (
    <span className="flex items-center">
    <a href={`${prefix}/track`} className={`mr-1 hidden rounded-full px-3 py-2 text-sm font-medium md:inline ${light ? "text-white/90 hover:bg-white/15" : "text-ink-600 hover:bg-ink-100"}`}>Track order</a>
    <a href={`${prefix}/cart`} aria-label={`Cart, ${count} items`} className={`relative inline-flex items-center gap-2 rounded-full px-3 py-2 text-sm font-semibold ${light ? "text-white hover:bg-white/15" : "text-ink-900 hover:bg-ink-100"}`}>
      <CartIcon /><span className="hidden sm:inline">Cart</span>
      {count > 0 && <span className="grid h-5 min-w-5 place-items-center rounded-full bg-marigold-500 px-1 text-xs font-bold text-ink-950">{count}</span>}
    </a>
    </span>
  );
}

export default function Header({ store, design }: { store: Store; design: Design }) {
  const variant = design.sections.header;
  if (variant === "centered")
    return (
      <header className="border-b border-ink-100 bg-white">
        <div className="mx-auto grid max-w-6xl grid-cols-[1fr_auto] items-center gap-x-4 gap-y-3 px-5 py-4 md:grid-cols-[1fr_auto_1fr] md:py-6">
          <div className="order-3 col-span-2 md:order-1 md:col-span-1 md:max-w-[220px]"><Search /></div>
          <div className="order-1 md:order-2"><Brand store={store} design={design} /></div>
          <div className="order-2 flex justify-end md:order-3"><CartLink /></div>
        </div>
      </header>
    );
  if (variant === "bar")
    return (
      <header className="sticky top-0 z-20" style={{ background: "var(--brand)" }}>
        <div className="mx-auto flex max-w-6xl items-center gap-4 px-5 py-3">
          <Brand store={store} design={design} light />
          <Search className="mx-auto hidden w-full max-w-md sm:block" />
          <div className="ml-auto"><CartLink light /></div>
        </div>
        <div className="px-5 pb-3 sm:hidden"><Search /></div>
      </header>
    );
  return (
    <header className="sticky top-0 z-20 border-b border-ink-100 bg-white/90 backdrop-blur">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-5 py-4">
        <Brand store={store} design={design} />
        <Search className="hidden w-full max-w-xs sm:block" />
        <CartLink />
      </div>
      <div className="px-5 pb-3 sm:hidden"><Search /></div>
    </header>
  );
}
