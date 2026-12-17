"use client";
import { useDebounce } from "@/lib/useDebounce";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import Logo from "./Logo";
import UserAvatar from "./UserAvatar";
import CreateStoreDialog, { openCreateStore } from "./CreateStoreDialog";
import { Skel, SkelTiles } from "./ui";
import { dash, storefrontUrl } from "@/lib/routes";
import { MyStore, Order, Overview, Product, formatPrice, mediaUrl } from "@/lib/api";
import { LAST_STORE, call, setToken, useLoad, useUser } from "@/lib/client";

const I = {
  stores: "M3 9l1.5-5h15L21 9M4 9v11h16V9M9 20v-6h6v6",
  box: "M3 7l9-4 9 4-9 4-9-4zM3 7v10l9 4 9-4V7M12 11v10",
  chart: "M4 20V10M10 20V4M16 20v-7M22 20H2",
  home: "M3 11l9-8 9 8M5 10v10h5v-6h4v6h5V10",
  orders: "M6 3h12v18l-3-2-3 2-3-2-3 2V3zM9 8h6M9 12h6",
  customers: "M12 12a4 4 0 100-8 4 4 0 000 8zM4 21a8 8 0 0116 0",
  team: "M16 19v-1a4 4 0 00-4-4H7a4 4 0 00-4 4v1M9.5 10a3 3 0 100-6 3 3 0 000 6zM21 19v-1a4 4 0 00-3-3.9M16 4.1a3 3 0 010 5.8",
  brush: "M4 20c3 0 5-1 5-4a3 3 0 00-3-3c-2 0-2 3-3 7zM9 14l10-10 2 2-10 10",
  gear: "M12 15a3 3 0 100-6 3 3 0 000 6zM19.4 15a1.7 1.7 0 00.3 1.8l.1.1a2 2 0 11-2.8 2.8l-.1-.1a1.7 1.7 0 00-1.8-.3 1.7 1.7 0 00-1 1.5V21a2 2 0 11-4 0v-.1a1.7 1.7 0 00-1.1-1.5 1.7 1.7 0 00-1.8.3l-.1.1a2 2 0 11-2.8-2.8l.1-.1a1.7 1.7 0 00.3-1.8 1.7 1.7 0 00-1.5-1H3a2 2 0 110-4h.1a1.7 1.7 0 001.5-1.1 1.7 1.7 0 00-.3-1.8l-.1-.1a2 2 0 112.8-2.8l.1.1a1.7 1.7 0 001.8.3H9a1.7 1.7 0 001-1.5V3a2 2 0 114 0v.1a1.7 1.7 0 001 1.5 1.7 1.7 0 001.8-.3l.1-.1a2 2 0 112.8 2.8l-.1.1a1.7 1.7 0 00-.3 1.8V9a1.7 1.7 0 001.5 1H21a2 2 0 110 4h-.1a1.7 1.7 0 00-1.5 1z",
  shield: "M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6l8-3z",
  out: "M9 4H5v16h4M16 8l4 4-4 4M20 12H9",
  ext: "M14 4h6v6M20 4l-9 9M18 14v6H4V6h6",
  menu: "M4 7h16M4 12h16M4 17h16",
  search: "M11 18a7 7 0 100-14 7 7 0 000 14zM21 21l-5-5",
  bell: "M6 8a6 6 0 0112 0c0 7 3 9 3 9H3s3-2 3-9M10.3 21a1.94 1.94 0 003.4 0",
  chev: "M7 10l5 5 5-5",
  plus: "M12 5v14M5 12h14",
  grid: "M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z",
  card: "M3 6h18v12H3zM3 10h18M7 15h4",
  tag: "M3 12V4h8l10 10-8 8L3 12zM7.5 8.5h.01",
  more: "M5 12h.01M12 12h.01M19 12h.01",
  close: "M6 6l12 12M18 6L6 18",
  integrations: "M8 7h8M8 17h8M7 4v6M17 14v6M7 10a3 3 0 100 6 3 3 0 000-6zM17 8a3 3 0 100-6 3 3 0 000 6z",
};
const Icon = ({ d, s = 18 }: { d: string; s?: number }) => (
  <svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d={d} /></svg>
);

/** Closes a popover on outside click or Escape. */
function usePopover() {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const click = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false); };
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("mousedown", click);
    document.addEventListener("keydown", key);
    return () => { document.removeEventListener("mousedown", click); document.removeEventListener("keydown", key); };
  }, [open]);
  return { open, setOpen, ref };
}

function StoreMark({ store, size = 32 }: { store?: MyStore; size?: number }) {
  if (store?.logo_url)
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={mediaUrl(store.logo_url)} alt="" className="shrink-0 rounded-lg bg-white object-contain" style={{ width: size, height: size }} />;
  return <span className="grid shrink-0 place-items-center rounded-lg font-display text-sm font-bold text-white" style={{ width: size, height: size, background: store?.theme.primary && store.theme.primary !== "#14183a" ? store.theme.primary : "#2d3370" }}>{store?.name.slice(0, 1).toUpperCase() ?? "?"}</span>;
}

/* ---------------- store switcher ---------------- */
function Switcher({ stores, current }: { stores: MyStore[]; current?: MyStore }) {
  const { open, setOpen, ref } = usePopover();
  return (
    <div ref={ref} className="relative mb-2">
      <button onClick={() => setOpen(!open)} aria-expanded={open} aria-haspopup="menu"
        className="flex w-full items-center gap-2.5 rounded-xl border border-white/10 bg-white/5 p-2 text-left transition-colors hover:bg-white/10">
        <StoreMark store={current} />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-semibold text-white">{current?.name ?? "Choose a store"}</span>
          <span className="block truncate text-[11px] text-ink-400">{current ? `${current.role} · ${current.status}` : `${stores.length} store${stores.length === 1 ? "" : "s"}`}</span>
        </span>
        <span className={`text-ink-400 transition-transform ${open ? "rotate-180" : ""}`}><Icon d={I.chev} s={16} /></span>
      </button>
      {open && (
        <div role="menu" className="absolute inset-x-0 top-full z-50 mt-2 overflow-hidden rounded-2xl border border-ink-200 bg-white p-1.5 text-ink-900 shadow-2xl">
          <p className="px-2.5 pb-1 pt-1.5 text-[11px] font-bold uppercase tracking-wider text-ink-400">Your stores</p>
          {stores.map((s) => (
            <Link key={s.id} role="menuitem" href={dash(`/store/${s.id}`)} prefetch className={`flex items-center gap-2.5 rounded-xl px-2.5 py-2 text-sm hover:bg-ink-50 ${s.id === current?.id ? "bg-ink-50 font-semibold" : ""}`}>
              <StoreMark store={s} size={26} /><span className="min-w-0 flex-1 truncate">{s.name}</span>
              {s.id === current?.id && <span className="text-leaf-600">✓</span>}
            </Link>
          ))}
          <div className="my-1.5 border-t border-ink-100" />
          <Link role="menuitem" href={dash("/?all")} prefetch className="flex items-center gap-2.5 rounded-xl px-2.5 py-2 text-sm text-ink-700 hover:bg-ink-50"><Icon d={I.grid} s={16} />All stores</Link>
          <button type="button" role="menuitem" onClick={() => { setOpen(false); openCreateStore(); }} className="flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left text-sm font-semibold text-ink-900 hover:bg-marigold-100"><Icon d={I.plus} s={16} />Create new store</button>
        </div>
      )}
    </div>
  );
}

/* ---------------- global search ---------------- */
type Hit = { kind: "Product" | "Order" | "Customer"; title: string; sub: string; href: string };

function Search({ storeId }: { storeId: string }) {
  const { open, setOpen, ref } = usePopover();
  const input = useRef<HTMLInputElement>(null);
  const [q, setQ] = useState("");
  const [src, setSrc] = useState<{ orders: Order[]; products: Product[] } | null>(null);
  const [phone, setPhone] = useState(false); // full-screen search on phones
  const base = dash(`/store/${storeId}`);
  useEffect(() => { if (phone) input.current?.focus(); }, [phone]);

  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (e.key === "/" && !/INPUT|TEXTAREA|SELECT/.test(t.tagName)) { e.preventDefault(); input.current?.focus(); }
    };
    document.addEventListener("keydown", key);
    return () => document.removeEventListener("keydown", key);
  }, []);

  function load() {
    setOpen(true);
    if (src) return;
    Promise.all([call<Order[]>("/store/orders?limit=200", { storeId }).catch(() => []), call<Product[]>("/store/products", { storeId }).catch(() => [])])
      .then(([orders, products]) => setSrc({ orders, products }));
  }

  const dq = useDebounce(q, 200);
  const hits = useMemo<Hit[]>(() => {
    const t = dq.trim().toLowerCase().replace(/^#/, "");
    if (!t || !src) return [];
    const out: Hit[] = [];
    src.products.filter((p) => p.status !== "archived" && (p.title.toLowerCase().includes(t) || p.variants.some((v) => v.sku.toLowerCase().includes(t)))).slice(0, 4)
      .forEach((p) => out.push({ kind: "Product", title: p.title, sub: `${p.variants.reduce((a, v) => a + v.on_hand, 0)} in stock · ${p.status}`, href: `${base}/products?edit=${p.id}` }));
    src.orders.filter((o) => String(o.number).includes(t) || o.customer_name.toLowerCase().includes(t) || o.phone.includes(t)).slice(0, 4)
      .forEach((o) => out.push({ kind: "Order", title: `#${o.number} · ${o.customer_name}`, sub: `${formatPrice(o.total)} · ${o.status.replace(/_/g, " ")}`, href: `${base}/orders?open=${o.id}` }));
    const seen = new Set<string>();
    src.orders.filter((o) => o.customer_name.toLowerCase().includes(t) || o.phone.includes(t)).forEach((o) => {
      if (seen.has(o.phone) || seen.size >= 3) return;
      seen.add(o.phone);
      out.push({ kind: "Customer", title: o.customer_name, sub: `${o.phone} · ${o.city}`, href: `${base}/customers?q=${encodeURIComponent(o.phone)}` });
    });
    return out;
  }, [dq, src, base]);

  return (
    <>
    <button type="button" onClick={() => setPhone(true)} aria-label="Search this store" className="dash-tap grid h-10 w-10 place-items-center rounded-xl text-ink-700 md:hidden"><Icon d={I.search} s={20} /></button>
    {phone && <button type="button" aria-label="Close search" tabIndex={-1} onClick={() => setPhone(false)} className="dialog-fade fixed inset-0 z-40 bg-ink-950/40 md:hidden" />}
    <div ref={ref} className={phone ? "fixed inset-x-0 top-0 z-50 flex items-center gap-2 bg-ink-50 px-3 pb-3 pt-[calc(.75rem+env(safe-area-inset-top))] shadow-lg md:hidden" : "relative hidden w-full max-w-md md:block"}>
      <div className="relative min-w-0 flex-1">
      <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-ink-400"><Icon d={I.search} s={16} /></span>
      <input ref={input} type="search" value={q} onChange={(e) => setQ(e.target.value)} onFocus={load}
        onKeyDown={(e) => { if (e.key === "Enter" && hits[0]) window.location.href = hits[0].href; }}
        placeholder="Search orders, products, customers" aria-label="Search this store" enterKeyHint="search"
        className="h-11 w-full rounded-xl border border-ink-200 bg-white pl-10 pr-10 text-base md:h-auto md:py-2 md:text-sm shadow-sm placeholder:text-ink-400 focus:border-ink-900 focus:outline-none focus:ring-4 focus:ring-marigold-500/25" />
      <kbd className="pointer-events-none absolute right-3 top-1/2 hidden -translate-y-1/2 rounded-md border border-ink-200 bg-ink-50 px-1.5 text-[11px] font-semibold text-ink-400 md:block">/</kbd>
      </div>
      {phone && <button type="button" onClick={() => { setPhone(false); setQ(""); }} className="shrink-0 px-1 text-sm font-semibold text-ink-700">Cancel</button>}
      {open && q.trim() && (
        <div className={`absolute top-full z-50 overflow-y-auto border-ink-200 bg-white p-1.5 shadow-2xl ${phone ? "inset-x-0 max-h-[75svh] border-t" : "inset-x-0 mt-2 max-h-[70vh] rounded-2xl border"}`}>
          {!src ? <p className="px-3 py-6 text-center text-sm text-ink-500">Searching…</p>
            : !hits.length ? <p className="px-3 py-6 text-center text-sm text-ink-500">Nothing matches “{q}”</p>
            : hits.map((h, i) => (
              <a key={i} href={h.href} className="flex items-center gap-3 rounded-xl px-3 py-2.5 hover:bg-ink-50">
                <span className={`rounded-md px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide ${h.kind === "Order" ? "bg-marigold-100 text-marigold-600" : h.kind === "Product" ? "bg-leaf-100 text-leaf-600" : "bg-magenta-100 text-magenta-600"}`}>{h.kind}</span>
                <span className="min-w-0 flex-1"><span className="block truncate text-sm font-semibold">{h.title}</span><span className="block truncate text-xs text-ink-500">{h.sub}</span></span>
              </a>
            ))}
        </div>
      )}
    </div>
    </>
  );
}

/* ---------------- new-order bell ---------------- */
function Bell({ storeId, count }: { storeId: string; count: number }) {
  const { open, setOpen, ref } = usePopover();
  const [list, setList] = useState<Order[] | null>(null);
  const base = dash(`/store/${storeId}`);
  function toggle() {
    setOpen(!open);
    if (!list) call<Order[]>("/store/orders?status=pending&limit=6", { storeId }).then(setList).catch(() => setList([]));
  }
  return (
    <div ref={ref} className="relative">
      <button onClick={toggle} aria-label={`${count} new orders`} aria-expanded={open}
        className="dash-tap relative grid h-10 w-10 place-items-center rounded-xl border border-ink-200 bg-white text-ink-700 shadow-sm transition hover:border-ink-300 hover:text-ink-900">
        <Icon d={I.bell} s={18} />
        {count > 0 && <span className="absolute -right-1.5 -top-1.5 grid h-5 min-w-5 place-items-center rounded-full bg-marigold-500 px-1 text-[11px] font-extrabold text-ink-950 ring-2 ring-ink-50">{count > 9 ? "9+" : count}</span>}
      </button>
      {open && (
        <div className="fixed inset-x-3 top-[calc(4.25rem+env(safe-area-inset-top))] z-50 overflow-hidden rounded-2xl sm:absolute sm:inset-x-auto sm:right-0 sm:top-full sm:mt-2 sm:w-80 border border-ink-200 bg-white shadow-2xl">
          <div className="flex items-center justify-between border-b border-ink-100 px-4 py-3">
            <p className="font-display font-bold">New orders</p>
            <span className="rounded-full bg-marigold-100 px-2 py-0.5 text-xs font-bold text-marigold-600">{count} waiting</span>
          </div>
          {!list ? <p className="px-4 py-8 text-center text-sm text-ink-500">Loading…</p>
            : !list.length ? <p className="px-4 py-8 text-center text-sm text-ink-500">You&apos;re all caught up.</p>
            : <ul className="max-h-80 divide-y divide-ink-100 overflow-y-auto">{list.map((o) => (
              <li key={o.id}><a href={`${base}/orders?open=${o.id}`} className="flex items-center justify-between gap-3 px-4 py-3 hover:bg-ink-50">
                <span className="min-w-0"><span className="block truncate text-sm font-semibold">{o.customer_name} <span className="font-normal text-ink-400">#{o.number}</span></span><span className="block truncate text-xs text-ink-500">{o.city} · {new Date(o.created_at).toLocaleString(undefined, { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" })}</span></span>
                <span className="tnum shrink-0 text-sm font-bold">{formatPrice(o.total)}</span>
              </a></li>
            ))}</ul>}
          <a href={`${base}/orders`} className="block border-t border-ink-100 px-4 py-2.5 text-center text-sm font-semibold text-ink-700 hover:bg-ink-50">Open all orders →</a>
        </div>
      )}
    </div>
  );
}

/* ---------------- loading skeleton ---------------- */
function NavSkeleton() {
  return (
    <div aria-hidden>
      <div className="mb-2 flex items-center gap-2.5 rounded-xl border border-white/10 bg-white/5 p-2"><Skel dark className="h-8 w-8" /><div className="flex-1"><Skel dark className="h-3 w-24" /><Skel dark className="mt-1.5 h-2 w-16" /></div></div>
      {[5, 2].map((n, g) => (
        <div key={g}><Skel dark className="mx-3 mb-3 mt-7 h-2 w-12" />
          {Array.from({ length: n }, (_, i) => <div key={i} className="flex items-center gap-3 px-3 py-2.5"><Skel dark className="h-[18px] w-[18px] !rounded-md" /><Skel dark className="h-3" style={{ width: `${55 + ((i * 17) % 35)}%` }} /></div>)}
        </div>
      ))}
    </div>
  );
}

/** What the app looks like before the user has loaded: same frame, shimmering. */
function ShellSkeleton() {
  return (
    <div role="status" aria-label="Loading your dashboard" className="min-h-screen lg:flex lg:h-screen lg:overflow-hidden">
      <aside className="relative hidden w-[256px] shrink-0 flex-col bg-ink-900 lg:flex">
        <div className="relative flex h-16 items-center px-5"><Logo light /></div>
        <div className="relative flex-1 px-3"><NavSkeleton /></div>
        <div className="relative m-3 flex items-center gap-3 rounded-2xl border border-white/10 bg-white/5 p-2.5"><Skel dark className="h-9 w-9 !rounded-full" /><div className="flex-1"><Skel dark className="h-3 w-24" /><Skel dark className="mt-1.5 h-2 w-32" /></div></div>
      </aside>
      <div className="relative min-w-0 flex-1">
        <div className="flex h-16 items-center gap-4 border-b border-ink-200/70 px-5 lg:px-8"><Skel className="h-5 w-24" /><Skel className="mx-auto hidden h-10 w-full max-w-md !rounded-xl md:block" /><Skel className="ml-auto h-10 w-10 !rounded-xl md:ml-0" /></div>
        <div className="mx-auto max-w-6xl px-4 py-8 sm:px-5 lg:px-8">
          <Skel className="h-52 !rounded-3xl" />
          <div className="mt-6"><SkelTiles /></div>
          <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_340px]"><Skel className="h-72 !rounded-2xl" /><Skel className="h-72 !rounded-2xl" /></div>
        </div>
      </div>
      <span className="sr-only">Loading your dashboard</span>
    </div>
  );
}

/* ---------------- shell ---------------- */
export default function Shell({ children, storeId, path, title }: { children: React.ReactNode; storeId?: string; path?: string; title?: string }) {
  const pathname = usePathname();
  const user = useUser();
  const { data: stores } = useLoad(() => call<MyStore[]>("/stores/mine"));
  const [lastId, setLastId] = useState<string | null>(null);
  useEffect(() => setLastId(localStorage.getItem(LAST_STORE)), []);
  // Outside a store (all-stores, admin) the menu still points at the store you used last.
  const navId = storeId ?? (stores?.find((s) => s.id === lastId) ?? stores?.[0])?.id;
  const { data: ov } = useLoad(() => (navId ? call<Overview>("/store/overview", { storeId: navId }) : Promise.resolve(null)), [navId]);
  const [open, setOpen] = useState(false);
  // Superadmins outside a store get the platform menu instead of one store's internals.
  const platformView = !!user?.is_platform_admin && !storeId;
  const { data: adminStores } = useLoad(() => (platformView ? call<{ status: string }[]>("/admin/stores?status=pending") : Promise.resolve(null)), [platformView]);
  const pendingStores = adminStores?.length;
  const { data: notice } = useLoad(() => call<{ text: string; tone: "info" | "warning" } | null>("/announcement"));
  const [hidden, setHidden] = useState<string | null>(null);
  useEffect(() => setHidden(sessionStorage.getItem("kinyo_notice_hidden")), []);
  const banner = notice && hidden !== notice.text ? (
    <div role="status" className={`mb-5 flex items-start gap-3 rounded-xl px-4 py-3 text-sm ${notice.tone === "warning" ? "bg-marigold-100 text-ink-900" : "bg-ink-100 text-ink-800"}`}>
      <span className="flex-1">{notice.text}</span>
      <button type="button" aria-label="Dismiss" className="text-ink-500 hover:text-ink-900"
        onClick={() => { sessionStorage.setItem("kinyo_notice_hidden", notice.text); setHidden(notice.text); }}>✕</button>
    </div>
  ) : null;
  if (!user) return <ShellSkeleton />;

  const store = stores?.find((s) => s.id === storeId);
  const base = dash(`/store/${navId}`);
  const here = path ?? "";
  const inStore = !!storeId;

  const Item = ({ href, label, icon, active, badge }: { href: string; label: string; icon: keyof typeof I; active: boolean; badge?: number }) => (
    <Link href={href} prefetch aria-current={active ? "page" : undefined}
      onNavigate={() => setOpen(false)}
      className={`group relative flex items-center gap-3 rounded-xl px-3 py-2.5 text-[13.5px] font-medium transition-colors ${active ? "bg-white/10 text-white" : "text-ink-300 hover:bg-white/5 hover:text-white"}`}>
      {active && <span className="absolute -left-3 top-2 h-6 w-1 rounded-r bg-marigold-500" />}
      <span className={active ? "text-marigold-400" : "text-ink-400 group-hover:text-ink-200"}><Icon d={I[icon]} /></span>{label}
      {!!badge && <span className="ml-auto rounded-full bg-marigold-500 px-2 py-0.5 text-[11px] font-bold text-ink-950">{badge}</span>}
    </Link>
  );
  const section = (t: string) => <p className="px-3 pb-2 pt-6 text-[11px] font-bold uppercase tracking-[0.14em] text-ink-500">{t}</p>;
  const is = (seg: string) => inStore && here.endsWith(seg);
  const pageName = title ?? (is("/orders") ? "Orders" : is("/analytics") ? "Analytics" : is("/products") ? "Products" : is("/categories") ? "Categories" : is("/coupons") ? "Coupons" : is("/customers") ? "Customers" : is("/team") ? "Team" : is("/brand") ? "Brand and theme" : is("/integrations") ? "Integrations" : is("/settings") ? "Settings" : is("/billing") ? "Billing" : storeId ? "Home" : here === "/admin" ? "Platform overview" : here === "/admin/stores" ? "Platform stores" : here === "/admin/plans" ? "Plans" : here === "/admin/payments" ? "Payments" : here === "/admin/users" ? "Users" : here === "/admin/activity" ? "Activity" : here === "/admin/settings" ? "Platform settings" : here === "/profile" ? "Profile" : "All stores");

  // Phones and tablets: the most used pages as a bottom tab bar; "More" opens the full menu.
  type Tab = { label: string; icon: keyof typeof I; on: boolean; href: string; badge?: number } | { label: string; on: boolean };
  const mainTabs: Tab[] = platformView ? [
    { label: "Overview", icon: "chart", href: dash("/admin"), on: here === "/admin" },
    { label: "Stores", icon: "stores", href: dash("/admin/stores"), on: here === "/admin/stores", badge: pendingStores },
    { label: "Users", icon: "team", href: dash("/admin/users"), on: here === "/admin/users" },
    { label: "Payments", icon: "card", href: dash("/admin/payments"), on: here === "/admin/payments" },
  ] : navId ? [
    { label: "Home", icon: "home", href: base, on: inStore && here === base },
    { label: "Orders", icon: "orders", href: `${base}/orders`, on: is("/orders"), badge: ov?.pending_orders },
    { label: "Products", icon: "box", href: `${base}/products`, on: is("/products") },
    { label: "Customers", icon: "customers", href: `${base}/customers`, on: is("/customers") },
  ] : [];
  const tabs: Tab[] = mainTabs.length ? [...mainTabs, { label: "More", on: open || !mainTabs.some((t) => t.on) }] : [];

  // First visit with no store yet: a menu with nothing in it only distracts, so show a slim top bar
  // and give the onboarding the full width. The sidebar appears once the first store exists.
  if (stores?.length === 0 && here === "/" && !user.is_platform_admin) {
    return (
      <div className="min-h-screen bg-ink-50">
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between border-b border-ink-200/70 bg-ink-50/90 px-4 backdrop-blur sm:px-8">
          <a href={dash("/")} aria-label="Kinyo home"><Logo /></a>
          <div className="flex items-center gap-2">
            <a href={dash("/profile")} title="Your profile" className="flex items-center gap-2 rounded-xl p-1 pr-1.5 hover:bg-ink-100">
              <span className="hidden text-right sm:block">
                <span className="block text-sm font-semibold leading-tight text-ink-900">{user.full_name}</span>
                <span className="block text-xs text-ink-500">{user.email}</span>
              </span>
              <UserAvatar user={user} size={36} />
            </a>
            <button onClick={() => { setToken(null); window.location.href = dash("/login"); }} aria-label="Log out" title="Log out" className="rounded-lg p-2 text-ink-500 hover:bg-ink-100 hover:text-ink-900"><Icon d={I.out} /></button>
          </div>
        </header>
        <main className="px-4 py-6 sm:px-8 sm:py-10"><div className="mx-auto max-w-6xl">{banner}{children}</div></main>
        <CreateStoreDialog />
      </div>
    );
  }

  return (
    <div className="min-h-screen lg:flex lg:h-screen lg:overflow-hidden">
      {open && <button aria-label="Close menu" onClick={() => setOpen(false)} className="dialog-fade fixed inset-0 z-30 bg-ink-950/40 lg:hidden" />}
      <aside className={`fixed inset-y-0 left-0 z-40 flex w-72 pb-[env(safe-area-inset-bottom)] pt-[env(safe-area-inset-top)] lg:pb-0 lg:pt-0 max-w-[85vw] flex-col bg-ink-900 shadow-xl transition-transform duration-200 motion-reduce:transition-none lg:relative lg:z-auto lg:h-full lg:w-[256px] lg:max-w-none lg:shrink-0 lg:translate-x-0 lg:shadow-none ${open ? "translate-x-0" : "invisible -translate-x-full lg:visible"}`}>
        <div className="relative flex h-16 items-center px-5"><a href={dash("/")}><Logo light /></a></div>
        <nav onClick={(e) => { if ((e.target as HTMLElement).closest("a")) setOpen(false); }} className="dashboard-scrollbar relative flex-1 overflow-y-auto px-3 pb-4">
          {platformView ? (
            <>
              {section("Platform")}
              <div className="space-y-0.5">
                <Item href={dash("/admin")} label="Overview" icon="chart" active={here === "/admin"} />
                <Item href={dash("/admin/stores")} label="Stores" icon="stores" active={here === "/admin/stores"} badge={pendingStores} />
                <Item href={dash("/admin/plans")} label="Plans" icon="grid" active={here === "/admin/plans"} />
                <Item href={dash("/admin/payments")} label="Payments" icon="orders" active={here === "/admin/payments"} />
                <Item href={dash("/admin/users")} label="Users" icon="team" active={here === "/admin/users"} />
                <Item href={dash("/admin/activity")} label="Activity" icon="orders" active={here === "/admin/activity"} />
                <Item href={dash("/admin/settings")} label="Settings" icon="gear" active={here === "/admin/settings"} />
              </div>
              {!!stores?.length && <>{section("Your stores")}<Switcher stores={stores} current={store} /></>}
            </>
          ) : <>
          {!stores ? <NavSkeleton /> : stores.length > 0 && <Switcher stores={stores} current={store} />}
          {!stores ? null : navId ? (
            <>
              {section("Sell")}
              <div className="space-y-0.5">
                <Item href={base} label="Home" icon="home" active={inStore && here === base} />
                <Item href={`${base}/orders`} label="Orders" icon="orders" active={is("/orders")} badge={ov?.pending_orders} />
                <Item href={`${base}/products`} label="Products" icon="box" active={is("/products")} />
                <Item href={`${base}/categories`} label="Categories" icon="grid" active={is("/categories")} />
                <Item href={`${base}/coupons`} label="Coupons" icon="tag" active={is("/coupons")} />
                <Item href={`${base}/customers`} label="Customers" icon="customers" active={is("/customers")} />
                <Item href={`${base}/analytics`} label="Analytics" icon="chart" active={is("/analytics")} />
              </div>
              {section("Manage")}
              <div className="space-y-0.5">
                <Item href={`${base}/team`} label="Team" icon="team" active={is("/team")} />
                <Item href={`${base}/brand`} label="Brand and theme" icon="brush" active={is("/brand")} />
                <Item href={`${base}/integrations`} label="Integrations" icon="integrations" active={is("/integrations")} />
                <Item href={`${base}/settings`} label="Settings" icon="gear" active={is("/settings")} />
                <Item href={`${base}/billing`} label="Billing" icon="card" active={is("/billing")} />
              </div>
            </>
          ) : (
            <Item href={dash("/?all")} label="All stores" icon="stores" active={here === "/"} />
          )}
          {user.is_platform_admin && <>{section("Platform")}<Item href={dash("/admin")} label="Platform console" icon="shield" active={false} /></>}
          </>}
        </nav>
        <div className="relative m-3 flex items-center gap-3 rounded-2xl border border-white/10 bg-white/5 p-2.5">
          <a href={dash("/profile")} title="Your profile" className={`flex min-w-0 flex-1 items-center gap-3 rounded-xl p-0.5 hover:bg-white/5 ${here === "/profile" ? "ring-1 ring-marigold-500/60" : ""}`}>
            <UserAvatar user={user} size={36} />
            <div className="min-w-0 flex-1"><p className="truncate text-sm font-semibold text-white">{user.full_name}</p><p className="truncate text-xs text-ink-400">{user.email}</p></div>
          </a>
          <button onClick={() => { setToken(null); window.location.href = dash("/login"); }} aria-label="Log out" title="Log out" className="rounded-lg p-2 text-ink-400 hover:bg-white/10 hover:text-white"><Icon d={I.out} /></button>
        </div>
      </aside>

      <div key={pathname} className="relative min-w-0 lg:h-full lg:flex-1 lg:overflow-y-auto">
        <header className="sticky top-0 z-20 border-b border-ink-200/70 bg-ink-50/90 pt-[env(safe-area-inset-top)] backdrop-blur-xl lg:bg-ink-50 lg:backdrop-blur-none">
          <div className="flex h-14 items-center gap-2 px-4 sm:gap-3 sm:px-5 md:h-16 lg:px-8">
          {/* phones: the store (or Kinyo) mark opens the menu, next to the page name */}
          <button className="dash-tap -ml-1 flex min-w-0 items-center gap-2.5 rounded-xl p-1 lg:hidden" onClick={() => setOpen(!open)} aria-label="Menu" aria-expanded={open}>
            {platformView || !navId ? <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-ink-900 text-white"><Icon d={I.menu} s={17} /></span> : <StoreMark store={store ?? stores?.find((s) => s.id === navId)} />}
            <span className="truncate font-display text-[17px] font-bold">{pageName}</span>
          </button>
          <p className="hidden shrink-0 font-display text-lg font-bold lg:block">{pageName}</p>
          <div className="flex flex-1 justify-end gap-2 md:justify-center">{navId && !platformView && <Search storeId={navId} />}</div>
          <div className="flex shrink-0 items-center gap-2">
            {navId && !platformView && <Bell storeId={navId} count={ov?.pending_orders ?? 0} />}
            {store?.status === "active" && (
              <a href={storefrontUrl(store.slug)} target="_blank" rel="noreferrer" title="View storefront" className="hidden h-10 items-center gap-2 rounded-xl border border-ink-200 bg-white px-3.5 text-sm font-semibold shadow-sm transition hover:border-ink-300 hover:shadow sm:inline-flex"><span className="pulse-dot h-1.5 w-1.5 rounded-full bg-leaf-600" /><span className="hidden xl:inline">View storefront</span><Icon d={I.ext} s={14} /></a>
            )}
          </div>
          </div>
        </header>
        <main className="relative px-4 py-5 sm:px-5 sm:py-8 lg:px-8"><div className="mx-auto max-w-6xl">{banner}{children}</div></main>
        {tabs.length > 0 && <div aria-hidden className="dash-tabbar-space lg:hidden" />}
        <CreateStoreDialog />
      </div>
      {tabs.length > 0 && (
        <nav aria-label="Quick menu" className="dash-tabbar fixed inset-x-0 bottom-0 z-[25] border-t border-ink-200/80 bg-white/95 backdrop-blur-xl lg:hidden">
          <ul className="mx-auto grid max-w-lg grid-cols-5">
            {tabs.map((t) => (
              <li key={t.label}>
                {"href" in t ? (
                  <Link href={t.href} prefetch aria-current={t.on ? "page" : undefined} className={`dash-tap relative flex h-14 flex-col items-center justify-center gap-0.5 text-[10.5px] font-semibold ${t.on ? "text-ink-900" : "text-ink-400"}`}>
                    {t.on && <span aria-hidden className="absolute top-0 h-[3px] w-8 rounded-b-full bg-marigold-500" />}
                    <span className={`relative grid h-7 w-12 place-items-center rounded-full transition-colors ${t.on ? "bg-marigold-100 text-ink-900" : ""}`}>
                      <Icon d={I[t.icon]} s={20} />
                      {!!t.badge && <span className="absolute -right-0.5 -top-1 grid h-[18px] min-w-[18px] place-items-center rounded-full bg-marigold-500 px-1 text-[10px] font-extrabold text-ink-950 ring-2 ring-white">{t.badge > 99 ? "99+" : t.badge}</span>}
                    </span>
                    {t.label}
                  </Link>
                ) : (
                  <button type="button" onClick={() => setOpen(true)} aria-expanded={open} className={`dash-tap flex h-14 w-full flex-col items-center justify-center gap-0.5 text-[10.5px] font-semibold ${t.on ? "text-ink-900" : "text-ink-400"}`}>
                    <span className={`grid h-7 w-12 place-items-center rounded-full ${t.on ? "bg-marigold-100" : ""}`}><Icon d={I.grid} s={20} /></span>{t.label}
                  </button>
                )}
              </li>
            ))}
          </ul>
        </nav>
      )}
    </div>
  );
}
