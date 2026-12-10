"use client";
import { useEffect, useState } from "react";
import { useStoreId } from "@/components/StoreShell";
import { Avatar, Badge, Empty, Ico, Panel, Pills, Placeholder, Skel, SkelChart, SkelRows, StatTiles, icons } from "@/components/ui";
import { Analytics, MyStore, Order, Overview, Product, formatPrice, mediaUrl } from "@/lib/api";
import { dash, storefrontLabel, storefrontUrl } from "@/lib/routes";
import { call, useLoad } from "@/lib/client";

const ago = (iso: string) => {
  const m = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
  if (m < 1) return "just now";
  if (m < 60) return `${m} min ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h} hr ago`;
  const d = Math.round(h / 24);
  return `${d} day${d > 1 ? "s" : ""} ago`;
};

const compact = (n: number) => (n >= 100000 ? `${(n / 100000).toFixed(1)}L` : n >= 1000 ? `${(n / 1000).toFixed(n >= 10000 ? 0 : 1)}k` : String(Math.round(n)));

/** Smooth area chart of daily sales with a hover readout. */
function SalesChart({ data }: { data: Analytics["series"] }) {
  const [hover, setHover] = useState<number | null>(null);
  const W = 640, H = 200, P = 8;
  const max = Math.max(...data.map((d) => d.sales), 1);
  const x = (i: number) => P + (i * (W - P * 2)) / Math.max(data.length - 1, 1);
  const y = (v: number) => H - P - (v / max) * (H - P * 2 - 16);
  const pts = data.map((d, i) => [x(i), y(d.sales)] as const);
  const line = pts.map(([a, b], i) => {
    if (!i) return `M${a},${b}`;
    const [pa, pb] = pts[i - 1]; const cx = (pa + a) / 2;
    return `C${cx},${pb} ${cx},${b} ${a},${b}`;
  }).join(" ");
  const h = hover !== null ? data[hover] : null;
  return (
    <div className="relative">
      <svg viewBox={`0 0 ${W} ${H}`} className="h-52 w-full" preserveAspectRatio="none" role="img" aria-label="Sales per day"
        onMouseLeave={() => setHover(null)}
        onMouseMove={(e) => { const r = e.currentTarget.getBoundingClientRect(); setHover(Math.round(((e.clientX - r.left) / r.width) * (data.length - 1))); }}>
        <defs><linearGradient id="area" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor="#F2A900" stopOpacity=".35" /><stop offset="1" stopColor="#F2A900" stopOpacity="0" /></linearGradient></defs>
        {[0.25, 0.5, 0.75].map((t) => <line key={t} x1="0" x2={W} y1={H * t} y2={H * t} stroke="#ecedf4" strokeDasharray="4 6" vectorEffect="non-scaling-stroke" />)}
        <path d={`${line} L${x(data.length - 1)},${H} L${x(0)},${H} Z`} fill="url(#area)" />
        <path d={line} fill="none" stroke="#14183a" strokeWidth="2.5" vectorEffect="non-scaling-stroke" strokeLinecap="round" />
        {hover !== null && <line x1={x(hover)} x2={x(hover)} y1="0" y2={H} stroke="#F2A900" strokeWidth="1.5" vectorEffect="non-scaling-stroke" />}
      </svg>
      {hover !== null && h && (
        <span className="pointer-events-none absolute h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white bg-marigold-500 shadow" style={{ left: `${(x(hover) / W) * 100}%`, top: `${(y(h.sales) / H) * 208}px` }} />
      )}
      <div className="mt-2 flex justify-between text-[11px] text-ink-400">
        {[data[0], data[Math.floor(data.length / 2)], data[data.length - 1]].map((d, i) => d && <span key={i}>{new Date(d.date + "T00:00").toLocaleDateString(undefined, { day: "numeric", month: "short" })}</span>)}
      </div>
      {h && (
        <div className="pointer-events-none absolute right-0 top-0 rounded-xl bg-ink-900 px-3 py-2 text-xs text-white shadow-lg">
          <p className="font-semibold">{new Date(h.date + "T00:00").toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short" })}</p>
          <p className="tnum">{formatPrice(h.sales)} · {h.orders} order{h.orders === 1 ? "" : "s"} · {h.visitors} visitor{h.visitors === 1 ? "" : "s"}</p>
        </div>
      )}
    </div>
  );
}

export default function Home() {
  const id = useStoreId();
  const { data: stores } = useLoad(() => call<MyStore[]>("/stores/mine"));
  const { data: ov } = useLoad(() => call<Overview>("/store/overview", { storeId: id }), [id]);
  const { data: orders } = useLoad(() => call<Order[]>("/store/orders?limit=5", { storeId: id }), [id]);
  const [copied, setCopied] = useState(false);
  const [days, setDays] = useState(7);
  // ?welcome=1 is set right after a store is created; drop it from the URL so a refresh doesn't repeat it.
  const [welcome, setWelcome] = useState(false);
  useEffect(() => {
    const u = new URL(window.location.href);
    if (!u.searchParams.has("welcome")) return;
    setWelcome(true);
    u.searchParams.delete("welcome");
    window.history.replaceState(null, "", u.pathname + u.search);
  }, []);
  const { data: an, error: anErr } = useLoad(() => call<Analytics>(`/store/analytics?days=${days}`, { storeId: id }), [id, days]);
  const { data: products } = useLoad(() => call<Product[]>("/store/products", { storeId: id }), [id]);
  const lowStock = (products ?? []).filter((p) => p.status !== "archived")
    .flatMap((p) => p.variants.filter((v) => v.track_inventory && v.on_hand - v.reserved <= 3).map((v) => ({ p, v, left: v.on_hand - v.reserved })))
    .sort((a, b) => a.left - b.left).slice(0, 5);
  const store = stores?.find((s) => s.id === id);
  const url = store ? storefrontUrl(store.slug) : "";
  const base = dash(`/store/${id}`);

  const steps = [
    { done: !!store?.logo_url, text: "Add your logo", sub: "Makes your store instantly recognisable", href: `${base}/settings` },
    { done: (ov?.published ?? 0) > 0, text: "Publish your first product", sub: "Customers can't order what they can't see", href: `${base}/products` },
    { done: !!store && (Number(store.shipping_fee) > 0 || store.free_shipping_over !== null), text: "Set your delivery charge", sub: "So totals are right at checkout", href: `${base}/settings` },
  ];
  const doneCount = steps.filter((s) => s.done).length;
  const pct = Math.round((doneCount / steps.length) * 100);

  const pending = ov?.pending_orders ?? 0;
  const headline = !ov ? "Loading your store…"
    : pending > 0 ? `You have ${pending} new order${pending > 1 ? "s" : ""} to confirm.`
    : (ov.published ?? 0) === 0 ? "Add a product and you're ready to sell."
    : "All caught up. Time to share your link.";

  const copy = () => { navigator.clipboard.writeText(url); setCopied(true); setTimeout(() => setCopied(false), 1800); };
  const share = `https://wa.me/?text=${encodeURIComponent(`Order from ${store?.name ?? "my store"} here: ${url}`)}`;

  return (
    <>
      {/* ---------- first-run + approval ---------- */}
      {welcome && store && (
        <section className="dash-in relative mb-4 overflow-hidden rounded-2xl border border-marigold-400/60 bg-gradient-to-r from-marigold-100 via-white to-white p-5">
          <div className="flex flex-wrap items-center gap-4">
            <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-marigold-500 text-xl" aria-hidden>🎉</span>
            <div className="min-w-0 flex-1">
              <p className="font-display text-lg font-bold">{store.name} is ready.</p>
              <p className="text-sm text-ink-600">Three quick steps and customers can start ordering: add your logo, publish a product, set your delivery charge.</p>
            </div>
            <a href={`${base}/products`} className="rounded-xl bg-ink-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-ink-700">Add first product →</a>
            <button onClick={() => setWelcome(false)} aria-label="Dismiss" className="rounded-lg p-1.5 text-ink-400 hover:bg-ink-100 hover:text-ink-900">✕</button>
          </div>
        </section>
      )}
      {store?.status === "pending" && (
        <section className="dash-in mb-4 flex flex-wrap items-center gap-4 rounded-2xl border border-ink-200 bg-white p-5">
          <span className="relative grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-ink-100 text-ink-700">
            <Ico d="M12 7v5l3 2M12 21a9 9 0 100-18 9 9 0 000 18z" s={22} />
            <span className="pulse-dot absolute -right-0.5 -top-0.5 h-3 w-3 rounded-full bg-marigold-500 ring-2 ring-white" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="font-display text-lg font-bold">Waiting for approval</p>
            <p className="text-sm text-ink-600">Kinyo reviews new stores before customers can see them. Add products and set up your look in the meantime; everything goes live the moment you&apos;re approved.</p>
          </div>
        </section>
      )}
      {store?.status === "suspended" && (
        <section className="dash-in mb-4 rounded-2xl border border-magenta-600/30 bg-magenta-100 p-5">
          <p className="font-display text-lg font-bold text-magenta-600">This store is suspended</p>
          <p className="text-sm text-ink-700">Customers can&apos;t see it right now. Contact Kinyo support to find out why and get it back online.</p>
        </section>
      )}

      {/* ---------- hero ---------- */}
      <section className="dash-in relative mb-6 overflow-hidden rounded-3xl bg-ink-900 p-6 text-white sm:p-8">
        <div className="bg-grid-dark absolute inset-0" aria-hidden />
        <div className="absolute -right-16 -top-20 h-72 w-72 rounded-full blur-3xl" style={{ background: `${store?.theme.primary && store.theme.primary !== "#14183a" ? store.theme.primary : "#F2A900"}40` }} aria-hidden />
        <div className="relative grid gap-6 lg:grid-cols-[1fr_auto] lg:items-end">
          <div>
            <p className="flex items-center gap-2 text-sm font-semibold text-marigold-400">
              {store && <Badge v={store.status} />} {store?.name}
            </p>
            {ov ? <h1 className="mt-3 max-w-xl text-3xl font-extrabold leading-tight sm:text-4xl">{headline}</h1> : <div className="mt-4 max-w-xl"><Skel dark className="h-8 w-full" /><Skel dark className="mt-3 h-8 w-2/3" /></div>}
            <div className="mt-5 flex flex-wrap gap-2">
              {pending > 0
                ? <a href={`${base}/orders`} className="inline-flex items-center gap-2 rounded-xl bg-marigold-500 px-4 py-2.5 text-sm font-bold text-ink-950 transition hover:bg-marigold-400"><Ico d={icons.receipt} s={16} />Review orders</a>
                : <a href={`${base}/products`} className="inline-flex items-center gap-2 rounded-xl bg-marigold-500 px-4 py-2.5 text-sm font-bold text-ink-950 transition hover:bg-marigold-400"><Ico d={icons.plus} s={16} />Add a product</a>}
              <a href={`${base}/analytics`} className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-white/5 px-4 py-2.5 text-sm font-semibold transition hover:bg-white/10"><Ico d={icons.chart} s={16} />See analytics</a>
            </div>
          </div>

          {!store && <div className="w-full rounded-2xl border border-white/10 bg-white/5 p-4 lg:w-80" aria-hidden><Skel dark className="h-2.5 w-24" /><Skel dark className="mt-2.5 h-5 w-48" /><div className="mt-4 grid grid-cols-2 gap-2"><Skel dark className="h-9 !rounded-xl" /><Skel dark className="h-9 !rounded-xl" /></div></div>}
          {store && (
            <div className="w-full rounded-2xl border border-white/10 bg-white/5 p-4 backdrop-blur lg:w-80">
              <p className="text-xs font-semibold uppercase tracking-wider text-ink-400">Your storefront</p>
              <a href={url} target="_blank" rel="noreferrer" className="mt-1 block truncate font-display text-lg font-bold hover:text-marigold-400">{storefrontLabel(store.slug)}</a>
              <div className="mt-3 grid grid-cols-2 gap-2">
                <button onClick={copy} className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-white px-3 py-2 text-sm font-semibold text-ink-900 transition hover:bg-ink-100">
                  <Ico d={copied ? icons.check : icons.link} s={15} />{copied ? "Copied!" : "Copy link"}
                </button>
                <a href={share} target="_blank" rel="noreferrer" className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-white/15 px-3 py-2 text-sm font-semibold transition hover:bg-white/10">Share ↗</a>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* ---------- stats ---------- */}
      <div className="mb-6">
        <StatTiles stats={[
          { label: "New orders", value: ov?.pending_orders, icon: "bag", tone: "marigold", alert: !!ov?.pending_orders, note: pending ? "Waiting for you to confirm" : "Nothing waiting", href: `${base}/orders` },
          { label: "Being delivered", value: ov?.open_orders, icon: "truck", tone: "ink", note: "Confirmed or on the way", href: `${base}/orders` },
          { label: "Cash collected", value: ov ? formatPrice(ov.revenue) : undefined, icon: "cash", tone: "leaf", note: "From delivered orders" },
          { label: "Running low", value: ov?.low_stock, icon: "alert", tone: "magenta", alert: !!ov?.low_stock, note: ov?.low_stock ? "Restock before they sell out" : "Stock looks healthy", href: `${base}/products` },
        ]} />
      </div>

      {/* ---------- report ---------- */}
      {!anErr && (
        <div className="mb-6 grid gap-6 lg:grid-cols-[1fr_340px]">
          <Panel className="dash-in p-5 sm:p-6">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <p className="text-sm font-medium text-ink-500">Sales, last {days} days</p>
                {an ? <p className="tnum mt-1 font-display text-3xl font-extrabold">{formatPrice(an.sales)}</p> : <><Skel className="mt-2 h-8 w-40" /><Skel className="mt-2 h-2.5 w-32" /></>}
                {an && (an.delta.sales === null
                  ? <p className="mt-1 text-xs text-ink-400">First period with data</p>
                  : <p className={`mt-1 text-xs font-semibold ${an.delta.sales >= 0 ? "text-leaf-600" : "text-magenta-600"}`}>{an.delta.sales >= 0 ? "▲" : "▼"} {Math.abs(an.delta.sales)}% <span className="font-normal text-ink-400">vs the {days} days before</span></p>)}
              </div>
              <Pills label="Range" value={days} onChange={setDays} options={[{ v: 7, label: "7 days" }, { v: 30, label: "30 days" }]} />
            </div>
            <div className="mt-4 grid grid-cols-3 gap-3 border-y border-ink-100 py-3 text-center">
              {[["Orders", an?.orders], ["Visitors", an?.visitors], ["Avg. order", an ? `Rs. ${compact(an.avg_order)}` : undefined]].map(([k, v]) => (
                <div key={k as string}>{v == null ? <Skel className="mx-auto mb-1.5 mt-1 h-5 w-12" /> : <p className="tnum font-display text-lg font-bold">{v}</p>}<p className="text-xs text-ink-500">{k}</p></div>
              ))}
            </div>
            <div className="mt-4">
              {!an ? <SkelChart />
                : an.orders + an.visitors === 0 ? <div className="grid h-52 place-items-center rounded-xl bg-ink-50/70 text-center text-sm text-ink-500"><p>No visits or orders yet in this period.<br />Share your store link to get things moving.</p></div>
                : <SalesChart data={an.series} />}
            </div>
          </Panel>

          <Panel className="dash-in p-5 sm:p-6">
            <div className="flex items-center justify-between"><h2 className="font-display text-lg font-bold">Best sellers</h2><a href={`${base}/analytics`} className="text-xs font-semibold text-ink-500 hover:text-ink-900">Details →</a></div>
            <p className="text-xs text-ink-500">By revenue, last {days} days</p>
            {!an ? <div className="mt-4 space-y-4">{[0, 1, 2, 3, 4].map((i) => <div key={i} className="flex items-center gap-3"><Skel className="h-7 w-7 shrink-0" /><div className="flex-1"><Skel className="h-3" /><Skel className="mt-2 h-1.5" /></div><Skel className="h-4 w-12" /></div>)}</div> : !an.top_products.length ? <p className="py-10 text-center text-sm text-ink-500">Your best sellers appear here after the first orders.</p> : (
              <ol className="mt-4 space-y-3">
                {an.top_products.slice(0, 5).map((t, i) => (
                  <li key={`${i}-${t.title}`} className="flex items-center gap-3">
                    <span className={`grid h-7 w-7 shrink-0 place-items-center rounded-lg text-xs font-extrabold ${i === 0 ? "bg-marigold-500 text-ink-950" : "bg-ink-100 text-ink-600"}`}>{i + 1}</span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold">{t.title}</p>
                      <div className="mt-1 h-1.5 rounded-full bg-ink-100"><div className="h-full rounded-full bg-gradient-to-r from-marigold-500 to-marigold-400" style={{ width: `${(t.revenue / an.top_products[0].revenue) * 100}%` }} /></div>
                    </div>
                    <div className="text-right"><p className="tnum text-sm font-bold">Rs. {compact(t.revenue)}</p><p className="text-[11px] text-ink-500">{t.units} sold</p></div>
                  </li>
                ))}
              </ol>
            )}
          </Panel>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
        {/* ---------- latest orders ---------- */}
        <Panel className="dash-in overflow-hidden">
          <div className="flex items-center justify-between border-b border-ink-100 px-5 py-4">
            <div><h2 className="font-display text-lg font-bold">Latest orders</h2><p className="text-xs text-ink-500">The five most recent, newest first</p></div>
            <a href={`${base}/orders`} className="rounded-lg px-3 py-1.5 text-sm font-semibold text-ink-700 transition hover:bg-ink-100">See all →</a>
          </div>
          {!orders ? <SkelRows label="Loading orders" /> : !orders.length ? (
            <Empty icon="bag" title="No orders yet" text="Share your storefront link in your bio and messages. Your first order lands right here.">
              {store && <button onClick={copy} className="rounded-xl bg-ink-900 px-4 py-2 text-sm font-semibold text-white hover:bg-ink-700">{copied ? "Copied!" : "Copy store link"}</button>}
            </Empty>
          ) : (
            <ul className="divide-y divide-ink-100">
              {orders.map((o) => (
                <li key={o.id}>
                  <a href={`${base}/orders`} className="flex items-center gap-4 px-5 py-3.5 transition-colors hover:bg-ink-50">
                    <Avatar name={o.customer_name} />
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-semibold">{o.customer_name} <span className="font-normal text-ink-400">#{o.number}</span></p>
                      <p className="truncate text-sm text-ink-500">{o.city} · {o.items.reduce((a, i) => a + i.quantity, 0)} item{o.items.reduce((a, i) => a + i.quantity, 0) > 1 ? "s" : ""} · {ago(o.created_at)}</p>
                    </div>
                    <div className="hidden sm:block"><Badge v={o.status} /></div>
                    <span className="tnum w-28 text-right font-display font-bold">{formatPrice(o.total)}</span>
                  </a>
                </li>
              ))}
            </ul>
          )}
        </Panel>

        <div className="space-y-6">
          {/* ---------- setup ---------- */}
          <Panel className="dash-in p-5">
            <div className="flex items-center gap-4">
              <div className="relative h-16 w-16 shrink-0">
                <svg viewBox="0 0 36 36" className="h-16 w-16 -rotate-90" aria-hidden>
                  <circle cx="18" cy="18" r="15.5" fill="none" stroke="#ecedf4" strokeWidth="4" />
                  <circle cx="18" cy="18" r="15.5" fill="none" stroke={pct === 100 ? "#1f7a4d" : "#F2A900"} strokeWidth="4" strokeLinecap="round" strokeDasharray={`${(pct / 100) * 97.4} 97.4`} className="transition-all duration-700" />
                </svg>
                <span className="tnum absolute inset-0 grid place-items-center font-display text-sm font-extrabold">{pct}%</span>
              </div>
              <div>
                <h2 className="font-display text-lg font-bold">{pct === 100 ? "Store fully set up" : "Finish setting up"}</h2>
                <p className="text-sm text-ink-500">{pct === 100 ? "Everything a customer needs is in place." : `${steps.length - doneCount} step${steps.length - doneCount > 1 ? "s" : ""} to a store customers trust`}</p>
              </div>
            </div>
            <ul className="mt-5 space-y-1">
              {steps.map((s) => (
                <li key={s.text}>
                  <a href={s.href} className="group flex items-center gap-3 rounded-xl p-2 transition-colors hover:bg-ink-50">
                    <span className={`grid h-7 w-7 shrink-0 place-items-center rounded-full ${s.done ? "bg-leaf-600 text-white" : "border-2 border-dashed border-ink-300 text-transparent group-hover:border-marigold-500"}`}><Ico d={icons.check} s={14} /></span>
                    <span className="min-w-0 flex-1">
                      <span className={`block text-sm ${s.done ? "text-ink-400 line-through" : "font-semibold"}`}>{s.text}</span>
                      {!s.done && <span className="block text-xs text-ink-500">{s.sub}</span>}
                    </span>
                    {!s.done && <span className="text-ink-300 transition-transform group-hover:translate-x-0.5 group-hover:text-ink-700">→</span>}
                  </a>
                </li>
              ))}
            </ul>
          </Panel>

          {/* ---------- low stock ---------- */}
          {lowStock.length > 0 && (
            <Panel className="dash-in overflow-hidden">
              <div className="flex items-center justify-between px-5 pt-5"><h2 className="font-display text-lg font-bold">Restock soon</h2><span className="rounded-full bg-magenta-100 px-2 py-0.5 text-xs font-bold text-magenta-600">{lowStock.length}</span></div>
              <ul className="mt-3 divide-y divide-ink-100">
                {lowStock.map(({ p, v, left }) => (
                  <li key={v.id}><a href={`${base}/products?q=${encodeURIComponent(p.title)}`} className="flex items-center gap-3 px-5 py-2.5 hover:bg-ink-50">
                    <span className="h-9 w-9 shrink-0 overflow-hidden rounded-lg ring-1 ring-ink-200">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      {p.images[0] ? <img src={mediaUrl(p.images[0])} alt="" className="h-full w-full object-cover" /> : <Placeholder text={p.title} className="!text-xs" />}
                    </span>
                    <span className="min-w-0 flex-1"><span className="block truncate text-sm font-semibold">{p.title}</span><span className="block truncate text-xs text-ink-500">{v.sku}{p.variants.length > 1 ? ` · ${v.title}` : ""}</span></span>
                    <span className={`tnum shrink-0 rounded-lg px-2 py-1 text-xs font-bold ${left <= 0 ? "bg-magenta-600 text-white" : "bg-magenta-100 text-magenta-600"}`}>{left <= 0 ? "Sold out" : `${left} left`}</span>
                  </a></li>
                ))}
              </ul>
            </Panel>
          )}

          {/* ---------- quick actions ---------- */}
          <Panel className="dash-in p-5">
            <h2 className="font-display text-lg font-bold">Quick actions</h2>
            <div className="mt-4 grid grid-cols-2 gap-2.5">
              {[
                ["Add product", icons.plus, `${base}/products`, "bg-marigold-100 text-marigold-600"],
                ["Orders", icons.receipt, `${base}/orders`, "bg-ink-100 text-ink-700"],
                ["Invite team", icons.users, `${base}/team`, "bg-leaf-100 text-leaf-600"],
                ["Edit look", icons.sparkle, `${base}/settings`, "bg-magenta-100 text-magenta-600"],
              ].map(([label, d, href, tone]) => (
                <a key={label} href={href} className="group rounded-2xl border border-ink-200 p-3.5 transition-all hover:-translate-y-0.5 hover:border-ink-300 hover:shadow-[0_12px_24px_-16px_rgba(20,24,58,0.4)]">
                  <span className={`grid h-9 w-9 place-items-center rounded-xl ${tone}`}><Ico d={d} s={17} /></span>
                  <span className="mt-2.5 block text-sm font-semibold">{label}</span>
                </a>
              ))}
            </div>
          </Panel>
        </div>
      </div>
    </>
  );
}
