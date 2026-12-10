"use client";
import { useEffect, useState } from "react";
import Shell from "@/components/Shell";
import { Badge, Button, Empty, ErrorText, Ico, Input, PageLoading, Panel, Skel, icons } from "@/components/ui";
import { MyStore, mediaUrl } from "@/lib/api";
import { dash, storefrontLabel, storefrontUrl } from "@/lib/routes";
import { LAST_STORE, call, useBusy, useLoad, useUser } from "@/lib/client";
import { openCreateStore, slugify } from "@/components/CreateStoreDialog";

function StoreCard({ s }: { s: MyStore }) {
  const brand = s.theme.primary ?? "#14183a";
  return (
    <Panel className="dash-in group overflow-hidden transition-all duration-300 hover:-translate-y-1 hover:shadow-[0_24px_40px_-24px_rgba(20,24,58,0.45)]">
      <a href={dash(`/store/${s.id}`)} className="block">
        <div className="relative">
        <div className="relative h-32 overflow-hidden" style={{ background: brand }}>
          <div className="bg-grid-dark absolute inset-0 opacity-70" />
          <div className="absolute inset-0 opacity-30 transition-opacity duration-500 group-hover:opacity-50" style={{ backgroundImage: "radial-gradient(circle at 15% 10%, #fff 0, transparent 38%), radial-gradient(circle at 95% 100%, #F2A900 0, transparent 40%)" }} />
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
  const [f, setF] = useState({ name: "", slug: "" });
  const [err, setErr] = useState("");
  useEffect(() => { if (new URLSearchParams(window.location.search).has("new")) openCreateStore(); }, []);
  // Sellers land in their store, not on a picker: last-used store, else the first one.
  // "?all" keeps this page reachable from the store switcher.
  const [stay, setStay] = useState(true);
  useEffect(() => {
    if (!data?.length) return;
    if (new URLSearchParams(window.location.search).has("all")) return;
    setStay(false);
    const last = localStorage.getItem(LAST_STORE);
    const pick = data.find((s) => s.id === last) ?? data[0];
    window.location.replace(dash(`/store/${pick.id}`));
  }, [data]);

  const [busy, run] = useBusy();
  async function create(e: React.FormEvent) {
    e.preventDefault(); setErr("");
    await run(async () => {
      try {
        const s = await call<MyStore>("/stores", { body: f });
        localStorage.setItem(LAST_STORE, s.id);
        window.location.href = dash(`/store/${s.id}?welcome=1`);
      }
      catch (e) { setErr((e as Error).message); }
    });
  }
  const form = (
    <Panel className="dash-in mb-6 p-6">
      <div className="mb-5 flex items-center gap-3"><span className="grid h-10 w-10 place-items-center rounded-xl bg-marigold-100 text-marigold-600"><Ico d={icons.store} /></span><div><h2 className="font-display text-lg font-bold">Open a new store</h2><p className="text-sm text-ink-500">A name and an address is all it takes.</p></div></div>
      <form onSubmit={create} className="grid items-start gap-4 md:grid-cols-[1fr_1fr_auto]">
        <Input label="Store name" required value={f.name} onChange={(e) => setF({ name: e.target.value, slug: f.slug && f.slug !== slugify(f.name) ? f.slug : slugify(e.target.value) })} placeholder="Himal Handicrafts" autoFocus />
        <Input label="Store address" required pattern="[a-z0-9][a-z0-9\-]{1,38}[a-z0-9]" title="3 to 40 characters: a-z, 0-9 and hyphens"
          value={f.slug} onChange={(e) => setF({ ...f, slug: e.target.value.toLowerCase() })} placeholder="himal-handicrafts" hint={`Customers will visit ${storefrontLabel(f.slug || "your-address")}`} />
        <div className="md:pt-[26px]"><Button busy={busy} className="w-full">{busy ? "Creating…" : "Create store"}</Button></div>
        {err && <div className="md:col-span-3"><ErrorText>{err}</ErrorText></div>}
      </form>
    </Panel>
  );

  if (!stay) return <Shell path="/"><PageLoading label="Opening your store…" /></Shell>;
  const loading = !data;

  return (
    <Shell path="/">
      <section className="dash-in relative mb-8 overflow-hidden rounded-3xl bg-ink-900 p-6 text-white sm:p-8">
        <div className="bg-grid-dark absolute inset-0" aria-hidden />
        <div className="absolute -right-20 -top-24 h-72 w-72 rounded-full bg-marigold-500/25 blur-3xl" aria-hidden />
        <div className="absolute -bottom-24 left-1/3 h-56 w-56 rounded-full bg-magenta-600/20 blur-3xl" aria-hidden />
        <div className="relative flex flex-wrap items-end justify-between gap-6">
          <div>
            <p className="text-sm font-semibold text-marigold-400">{greet}{first && `, ${first}`}</p>
            {loading ? <div className="mt-3 max-w-lg"><Skel dark className="h-8" /><Skel dark className="mt-3 h-4 w-3/4" /></div> : <><h1 className="mt-2 text-3xl font-extrabold leading-tight sm:text-4xl">{data?.length ? <>Your stores are <span className="text-marigold-400">open for business.</span></> : <>Let&apos;s open your <span className="text-marigold-400">first store.</span></>}</h1>
            <p className="mt-2 max-w-lg text-ink-300">{data?.length ? "Pick a store to handle today's orders, restock and tweak its look." : "Pick a name and an address. Products and a logo come right after."}</p></>}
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
      {data?.length === 0 && form}
      {data?.length === 0 && (
        <Panel><Empty icon="store" title="No stores yet" text="Fill in the form above. Your store gets its own address the moment you create it." /></Panel>
      )}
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
