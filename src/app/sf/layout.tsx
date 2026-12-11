import type { Metadata } from "next";
import CartProvider from "@/components/storefront/CartProvider";
import Header from "@/components/storefront/Header";
import { StorePrefixProvider } from "@/components/storefront/StorePrefix";
import Tracker from "@/components/storefront/Tracker";
import { getStoreCtx } from "@/lib/server";
import { marketingUrl } from "@/lib/routes";
import { Store, Template, mediaUrl, storefront } from "@/lib/api";

export const dynamic = "force-dynamic";

const look: Record<Template, { r: string; page: string }> = {
  market: { r: "12px", page: "bg-white" },
  boutique: { r: "0px", page: "bg-[#fbfaf8]" },
  bazaar: { r: "6px", page: "bg-ink-50" },
};

/** Letter tile in the store's brand colour, for stores without a logo. */
function letterIcon(name: string, brand: string) {
  const letter = (name.trim()[0] ?? "S").toUpperCase().replace(/[<&>"']/g, "");
  const fg = /^#?(?:[fF]{3}|[fF]{6}|[eE][0-9a-fA-F]{5})$/.test(brand) ? "#14183a" : "#ffffff";
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="16" fill="${brand}"/><text x="32" y="44" font-family="Arial,Helvetica,sans-serif" font-size="36" font-weight="700" fill="${fg}" text-anchor="middle">${letter}</text></svg>`;
  return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}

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
  const ctx = await getStoreCtx();
  const store = await storefront<Store>("/store", ctx);
  if (!store) return <>{children}</>;
  const brand = store.theme.primary ?? "#14183a";
  const template = (store.theme.template ?? "market") as Template;
  return (
    <StorePrefixProvider value={ctx.prefix}>
    <CartProvider>
      <Tracker />
      <div style={{ ["--brand" as string]: brand, ["--r" as string]: look[template].r }} className={`flex min-h-screen flex-col ${look[template].page}`}>
        {store.theme.tagline && <p className="px-4 py-2 text-center text-sm font-medium text-white" style={{ background: template === "bazaar" ? "#0f1230" : brand }}>{store.theme.tagline}</p>}
        <Header store={store} template={template} />
        <div className="mx-auto w-full max-w-6xl flex-1 px-5 py-8">{children}</div>
        <footer className="border-t border-ink-100 bg-white">
          <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2 px-5 py-6 text-sm text-ink-500">
            <span className="font-semibold text-ink-800">{store.name}</span>
            <span>Pay with cash when your order arrives · <a href={`${ctx.prefix}/track`} className="font-semibold text-ink-700 underline">Track an order</a></span>
            <span>Store by <a className="font-semibold text-ink-700" href={marketingUrl()}>kinyo</a></span>
          </div>
        </footer>
      </div>
    </CartProvider>
    </StorePrefixProvider>
  );
}
