import CartProvider from "@/components/storefront/CartProvider";
import Header from "@/components/storefront/Header";
import { StorePrefixProvider } from "@/components/storefront/StorePrefix";
import Tracker from "@/components/storefront/Tracker";
import { getStoreCtx } from "@/lib/server";
import { marketingUrl } from "@/lib/routes";
import { Store, Template, storefront } from "@/lib/api";

export const dynamic = "force-dynamic";

const look: Record<Template, { r: string; page: string }> = {
  market: { r: "12px", page: "bg-white" },
  boutique: { r: "0px", page: "bg-[#fbfaf8]" },
  bazaar: { r: "6px", page: "bg-ink-50" },
};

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
