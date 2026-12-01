import { headers } from "next/headers";
import { Store, storefront } from "@/lib/api";

export default async function StoreLayout({ children }: { children: React.ReactNode }) {
  const host = (await headers()).get("x-store-host") ?? "";
  const store = await storefront<Store>("/store", host);
  if (!store) return <>{children}</>; // the not-found page renders without a store
  const brand = store.theme.primary ?? "#111827";
  return (
    <div style={{ ["--brand" as string]: brand }}>
      <header className="border-b bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
          <a href="/" className="text-xl font-bold" style={{ color: brand }}>{store.name}</a>
          <form action="/" className="flex gap-2">
            <input name="q" placeholder="Search products" className="rounded-md border px-3 py-1.5 text-sm" />
          </form>
        </div>
        {store.theme.tagline && <p className="bg-[var(--brand)] py-1.5 text-center text-sm text-white">{store.theme.tagline}</p>}
      </header>
      <div className="mx-auto max-w-6xl px-6 py-8">{children}</div>
      <footer className="border-t py-6 text-center text-xs text-gray-500">{store.name} · Cash on delivery · Powered by Kinyo</footer>
    </div>
  );
}
export const dynamic = "force-dynamic";
