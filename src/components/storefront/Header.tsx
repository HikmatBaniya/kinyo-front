"use client";
import { Store, mediaUrl, optimizedMediaSrcSet } from "@/lib/api";
import { Design, headingFont, headingWeight } from "@/lib/design";
import { useCart } from "./CartProvider";
import Search from "./Search";
import { HeartIcon, useWishlist } from "./Wishlist";
import { usePrefix } from "./StorePrefix";

const CartIcon = () => (<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M3 4h2l2.4 11h10.2L20 7H6.2M9 20a1 1 0 100-2 1 1 0 000 2zM17 20a1 1 0 100-2 1 1 0 000 2z" /></svg>);

/** `onBrand`: drawn on the brand colour (the bar header), so it takes the brand's readable text colour. */
function Brand({ store, design, onBrand }: { store: Store; design: Design; onBrand?: boolean }) {
  const prefix = usePrefix();
  const font = `${headingFont()} ${headingWeight(design.tokens)}`;
  const big = design.sections.header === "centered"; // a centred logo is the header's focal point
  // The owner picks logo, name or both; without a logo only the name can show.
  const mode = store.logo_url ? (store.theme.header ?? "both") : "name";
  const logoH = mode === "logo" ? (big ? "h-11 md:h-16" : "h-9 md:h-12") : (big ? "h-9 md:h-12" : "h-8 md:h-9");
  return (
    <a href={`${prefix}/`} className="flex min-w-0 items-center gap-2.5 md:gap-3" aria-label={`${store.name} home`}>
      {mode !== "name" && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={mediaUrl(store.logo_url!)} srcSet={optimizedMediaSrcSet(store.logo_url!)} sizes="220px" alt={mode === "logo" ? store.name : ""} loading="eager" decoding="async" className={`max-w-[160px] object-contain md:max-w-[220px] ${logoH} ${onBrand ? "rounded bg-white p-0.5" : ""}`} />
      )}
      {mode !== "logo" && (
        <span className={`${font} truncate ${big ? "text-2xl md:text-3xl" : "text-xl md:text-2xl"} ${mode === "both" && !big ? "hidden sm:inline" : ""}`} style={{ color: onBrand ? "var(--on-brand)" : "var(--brand-ink)" }}>{store.name}</span>
      )}
    </a>
  );
}

function CartLink({ onBrand }: { onBrand?: boolean }) {
  const { count } = useCart();
  const { slugs } = useWishlist();
  const prefix = usePrefix();
  const tone = onBrand ? "hover:bg-white/15" : "hover:bg-ink-100";
  return (
    <span className="flex items-center" style={onBrand ? { color: "var(--on-brand)" } : undefined}>
    <a href={`${prefix}/track`} className={`mr-1 hidden rounded-full px-3 py-2 text-sm font-medium md:inline ${onBrand ? "opacity-90" : "text-ink-600"} ${tone}`}>Track order</a>
    <a href={`${prefix}/wishlist`} aria-label={`Wishlist, ${slugs.length} saved`} className={`sf-tap relative mr-1 hidden items-center gap-2 rounded-full px-3 py-2 md:inline-flex text-sm font-semibold ${onBrand ? "" : "text-ink-900"} ${tone}`}>
      <HeartIcon /><span className="hidden lg:inline">Wishlist</span>
      {slugs.length > 0 && <span className="grid h-5 min-w-5 place-items-center rounded-full px-1 text-xs font-bold" style={{ background: "var(--accent)", color: "var(--on-accent)" }}>{slugs.length}</span>}
    </a>
    <a href={`${prefix}/cart`} aria-label={`Cart, ${count} items`} className={`sf-tap relative inline-flex h-10 min-w-10 items-center justify-center gap-2 rounded-full px-2.5 text-sm md:h-auto md:px-3 md:py-2 font-semibold ${onBrand ? "" : "text-ink-900"} ${tone}`}>
      <CartIcon /><span className="hidden sm:inline">Cart</span>
      {count > 0 && <span className="absolute -right-0.5 -top-0.5 grid h-5 sm:static min-w-5 place-items-center rounded-full px-1 text-xs font-bold" style={{ background: "var(--accent)", color: "var(--on-accent)" }}>{count}</span>}
    </a>
    </span>
  );
}

export default function Header({ store, design }: { store: Store; design: Design }) {
  const variant = design.sections.header;
  if (variant === "centered")
    return (
      <header className="sticky top-0 z-20 border-b border-ink-100 bg-surface/95 pt-[env(safe-area-inset-top)] backdrop-blur md:static md:bg-surface">
        <div className="mx-auto grid max-w-6xl grid-cols-[1fr_auto] items-center gap-x-4 gap-y-2.5 px-4 py-2.5 sm:px-5 md:grid-cols-[1fr_auto_1fr] md:py-6">
          <div className="order-3 col-span-2 md:order-1 md:col-span-1 md:max-w-[220px]"><Search /></div>
          <div className="order-1 md:order-2"><Brand store={store} design={design} /></div>
          <div className="order-2 flex justify-end md:order-3"><CartLink /></div>
        </div>
      </header>
    );
  if (variant === "bar")
    return (
      <header className="sticky top-0 z-20 pt-[env(safe-area-inset-top)]" style={{ background: "var(--brand)" }}>
        <div className="mx-auto flex max-w-6xl items-center gap-4 px-4 py-2.5 sm:px-5 md:py-3">
          <Brand store={store} design={design} onBrand />
          <Search className="mx-auto hidden w-full max-w-md sm:block" />
          <div className="ml-auto"><CartLink onBrand /></div>
        </div>
        <div className="px-4 pb-2.5 sm:hidden"><Search /></div>
      </header>
    );
  if (variant === "minimal")
    // Sits on the page colour with no bar or border; a small search beside the cart.
    return (
      <header className="sticky top-0 z-20 pt-[env(safe-area-inset-top)] md:static" style={{ background: "var(--sf-page)" }}>
        <div className="mx-auto flex max-w-6xl items-center gap-4 px-4 pb-1 pt-3 sm:px-5 md:pb-2 md:pt-7">
          <Brand store={store} design={design} />
          <div className="ml-auto flex items-center gap-2">
            <Search className="hidden w-48 sm:block" />
            <CartLink />
          </div>
        </div>
        <div className="px-4 pb-2.5 pt-2 sm:hidden"><Search /></div>
      </header>
    );
  return (
    <header className="sticky top-0 z-20 border-b border-ink-100 bg-surface/90 pt-[env(safe-area-inset-top)] backdrop-blur">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-2.5 sm:px-5 md:py-4">
        <Brand store={store} design={design} />
        <Search className="hidden w-full max-w-xs sm:block" />
        <CartLink />
      </div>
      <div className="px-4 pb-2.5 sm:hidden"><Search /></div>
    </header>
  );
}
