"use client";
import { useEffect, useState } from "react";
import { useStoreId } from "@/components/StoreShell";
import { Button, Card, ErrorText, Input, PageHeader, Skel } from "@/components/ui";
import { MyStore, Template, mediaUrl } from "@/lib/api";
import { call, uploadImage, useBusy, useLoad } from "@/lib/client";

const swatches = ["#14183a", "#b8145a", "#1f7a4d", "#c2410c", "#0e5a8a", "#6d28d9"];
const templates: { key: Template; name: string; blurb: string }[] = [
  { key: "market", name: "Market", blurb: "Clean grid. Fits any catalogue." },
  { key: "boutique", name: "Boutique", blurb: "Airy and editorial. Best with strong photos." },
  { key: "bazaar", name: "Bazaar", blurb: "Bold and dense. Best for many products." },
];

function Mini({ t, color }: { t: Template; color: string }) {
  const tile = <div className="aspect-[4/5] rounded-sm bg-ink-200" />;
  if (t === "boutique")
    return (<div className="space-y-1.5 p-2"><div className="text-center text-[10px] font-semibold" style={{ color, fontFamily: "serif" }}>Store name</div>
      <div className="grid grid-cols-[1.4fr_1fr] gap-1.5"><div className="aspect-[4/5] rounded-sm bg-ink-200" /><div className="flex flex-col justify-center gap-1"><div className="h-1.5 w-full rounded bg-ink-300" /><div className="h-1.5 w-2/3 rounded bg-ink-200" /></div></div>
      <div className="grid grid-cols-2 gap-1.5">{tile}{tile}</div></div>);
  if (t === "bazaar")
    return (<div><div className="h-5 w-full" style={{ background: color }} /><div className="grid grid-cols-4 gap-1 p-2">{[0, 1, 2, 3, 4, 5, 6, 7].map((i) => <div key={i} className="aspect-square rounded-sm border-2 border-ink-900 bg-ink-100" />)}</div></div>);
  return (<div className="space-y-1.5 p-2"><div className="flex items-center justify-between"><div className="text-[10px] font-bold" style={{ color }}>Store name</div><div className="h-2 w-8 rounded-full bg-ink-100" /></div>
    <div className="grid grid-cols-3 gap-1.5">{tile}{tile}{tile}</div></div>);
}

export default function Settings() {
  const id = useStoreId();
  const { data, reload } = useLoad(() => call<MyStore[]>("/stores/mine"));
  const store = data?.find((s) => s.id === id);
  const [f, setF] = useState({ name: "", logo: "" as string | null, template: "market" as Template, primary: "#14183a", tagline: "", fee: "0", free: "" });
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");
  const [up, setUp] = useState(false);

  useEffect(() => {
    if (store) setF({ name: store.name, logo: store.logo_url, template: store.theme.template ?? "market", primary: store.theme.primary ?? "#14183a", tagline: store.theme.tagline ?? "", fee: String(Number(store.shipping_fee)), free: store.free_shipping_over ? String(Number(store.free_shipping_over)) : "" });
  }, [store]);

  async function logo(file?: File) {
    if (!file) return;
    setUp(true); setErr("");
    try { setF({ ...f, logo: await uploadImage(file, id) }); } catch (e) { setErr((e as Error).message); }
    setUp(false);
  }
  const [busy, run] = useBusy();
  async function save(e: React.FormEvent) {
    e.preventDefault(); setMsg(""); setErr("");
    await run(async () => {
      try {
        await call("/store/settings", { method: "PATCH", storeId: id, body: {
          name: f.name, logo_url: f.logo, shipping_fee: f.fee || "0", free_shipping_over: f.free || null,
          theme: { template: f.template, primary: f.primary, tagline: f.tagline },
        } });
        setMsg("Saved. Your storefront is updated."); reload();
      } catch (e) { setErr((e as Error).message); }
    });
  }

  return (
    <form onSubmit={save}>
      <PageHeader eyebrow="Storefront" title="Brand and theme" sub="How your storefront looks and what delivery costs.">
        <Button variant="accent" busy={busy}>{busy ? "Saving…" : "Save changes"}</Button>
      </PageHeader>
      <ErrorText>{err}</ErrorText>
      {msg && <p role="status" className="mb-4 rounded-xl bg-leaf-100 px-3 py-2 text-sm text-leaf-600">{msg}</p>}

      {!store ? (
        <div className="space-y-6" aria-busy="true">
          <Card className="sm:p-6"><Skel className="h-5 w-36" /><div className="mt-5 flex flex-wrap items-center gap-6"><Skel className="h-28 w-28 !rounded-2xl" /><div className="space-y-2"><Skel className="h-10 w-32 !rounded-xl" /><Skel className="h-2.5 w-48" /></div><div className="min-w-64 flex-1"><Skel className="h-3 w-24" /><Skel className="mt-2 h-11 !rounded-xl" /></div></div></Card>
          <Card className="sm:p-6"><Skel className="h-5 w-28" /><Skel className="mt-2 h-3 w-72" /><div className="mt-5 grid gap-4 md:grid-cols-3">{[0, 1, 2].map((i) => <Skel key={i} className="h-44 !rounded-2xl" />)}</div></Card>
          <Card className="sm:p-6"><Skel className="h-5 w-36" /><div className="mt-5 grid max-w-xl gap-4 sm:grid-cols-2"><Skel className="h-11 !rounded-xl" /><Skel className="h-11 !rounded-xl" /></div></Card>
        </div>
      ) : (
      <div className="space-y-6">
        <Card className="dash-in sm:p-6">
          <h2 className="mb-4 font-display text-lg font-bold">Store identity</h2>
          <div className="flex flex-wrap items-center gap-6">
            <div className="grid h-28 w-28 place-items-center overflow-hidden rounded-2xl border border-dashed border-ink-300 bg-white">
              {f.logo
                // eslint-disable-next-line @next/next/no-img-element
                ? <img src={mediaUrl(f.logo)} alt="Store logo" className="h-full w-full object-contain p-2" />
                : <span className="px-2 text-center text-xs text-ink-500">No logo yet</span>}
            </div>
            <div className="space-y-2">
              <label className="inline-flex cursor-pointer items-center rounded-lg border border-ink-200 bg-white px-4 py-2.5 text-sm font-semibold hover:bg-ink-100 focus-within:outline focus-within:outline-2 focus-within:outline-marigold-500">
                {up ? "Uploading…" : f.logo ? "Replace logo" : "Upload logo"}
                <input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={(e) => logo(e.target.files?.[0])} />
              </label>
              {f.logo && <button type="button" className="block text-sm text-magenta-600 underline" onClick={() => setF({ ...f, logo: null })}>Remove logo</button>}
              <p className="max-w-xs text-xs text-ink-500">A square or wide PNG with a transparent background works best.</p>
            </div>
            <div className="min-w-64 flex-1"><Input label="Store name" required value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></div>
          </div>
        </Card>

        <Card className="dash-in sm:p-6">
          <h2 className="mb-1 font-display text-lg font-bold">Template</h2>
          <p className="mb-4 text-sm text-ink-500">Changes the layout of your whole storefront. Your products stay the same.</p>
          <div role="radiogroup" aria-label="Storefront template" className="grid gap-4 md:grid-cols-3">
            {templates.map((t) => (
              <button key={t.key} type="button" role="radio" aria-checked={f.template === t.key} onClick={() => setF({ ...f, template: t.key })}
                className={`overflow-hidden rounded-2xl border-2 bg-white text-left transition-all ${f.template === t.key ? "border-ink-900 shadow-[0_14px_30px_-18px_rgba(20,24,58,0.5)]" : "border-ink-200 hover:-translate-y-0.5 hover:border-ink-400"}`}>
                <div className="bg-ink-50"><Mini t={t.key} color={f.primary} /></div>
                <div className="border-t border-ink-100 p-3"><p className="font-semibold">{t.name}{f.template === t.key && <span className="ml-2 text-xs font-medium text-leaf-600">Selected</span>}</p><p className="text-xs text-ink-500">{t.blurb}</p></div>
              </button>
            ))}
          </div>
          <div className="mt-6 grid gap-6 md:grid-cols-2">
            <fieldset><legend className="mb-2 text-sm font-medium text-ink-800">Brand colour</legend>
              <div className="flex flex-wrap items-center gap-2">
                {swatches.map((c) => <button type="button" key={c} aria-label={`Use ${c}`} onClick={() => setF({ ...f, primary: c })} className={`h-9 w-9 rounded-full ring-offset-2 ${f.primary === c ? "ring-2 ring-ink-900" : ""}`} style={{ background: c }} />)}
                <input type="color" aria-label="Custom colour" value={f.primary} onChange={(e) => setF({ ...f, primary: e.target.value })} className="h-9 w-9 cursor-pointer rounded-full border border-ink-200 bg-white p-0.5" />
              </div></fieldset>
            <Input label="Announcement bar" value={f.tagline} maxLength={120} onChange={(e) => setF({ ...f, tagline: e.target.value })} placeholder="Free delivery inside Kathmandu valley" />
          </div>
        </Card>

        <Card className="dash-in sm:p-6">
          <h2 className="mb-1 font-display text-lg font-bold">Delivery charge</h2>
          <p className="mb-4 text-sm text-ink-500">Added to every order at checkout.</p>
          <div className="grid max-w-xl gap-4 sm:grid-cols-2">
            <Input label="Delivery charge (Rs.)" type="number" min="0" step="0.01" value={f.fee} onChange={(e) => setF({ ...f, fee: e.target.value })} />
            <Input label="Free delivery over (Rs.)" type="number" min="0" step="0.01" value={f.free} onChange={(e) => setF({ ...f, free: e.target.value })} hint="Leave empty to always charge delivery" />
          </div>
        </Card>
      </div>
      )}
    </form>
  );
}
