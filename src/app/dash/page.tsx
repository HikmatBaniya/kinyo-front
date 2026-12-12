"use client";
import { useEffect, useState } from "react";
import Shell from "@/components/Shell";
import { Badge, Button, Ico, PageLoading, Panel, Skel, icons } from "@/components/ui";
import { MyStore, mediaUrl } from "@/lib/api";
import { dash, storefrontLabel, storefrontUrl } from "@/lib/routes";
import { LAST_STORE, call, useLoad, useUser } from "@/lib/client";
import { openCreateStore } from "@/components/CreateStoreDialog";
import FirstStore from "@/components/FirstStore";
import PendingInvites from "@/components/PendingInvites";

function StoreCard({ s }: { s: MyStore }) {
  const brand = s.theme.primary ?? "#14183a";
  return (
    <Panel className="dash-in overflow-hidden transition-colors hover:border-ink-300">
      <a href={dash(`/store/${s.id}`)} className="block">
        <div className="relative">
        <div className="relative h-32 overflow-hidden" style={{ background: brand }}>
<div className="absolute right-4 top-4"><Badge v={s.status} /></div>
        </div>
          <div className="absolute bottom-0 left-5 z-10 translate-y-1/2">
            {s.logo_url
              // eslint-disable-next-line @next/next/no-img-element
              ? <img src={mediaUrl(s.logo_url)} alt="" className="h-16 w-16 rounded-2xl border-4 border-white bg-white object-contain shadow-lg" />
              : <span className="grid h-16 w-16 place-items-center rounded-2xl border-4 border-white bg-ink-900 font-display text-2xl font-bold text-white shadow-lg">{s.name.slice(0, 1).toUpperCase()}</span>}
          </div>
          </div>
        <div className="px-5 pb-5 pt-11">
          <h2 className="font-display text-xl font-bold">{s.name}</h2>
          <p className="mt-1 flex items-center gap-1.5 truncate text-sm text-ink-500"><Ico d={icons.link} s={13} />{storefrontLabel(s.slug)}</p>
          <span className="mt-3 inline-block rounded-full bg-ink-100 px-2.5 py-0.5 text-xs font-semibold capitalize text-ink-600">{s.role}</span>
        </div>
      </a>
      <div className="flex border-t border-ink-100 text-sm font-semibold">
        <a href={dash(`/store/${s.id}`)} className="flex-1 px-5 py-3.5 text-center transition-colors hover:bg-ink-900 hover:text-white">Manage →</a>
        {s.status === "active" && <a href={storefrontUrl(s.slug)} target="_blank" rel="noreferrer" className="flex-1 border-l border-ink-100 px-5 py-3.5 text-center transition-colors hover:bg-marigold-100">Open store ↗</a>}
      </div>
    </Panel>
  );
}

export default function Stores() {
  const user = useUser();
  const first = user?.full_name.trim().split(/\s+/)[0] ?? "";
  const hour = new Date().getHours();
  const greet = hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";
  const { data } = useLoad(() => call<MyStore[]>("/stores/mine"));
  useEffect(() => { if (new URLSearchParams(window.location.search).has("new")) openCreateStore(); }, []);
  // Sellers land in their store, not on a picker: last-used store, else the first one.
  // "?all" keeps this page reachable from the store switcher.
  const [stay, setStay] = useState(true);
  useEffect(() => {
    if (new URLSearchParams(window.location.search).has("all")) return;
    // Superadmins land on the platform console; their own stores stay one click away.
    if (user?.is_platform_admin) { setStay(false); window.location.replace(dash("/admin")); return; }
    if (!data?.length) return;
    setStay(false);
    const last = localStorage.getItem(LAST_STORE);
    const pick = data.find((s) => s.id === last) ?? data[0];
    window.location.replace(dash(`/store/${pick.id}`));
  }, [data, user]);

  if (!stay) return <Shell path="/"><PageLoading label={user?.is_platform_admin ? "Opening the platform console…" : "Opening your store…"} /></Shell>;
  if (data?.length === 0) return <Shell path="/"><PendingInvites /><FirstStore first={first} greet={greet} /></Shell>;
  const loading = !data;

  return (
    <Shell path="/">
      <section className="dash-in relative mb-8 overflow-hidden rounded-3xl bg-ink-900 p-6 text-white sm:p-8">
        <div className="relative flex flex-wrap items-end justify-between gap-6">
          <div>
            <p className="text-sm font-semibold text-marigold-400">{greet}{first && `, ${first}`}</p>
            {loading ? <div className="mt-3 max-w-lg"><Skel dark className="h-8" /><Skel dark className="mt-3 h-4 w-3/4" /></div> : <><h1 className="mt-2 text-3xl font-extrabold leading-tight sm:text-4xl">{data?.length ? <>Your stores are <span className="text-marigold-400">open for business.</span></> : <>Let&apos;s open your <span className="text-marigold-400">first store.</span></>}</h1>
            <p className="mt-2 max-w-lg text-ink-300">{data?.length ? null : "Pick a name and an address. Products and a logo come right after."}</p></>}
          </div>
          {!!data?.length && (
            <div className="flex items-center gap-3">
              <div className="rounded-2xl border border-white/10 bg-white/5 px-4 py-2.5 text-center"><p className="tnum font-display text-2xl font-extrabold">{data.length}</p><p className="text-xs text-ink-400">store{data.length > 1 ? "s" : ""}</p></div>
              <div className="rounded-2xl border border-white/10 bg-white/5 px-4 py-2.5 text-center"><p className="tnum font-display text-2xl font-extrabold">{data.filter((s) => s.status === "active").length}</p><p className="text-xs text-ink-400">live</p></div>
              <Button variant="accent" onClick={() => { openCreateStore(); }}><Ico d={icons.plus} s={16} />New store</Button>
            </div>
          )}
        </div>
      </section>
      <div className="grid gap-6 sm:grid-cols-2 xl:grid-cols-3">
        {loading && [0, 1, 2].map((i) => (
          <Panel key={i} className="overflow-hidden" aria-hidden>
            <Skel className="h-32 !rounded-none" />
            <div className="px-5 pb-5 pt-11"><Skel className="h-5 w-40" /><Skel className="mt-2.5 h-3 w-48" /><Skel className="mt-4 h-5 w-16 !rounded-full" /></div>
            <div className="flex gap-px border-t border-ink-100"><div className="flex-1 p-3.5"><Skel className="mx-auto h-3.5 w-20" /></div><div className="flex-1 p-3.5"><Skel className="mx-auto h-3.5 w-20" /></div></div>
          </Panel>
        ))}
        {data?.map((s) => <StoreCard key={s.id} s={s} />)}
      </div>
    </Shell>
  );
}
