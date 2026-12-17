import type { Metadata, Viewport } from "next";
import MobileTabBar from "@/components/storefront/MobileTabBar";
import { Suspense } from "react";
import CartProvider from "@/components/storefront/CartProvider";
import Header from "@/components/storefront/Header";
import { StorePrefixProvider } from "@/components/storefront/StorePrefix";
import Tracker from "@/components/storefront/Tracker";
import { WishlistProvider } from "@/components/storefront/Wishlist";
import { getDraftToken, getPreview, getStoreCtx } from "@/lib/server";
import EditorBridge from "@/components/storefront/EditorBridge";
import PreviewMode from "@/components/storefront/PreviewMode";
import { marketingUrl } from "@/lib/routes";
import { Store, mediaUrl, storefront } from "@/lib/api";
import { Design, designVars, headingWeight, isTemplate, resolveDesign } from "@/lib/design";
import { designFontClasses } from "@/lib/fonts";
import { Section, designFor, loadPage, storeFor } from "@/lib/pages";
import { FooterLinks, MenuBar } from "@/components/storefront/PageSections";
import SectionFrame from "@/components/storefront/SectionFrame";

/** Letter tile in the store's brand colour, for stores without a logo. */
function letterIcon(name: string, brand: string) {
  const letter = (name.trim()[0] ?? "S").toUpperCase().replace(/[<&>"']/g, "");
  const fg = /^#?(?:[fF]{3}|[fF]{6}|[eE][0-9a-fA-F]{5})$/.test(brand) ? "#14183a" : "#ffffff";
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="16" fill="${brand}"/><text x="32" y="44" font-family="Arial,Helvetica,sans-serif" font-size="36" font-weight="700" fill="${fg}" text-anchor="middle">${letter}</text></svg>`;
  return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}

/** Edge-to-edge on phones (content keeps clear of the notch and home bar through safe-area insets). */
export const viewport: Viewport = { width: "device-width", initialScale: 1, viewportFit: "cover" };

/** Each storefront shows its own name and logo in the browser tab, not Kinyo's. */
export async function generateMetadata(): Promise<Metadata> {
  const store = await storefront<Store>("/store", await getStoreCtx()).catch(() => null);
  if (!store) return {};
  const brand = /^#[0-9a-fA-F]{3,8}$/.test(store.theme.primary ?? "") ? store.theme.primary! : "#14183a";
  const icon = store.logo_url ? mediaUrl(store.logo_url) : letterIcon(store.name, brand);
  return {
    title: { default: store.name, template: `%s · ${store.name}` },
    description: store.theme.tagline || `Shop ${store.name} online. Pay with cash when your order arrives.`,
    icons: { icon: [{ url: icon }], apple: [{ url: icon }] },
  };
}

export default async function StoreLayout({ children }: { children: React.ReactNode }) {
  const [ctx, draft] = await Promise.all([getStoreCtx(), getDraftToken()]);
  return <Suspense fallback={<StoreLoading />}><StoreLayoutContent ctx={ctx} draft={draft}>{children}</StoreLayoutContent></Suspense>;
}

function StoreLoading() {
  return (
    <div aria-label="Loading store" className="mx-auto min-h-screen max-w-6xl px-5 py-6" role="status">
      <div className="h-8 w-36 animate-pulse rounded bg-ink-100" />
      <div className="mt-8 h-40 animate-pulse rounded-2xl bg-ink-100" />
      <span className="sr-only">Loading store content</span>
    </div>
  );
}

async function StoreLayoutContent({ ctx, draft, children }: {
  ctx: Awaited<ReturnType<typeof getStoreCtx>>;
  draft: string | null;
  children: React.ReactNode;
}) {
  const [live, page] = await Promise.all([storefront<Store>("/store", ctx), loadPage("layout", ctx, draft)]);
  if (!live) return <>{children}</>;
  // Template preview: shows the saved store with another template (and colour) on top. The saved customizations belong to the saved template, so only that template keeps them.
  const preview = await getPreview();
  const previewing = !!preview && isTemplate(preview.template);
  const store: Store = previewing
    ? { ...live, theme: { ...live.theme, template: preview.template as Store["theme"]["template"], design: preview.template === live.theme.template ? live.theme.design : {}, primary: preview.color ?? live.theme.primary } }
    : live;
  const brand = store.theme.primary ?? "#14183a";
  const design = resolveDesign(store.theme);
  const t = design.tokens;
  return (
    <StorePrefixProvider value={ctx.prefix}>
    <CartProvider>
    <WishlistProvider>
      {draft ? <EditorBridge /> : previewing ? <PreviewMode template={preview.template} color={preview.color} /> : <Tracker />}
      <div style={designVars(design, brand)} className={`sf flex min-h-screen flex-col overflow-x-clip ${designFontClasses(design)}`}>
        {page.sections.map((s) => {
          if (s.hidden && s.type !== "main") return null;
          let body: React.ReactNode = null;
          if (s.type === "announcement") {
            const text = s.settings?.text || store.theme.tagline;
            const tone = s.settings?.tone || t.announce;
            body = text ? <p className="px-4 py-2 text-center text-sm font-medium" style={tone === "dark" ? { background: "#0f1230", color: "#fff" } : { background: "var(--brand)", color: "var(--on-brand)" }}>{text}</p> : null;
          } else if (s.type === "header") body = <><Header store={storeFor(store, s)} design={designFor(design, s)} /><MenuBar s={s} prefix={ctx.prefix} /></>;
          else if (s.type === "main") body = <div className="sf-main mx-auto w-full max-w-6xl flex-1 px-4 py-5 sm:px-5 md:py-8">{children}</div>;
          else if (s.type === "footer") body = <Footer store={store} design={designFor(design, s)} prefix={ctx.prefix} s={s} />;
          return body && <SectionFrame key={s.id} s={s}>{body}</SectionFrame>;
        })}
        <MobileTabBar />
      </div>
    </WishlistProvider>
    </CartProvider>
    </StorePrefixProvider>
  );
}

function Footer({ store, design, prefix, s }: { store: Store; design: Design; prefix: string; s: Section }) {
  const track = <a href={`${prefix}/track`} className="font-semibold underline">Track an order</a>;
  const kinyo = <span>Store by <a className="font-semibold" href={marketingUrl()}>kinyo</a></span>;
  if (design.sections.footer === "brand")
    return (
      <footer className="mt-8" style={{ background: "var(--brand)", color: "var(--on-brand)" }}>
        <FooterLinks s={s} prefix={prefix} onBrand />
        <div className="mx-auto grid max-w-6xl gap-6 px-5 py-10 text-sm sm:grid-cols-[1fr_auto] sm:items-end sm:py-12">
          <div>
            <p className={`font-display text-2xl sm:text-3xl ${headingWeight(design.tokens)}`}>{store.name}</p>
            {store.theme.tagline && <p className="mt-2 max-w-md opacity-80">{store.theme.tagline}</p>}
          </div>
          <div className="space-y-1 opacity-90 sm:text-right"><p>Pay with cash when your order arrives · {track}</p><p>{kinyo}</p></div>
        </div>
      </footer>
    );
  return (
    <>
    <FooterLinks s={s} prefix={prefix} />
    <footer className="border-t border-ink-100 bg-surface">
      <div className="mx-auto flex max-w-6xl flex-col items-center gap-1.5 px-5 py-6 text-center text-sm text-ink-500 sm:flex-row sm:flex-wrap sm:justify-between sm:gap-2 sm:text-left">
        <span className="font-semibold text-ink-800">{store.name}</span>
        <span>Pay with cash when your order arrives · <a href={`${prefix}/track`} className="font-semibold text-ink-700 underline">Track an order</a></span>
        <span>Store by <a className="font-semibold text-ink-700" href={marketingUrl()}>kinyo</a></span>
      </div>
    </footer>
    </>
  );
}
