"use client";
import { useState } from "react";
import Logo from "./Logo";
import { PageLoading } from "./ui";
import { dash, storefrontUrl } from "@/lib/routes";
import { MyStore, Overview, mediaUrl } from "@/lib/api";
import { call, setToken, useLoad, useUser } from "@/lib/client";

const I = {
  stores: "M3 9l1.5-5h15L21 9M4 9v11h16V9M9 20v-6h6v6",
  box: "M3 7l9-4 9 4-9 4-9-4zM3 7v10l9 4 9-4V7M12 11v10",
  chart: "M4 20V10M10 20V4M16 20v-7M22 20H2",
  home: "M3 11l9-8 9 8M5 10v10h5v-6h4v6h5V10",
  orders: "M6 3h12v18l-3-2-3 2-3-2-3 2V3zM9 8h6M9 12h6",
  team: "M16 19v-1a4 4 0 00-4-4H7a4 4 0 00-4 4v1M9.5 10a3 3 0 100-6 3 3 0 000 6zM21 19v-1a4 4 0 00-3-3.9M16 4.1a3 3 0 010 5.8",
  brush: "M4 20c3 0 5-1 5-4a3 3 0 00-3-3c-2 0-2 3-3 7zM9 14l10-10 2 2-10 10",
  shield: "M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6l8-3z",
  out: "M9 4H5v16h4M16 8l4 4-4 4M20 12H9",
  ext: "M14 4h6v6M20 4l-9 9M18 14v6H4V6h6",
  menu: "M4 7h16M4 12h16M4 17h16",
};
const Icon = ({ d, s = 18 }: { d: string; s?: number }) => (
  <svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d={d} /></svg>
);

export default function Shell({ children, storeId, path, title }: { children: React.ReactNode; storeId?: string; path?: string; title?: string }) {
  const user = useUser();
  const { data: stores } = useLoad(() => call<MyStore[]>("/stores/mine"));
  const { data: ov } = useLoad(() => (storeId ? call<Overview>("/store/overview", { storeId }) : Promise.resolve(null)), [storeId]);
  const [open, setOpen] = useState(false);
  if (!user) return <div className="grid min-h-screen place-items-center"><PageLoading /></div>;

  const store = stores?.find((s) => s.id === storeId);
  const base = dash(`/store/${storeId}`);
  const here = path ?? "";
  const initials = user.full_name.split(" ").map((w) => w[0]).slice(0, 2).join("").toUpperCase();

  const Item = ({ href, label, icon, active, badge }: { href: string; label: string; icon: keyof typeof I; active: boolean; badge?: number }) => (
    <a href={href} aria-current={active ? "page" : undefined}
      className={`relative flex items-center gap-3 rounded-lg px-3 py-2 text-[13.5px] font-medium transition-colors ${active ? "bg-ink-100 text-ink-900" : "text-ink-600 hover:bg-ink-50 hover:text-ink-900"}`}>
      {active && <span className="absolute -left-3 top-1.5 h-6 w-1 rounded-r bg-marigold-500" />}
      <span className={active ? "text-ink-900" : "text-ink-400"}><Icon d={I[icon]} /></span>{label}
      {!!badge && <span className="ml-auto rounded-full bg-marigold-500 px-2 py-0.5 text-[11px] font-bold text-ink-950">{badge}</span>}
    </a>
  );
  const section = (t: string) => <p className="px-3 pb-1.5 pt-6 text-xs font-semibold text-ink-400">{t}</p>;
  const crumb = [store?.name, title ?? (here.endsWith("/orders") ? "Orders" : here.endsWith("/analytics") ? "Analytics" : here.endsWith("/products") ? "Products" : here.endsWith("/team") ? "Team" : here.endsWith("/settings") ? "Brand and theme" : storeId ? "Overview" : "All stores")].filter(Boolean) as string[];

  return (
    <div className="min-h-screen lg:flex lg:h-screen lg:overflow-hidden">
      {open && <button aria-label="Close menu" onClick={() => setOpen(false)} className="fixed inset-0 z-30 bg-ink-950/40 lg:hidden" />}
      <aside className={`fixed inset-y-0 left-0 z-40 flex w-72 max-w-[85vw] flex-col border-r border-ink-200 bg-white shadow-xl transition-transform duration-200 motion-reduce:transition-none lg:static lg:z-auto lg:h-full lg:w-[236px] lg:max-w-none lg:shrink-0 lg:translate-x-0 lg:shadow-none ${open ? "translate-x-0" : "invisible -translate-x-full lg:visible"}`}>
        <div className="flex h-14 items-center px-5"><a href={dash("/")}><Logo /></a></div>
        <nav onClick={(e) => { if ((e.target as HTMLElement).closest("a")) setOpen(false); }} className="flex-1 overflow-y-auto px-3 pb-4">
          <Item href={dash("/")} label="All stores" icon="stores" active={here === "/"} />
          {storeId && stores && (
            <>
              {section("Store")}
              <div className="mb-2 flex items-center gap-2.5 rounded-lg border border-ink-200 bg-ink-50 p-2">
                {store?.logo_url
                  // eslint-disable-next-line @next/next/no-img-element
                  ? <img src={mediaUrl(store.logo_url)} alt="" className="h-8 w-8 rounded-md bg-white object-contain" />
                  : <span className="grid h-8 w-8 shrink-0 place-items-center rounded-md text-sm font-bold text-white" style={{ background: store?.theme.primary ?? "#14183a" }}>{store?.name.slice(0, 1).toUpperCase()}</span>}
                <select aria-label="Switch store" value={storeId} onChange={(e) => (window.location.href = dash(`/store/${e.target.value}`))}
                  className="min-w-0 flex-1 cursor-pointer truncate border-0 bg-transparent p-0 text-sm font-semibold text-ink-900 focus:ring-0">
                  {stores.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                </select>
              </div>
              <div className="space-y-0.5">
                <Item href={base} label="Overview" icon="home" active={here === base} />
                <Item href={`${base}/analytics`} label="Analytics" icon="chart" active={here.endsWith("/analytics")} />
                <Item href={`${base}/orders`} label="Orders" icon="orders" active={here.endsWith("/orders")} badge={ov?.pending_orders} />
                <Item href={`${base}/products`} label="Products" icon="box" active={here.endsWith("/products")} />
                <Item href={`${base}/team`} label="Team" icon="team" active={here.endsWith("/team")} />
                <Item href={`${base}/settings`} label="Brand and theme" icon="brush" active={here.endsWith("/settings")} />
              </div>
            </>
          )}
          {user.is_platform_admin && <>{section("Platform")}<Item href={dash("/admin")} label="All stores on Kinyo" icon="shield" active={here === "/admin"} /></>}
        </nav>
        <div className="flex items-center gap-3 border-t border-ink-200 p-3">
          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-ink-900 text-xs font-bold text-white">{initials}</span>
          <div className="min-w-0 flex-1"><p className="truncate text-sm font-semibold">{user.full_name}</p><p className="truncate text-xs text-ink-500">{user.email}</p></div>
          <button onClick={() => { setToken(null); window.location.href = dash("/login"); }} aria-label="Log out" title="Log out" className="rounded-md p-2 text-ink-500 hover:bg-ink-100 hover:text-ink-900"><Icon d={I.out} /></button>
        </div>
      </aside>

      <div className="min-w-0 lg:h-full lg:flex-1 lg:overflow-y-auto">
        <header className="sticky top-0 z-10 flex h-14 items-center justify-between gap-4 border-b border-ink-200 bg-white/85 px-5 backdrop-blur lg:px-8">
          <div className="flex items-center gap-3">
            <button className="rounded-md p-1.5 text-ink-700 hover:bg-ink-100 lg:hidden" onClick={() => setOpen(!open)} aria-label="Menu" aria-expanded={open}><Icon d={I.menu} s={22} /></button>
            <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-sm">
              {crumb.map((c, i) => <span key={c} className="flex items-center gap-2">{i > 0 && <span className="text-ink-300">/</span>}<span className={i === crumb.length - 1 ? "font-semibold text-ink-900" : "text-ink-500"}>{c}</span></span>)}
            </nav>
          </div>
          {store?.status === "active" && (
            <a href={storefrontUrl(store.slug)} target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 rounded-lg border border-ink-200 bg-white px-3 py-1.5 text-sm font-semibold hover:bg-ink-50"><Icon d={I.ext} s={15} />View storefront</a>
          )}
        </header>
        <main className="px-4 py-6 sm:px-5 sm:py-8 lg:px-8"><div className="mx-auto max-w-6xl">{children}</div></main>
      </div>
    </div>
  );
}
