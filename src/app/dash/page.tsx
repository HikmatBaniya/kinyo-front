"use client";
import { useState } from "react";
import Shell from "@/components/Shell";
import { Badge, Button, ErrorText, Input, PageHeader, Panel } from "@/components/ui";
import { MyStore, mediaUrl } from "@/lib/api";
import { dash, storefrontLabel, storefrontUrl } from "@/lib/routes";
import { call, useBusy, useLoad } from "@/lib/client";

function StoreCard({ s }: { s: MyStore }) {
  const brand = s.theme.primary ?? "#14183a";
  return (
    <Panel className="group overflow-hidden transition-shadow hover:shadow-lg">
      <a href={dash(`/store/${s.id}`)} className="block">
        <div className="relative h-28 overflow-hidden" style={{ background: brand }}>
          <div className="absolute inset-0 opacity-20" style={{ backgroundImage: "radial-gradient(circle at 20% 20%, #fff 0, transparent 40%), radial-gradient(circle at 90% 90%, #F2A900 0, transparent 35%)" }} />
          <div className="absolute bottom-0 left-5 translate-y-1/2">
            {s.logo_url
              // eslint-disable-next-line @next/next/no-img-element
              ? <img src={mediaUrl(s.logo_url)} alt="" className="h-14 w-14 rounded-xl border-2 border-white bg-white object-contain shadow" />
              : <span className="grid h-14 w-14 place-items-center rounded-xl border-2 border-white bg-ink-900 font-display text-xl font-bold text-white shadow">{s.name.slice(0, 1).toUpperCase()}</span>}
          </div>
          <div className="absolute right-4 top-4"><Badge v={s.status} /></div>
        </div>
        <div className="px-5 pb-5 pt-10">
          <h2 className="font-display text-xl font-bold">{s.name}</h2>
          <p className="mt-0.5 text-sm text-ink-500">{storefrontLabel(s.slug)} · you are the {s.role}</p>
        </div>
      </a>
      <div className="flex border-t border-ink-100 text-sm font-semibold">
        <a href={dash(`/store/${s.id}`)} className="flex-1 px-5 py-3 text-center hover:bg-ink-50">Manage</a>
        {s.status === "active" && <a href={storefrontUrl(s.slug)} target="_blank" rel="noreferrer" className="flex-1 border-l border-ink-100 px-5 py-3 text-center hover:bg-ink-50">Open store</a>}
      </div>
    </Panel>
  );
}

export default function Stores() {
  const { data, reload } = useLoad(() => call<MyStore[]>("/stores/mine"));
  const [f, setF] = useState({ name: "", slug: "" });
  const [err, setErr] = useState("");
  const [adding, setAdding] = useState(false);

  const [busy, run] = useBusy();
  async function create(e: React.FormEvent) {
    e.preventDefault(); setErr("");
    await run(async () => {
      try { await call("/stores", { body: f }); setF({ name: "", slug: "" }); setAdding(false); reload(); }
      catch (e) { setErr((e as Error).message); }
    });
  }
  const form = (
    <Panel className="mb-6 p-6">
      <form onSubmit={create} className="grid items-start gap-4 md:grid-cols-[1fr_1fr_auto]">
        <Input label="Store name" required value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} placeholder="Himal Handicrafts" autoFocus />
        <Input label="Store address" required pattern="[a-z0-9][a-z0-9\-]{1,38}[a-z0-9]" title="3 to 40 characters: a-z, 0-9 and hyphens"
          value={f.slug} onChange={(e) => setF({ ...f, slug: e.target.value.toLowerCase() })} placeholder="himal-handicrafts" hint={`Customers will visit ${storefrontLabel(f.slug || "your-address")}`} />
        <div className="md:pt-[26px]"><Button busy={busy} className="w-full">{busy ? "Creating…" : "Create store"}</Button></div>
        {err && <div className="md:col-span-3"><ErrorText>{err}</ErrorText></div>}
      </form>
    </Panel>
  );

  return (
    <Shell path="/">
      <PageHeader title="Your stores" sub="Open a store to manage its orders, products and look.">
        {!!data?.length && <Button variant={adding ? "ghost" : "accent"} onClick={() => setAdding(!adding)}>{adding ? "Cancel" : "New store"}</Button>}
      </PageHeader>
      {(adding || data?.length === 0) && form}
      {data?.length === 0 && (
        <Panel className="px-6 py-16 text-center">
          <p className="font-display text-2xl font-bold">Open your first store</p>
          <p className="mx-auto mt-2 max-w-sm text-ink-500">Pick a name and an address above. You can add products and a logo straight after.</p>
        </Panel>
      )}
      <div className="grid gap-6 sm:grid-cols-2 xl:grid-cols-3">{data?.map((s) => <StoreCard key={s.id} s={s} />)}</div>
    </Shell>
  );
}
