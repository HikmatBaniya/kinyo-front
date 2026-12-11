"use client";
import { useEffect, useMemo, useState } from "react";
import { useStoreId } from "@/components/StoreShell";
import { Button, Card, ErrorText, PageHeader, Skel, Spinner } from "@/components/ui";
import { DEFAULT_FILTERS, FilterSettings, HeaderDisplay, MyStore, Template, mediaUrl } from "@/lib/api";
import { call, uploadImage, useBusy, useLoad } from "@/lib/client";
import { storefrontLabel } from "@/lib/routes";

const swatches = ["#14183a", "#b8145a", "#1f7a4d", "#c2410c", "#0e5a8a", "#6d28d9", "#a16207", "#0f766e"];
const templates: { key: Template; name: string; blurb: string }[] = [
  { key: "market", name: "Market", blurb: "Clean grid. Fits any catalogue." },
  { key: "boutique", name: "Boutique", blurb: "Airy and editorial. Strong photos." },
  { key: "bazaar", name: "Bazaar", blurb: "Bold and dense. Many products." },
];

type Form = {
  logo: string | null; header: HeaderDisplay; template: Template; primary: string; tagline: string;
  banner: string | null; title: string; subtitle: string; cta: string;
  filters: FilterSettings;
};
const fromStore = (s: MyStore): Form => ({
  logo: s.logo_url, header: s.theme.header ?? "both", template: s.theme.template ?? "market", primary: s.theme.primary ?? "#14183a", tagline: s.theme.tagline ?? "",
  banner: s.theme.banner_url ?? null, title: s.theme.banner_title ?? "", subtitle: s.theme.banner_subtitle ?? "", cta: s.theme.banner_cta ?? "",
  filters: { ...DEFAULT_FILTERS, ...s.theme.filters },
});

export default function Brand() {
  const id = useStoreId();
  const { data, reload } = useLoad(() => call<MyStore[]>("/stores/mine"));
  const store = data?.find((s) => s.id === id);
  const [f, setF] = useState<Form | null>(null);
  const [saved, setSaved] = useState<Form | null>(null);
  const [err, setErr] = useState("");
  const [msg, setMsg] = useState("");
  const [uploading, setUploading] = useState<"logo" | "banner" | null>(null);
  const [busy, run] = useBusy();

  useEffect(() => { if (store) { const v = fromStore(store); setF(v); setSaved(v); } }, [store]);
  const dirty = useMemo(() => !!f && !!saved && JSON.stringify(f) !== JSON.stringify(saved), [f, saved]);
  const canEdit = store?.role === "owner";
  const set = <K extends keyof Form>(k: K, v: Form[K]) => { setF((x) => (x ? { ...x, [k]: v } : x)); setMsg(""); };

  async function upload(kind: "logo" | "banner", file?: File) {
    if (!file) return;
    setUploading(kind); setErr("");
    try { set(kind, await uploadImage(file, id)); } catch (e) { setErr((e as Error).message); }
    setUploading(null);
  }
  async function save() {
    if (!f) return;
    setErr(""); setMsg("");
    await run(async () => {
      try {
        await call("/store/settings", { method: "PATCH", storeId: id, body: {
          logo_url: f.logo,
          theme: { header: f.header, template: f.template, primary: f.primary, tagline: f.tagline.trim(), banner_url: f.banner,
                   banner_title: f.title.trim(), banner_subtitle: f.subtitle.trim(), banner_cta: f.cta.trim(), filters: f.filters },
        } });
        setSaved(f); setMsg("Saved. Your storefront is updated."); reload();
      } catch (e) { setErr((e as Error).message); }
    });
  }

  if (!store || !f) {
    return (
      <>
        <PageHeader title="Brand and theme" />
        <div className="grid gap-6 xl:grid-cols-[1fr_420px]" aria-busy="true">
          <div className="space-y-6">{[0, 1, 2].map((i) => <Card key={i} className="sm:p-6"><Skel className="h-5 w-40" /><Skel className="mt-4 h-32 !rounded-2xl" /></Card>)}</div>
          <Skel className="hidden h-[520px] !rounded-3xl xl:block" />
        </div>
      </>
    );
  }

  return (
    <>
      <PageHeader title="Brand and theme" sub="How your storefront looks to customers.">
        {canEdit && <Button variant="accent" busy={busy} disabled={!dirty} onClick={save}>{busy ? "Saving…" : dirty ? "Save changes" : "Saved"}</Button>}
      </PageHeader>
      <ErrorText>{err}</ErrorText>
      {msg && <p role="status" className="mb-4 rounded-xl bg-leaf-100 px-3 py-2 text-sm text-leaf-600">{msg}</p>}
      {!canEdit && <p className="mb-4 rounded-xl bg-ink-100 px-3.5 py-2.5 text-sm text-ink-600">Only the store owner can change the brand. You can look around.</p>}

      <div className="grid items-start gap-6 xl:grid-cols-[1fr_420px]">
        <fieldset disabled={!canEdit} className="min-w-0 space-y-6">
          {/* ---------- logo ---------- */}
          <Section title="Logo" sub="Shown in your store header and browser tab.">
            <div className="flex flex-wrap items-center gap-5">
              <div className="grid h-24 w-24 shrink-0 place-items-center overflow-hidden rounded-2xl border border-dashed border-ink-300 bg-[repeating-conic-gradient(#f1f2f6_0%_25%,#fff_0%_50%)] bg-[length:16px_16px]">
                {f.logo
                  // eslint-disable-next-line @next/next/no-img-element
                  ? <img src={mediaUrl(f.logo)} alt="Store logo" className="h-full w-full object-contain p-2" />
                  : <span className="grid h-14 w-14 place-items-center rounded-xl font-display text-2xl font-extrabold text-white" style={{ background: f.primary }}>{store.name.slice(0, 1).toUpperCase()}</span>}
              </div>
              <div className="space-y-2">
                <div className="flex flex-wrap gap-2">
                  <UploadButton busy={uploading === "logo"} label={f.logo ? "Replace logo" : "Upload logo"} onFile={(file) => upload("logo", file)} />
                  {f.logo && <button type="button" onClick={() => set("logo", null)} className="rounded-xl px-3 py-2 text-sm font-semibold text-magenta-600 hover:bg-magenta-100">Remove</button>}
                </div>
                <p className="text-xs text-ink-500">Square PNG with a transparent background works best.</p>
              </div>
            </div>
            <fieldset className="mt-5" disabled={!f.logo}>
              <legend className="mb-2 text-sm font-medium text-ink-800">Store header shows</legend>
              <div role="radiogroup" className="grid gap-2 sm:grid-cols-3">
                {([
                  ["both", "Logo and name", "Logo with your store name beside it"],
                  ["logo", "Logo only", "For logos that already include the name"],
                  ["name", "Name only", "Just your store name in text"],
                ] as const).map(([v, label, hint]) => {
                  const on = (f.logo ? f.header : "name") === v;
                  return (
                    <button key={v} type="button" role="radio" aria-checked={on} onClick={() => set("header", v)}
                      className={`rounded-xl border p-3 text-left transition disabled:cursor-not-allowed disabled:opacity-50 ${on ? "border-ink-900 bg-ink-50 ring-1 ring-ink-900" : "border-ink-200 hover:border-ink-400"}`}>
                      <HeaderSketch mode={v} color={f.primary} />
                      <span className="mt-2 block text-sm font-semibold">{label}</span>
                      <span className="block text-xs text-ink-500">{hint}</span>
                    </button>
                  );
                })}
              </div>
              {!f.logo && <p className="mt-2 text-xs text-ink-500">Upload a logo to choose. Without one, your store name is shown.</p>}
            </fieldset>
          </Section>

          {/* ---------- banner ---------- */}
          <Section title="Homepage banner" sub="Optional. A big picture at the top of your store for a sale, new arrivals or your story." badge="Optional">
            {f.banner ? (
              <div className="relative overflow-hidden rounded-2xl">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={mediaUrl(f.banner)} alt="Banner" className="aspect-[3/1] w-full object-cover" />
                <div className="absolute right-3 top-3 flex gap-2">
                  <UploadButton small busy={uploading === "banner"} label="Replace" onFile={(file) => upload("banner", file)} />
                  <button type="button" onClick={() => set("banner", null)} className="rounded-lg bg-white/90 px-3 py-1.5 text-xs font-semibold text-magenta-600 shadow hover:bg-white">Remove</button>
                </div>
              </div>
            ) : (
              <label className={`group flex aspect-[3/1] cursor-pointer flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-ink-200 bg-ink-50/60 text-center transition hover:border-ink-400 hover:bg-ink-50 ${!canEdit ? "pointer-events-none opacity-60" : ""}`}>
                {uploading === "banner" ? <Spinner className="h-6 w-6" /> : (
                  <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" className="text-ink-400 transition group-hover:text-ink-700" aria-hidden><rect x="3" y="5" width="18" height="14" rx="2" /><circle cx="9" cy="10" r="2" /><path d="M21 16l-5-5-8 8" /></svg>
                )}
                <span className="text-sm font-semibold text-ink-700">{uploading === "banner" ? "Uploading…" : "Upload a banner image"}</span>
                <span className="text-xs text-ink-500">Wide image, about 1800 × 600. JPG, PNG or WebP.</span>
                <input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={(e) => upload("banner", e.target.files?.[0])} />
              </label>
            )}
            {f.banner && (
              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                <Text label="Headline" value={f.title} max={80} onChange={(v) => set("title", v)} placeholder="New winter collection" />
                <Text label="Button text" value={f.cta} max={30} onChange={(v) => set("cta", v)} placeholder="Shop now" hint="Leave empty for no button" />
                <div className="sm:col-span-2"><Text label="Subtext" value={f.subtitle} max={160} onChange={(v) => set("subtitle", v)} placeholder="Handmade pashmina, delivered across Nepal" /></div>
              </div>
            )}
          </Section>

          {/* ---------- template ---------- */}
          <Section title="Layout" sub="Changes how your whole storefront is arranged. Products stay the same.">
            <div role="radiogroup" aria-label="Storefront layout" className="grid gap-3 sm:grid-cols-3">
              {templates.map((t) => {
                const on = f.template === t.key;
                return (
                  <button key={t.key} type="button" role="radio" aria-checked={on} onClick={() => set("template", t.key)}
                    className={`relative overflow-hidden rounded-2xl border-2 bg-white text-left transition ${on ? "border-ink-900 shadow-[0_14px_30px_-18px_rgba(20,24,58,0.5)]" : "border-ink-200 hover:-translate-y-0.5 hover:border-ink-400"}`}>
                    {on && <span className="absolute right-2 top-2 z-10 grid h-5 w-5 place-items-center rounded-full bg-ink-900 text-[10px] text-white">✓</span>}
                    <div className="bg-ink-50"><Mini t={t.key} color={f.primary} /></div>
                    <div className="border-t border-ink-100 p-3"><p className="text-sm font-semibold">{t.name}</p><p className="text-xs text-ink-500">{t.blurb}</p></div>
                  </button>
                );
              })}
            </div>
          </Section>

          {/* ---------- shop filters ---------- */}
          <Section title="Shop filters" sub="Let customers narrow down and sort your products. Best when you have more than a handful." badge={f.filters.enabled ? "On" : "Off"}>
            <label className="flex cursor-pointer items-center justify-between gap-4 rounded-xl bg-ink-50 px-4 py-3">
              <span>
                <span className="block text-sm font-semibold">Show filters on my store</span>
                <span className="block text-xs text-ink-500">Off keeps a clean product grid, ideal for small or limited collections.</span>
              </span>
              <Toggle on={f.filters.enabled} onChange={(v) => set("filters", { ...f.filters, enabled: v })} label="Show filters on my store" />
            </label>
            {f.filters.enabled && (
              <div className="mt-3 grid gap-2 sm:grid-cols-2">
                {([
                  ["category", "Category", "From your collections"],
                  ["price", "Price range", "Minimum and maximum price"],
                  ["stock", "In stock only", "Hide sold-out products"],
                  ["sale", "On sale", "Products with a compare-at price"],
                  ["sort", "Sort", "Featured, newest, price"],
                ] as const).map(([k, label, hint]) => (
                  <label key={k} className={`flex cursor-pointer items-start gap-3 rounded-xl border p-3 transition ${f.filters[k] ? "border-ink-900 bg-white" : "border-ink-200 hover:border-ink-300"}`}>
                    <input type="checkbox" checked={f.filters[k]} onChange={(e) => set("filters", { ...f.filters, [k]: e.target.checked })} className="mt-0.5 h-4 w-4 accent-ink-900" />
                    <span><span className="block text-sm font-semibold">{label}</span><span className="block text-xs text-ink-500">{hint}</span></span>
                  </label>
                ))}
                <p className="text-xs text-ink-500 sm:col-span-2">A filter only shows when it&apos;s useful: no categories means no category filter, no sale items means no sale filter.</p>
              </div>
            )}
          </Section>

          {/* ---------- colour + announcement ---------- */}
          <Section title="Colour and announcement">
            <fieldset>
              <legend className="mb-2 text-sm font-medium text-ink-800">Brand colour</legend>
              <div className="flex flex-wrap items-center gap-2.5">
                {swatches.map((c) => (
                  <button type="button" key={c} aria-label={`Use ${c}`} aria-pressed={f.primary === c} onClick={() => set("primary", c)}
                    className={`h-9 w-9 rounded-full ring-offset-2 transition hover:scale-110 ${f.primary === c ? "ring-2 ring-ink-900" : ""}`} style={{ background: c }} />
                ))}
                <label className="flex items-center gap-2 rounded-full border border-ink-200 bg-white py-1 pl-1 pr-3 text-xs font-semibold text-ink-600">
                  <input type="color" aria-label="Custom colour" value={f.primary} onChange={(e) => set("primary", e.target.value)} className="h-7 w-7 cursor-pointer rounded-full border-0 bg-transparent p-0" />
                  <span className="font-mono uppercase">{f.primary}</span>
                </label>
              </div>
            </fieldset>
            <div className="mt-5"><Text label="Announcement bar" value={f.tagline} max={120} onChange={(v) => set("tagline", v)} placeholder="Free delivery inside Kathmandu valley" hint="A thin strip across the top of every page. Leave empty to hide it." /></div>
          </Section>
        </fieldset>

        {/* ---------- live preview ---------- */}
        <div className="xl:sticky xl:top-24">
          <p className="mb-2 text-xs font-bold uppercase tracking-[0.14em] text-ink-400">Live preview</p>
          <Preview name={store.name} slug={store.slug} f={f} />
        </div>
      </div>

      {canEdit && dirty && (
        <div className="dash-in fixed inset-x-0 bottom-4 z-30 mx-auto flex w-[min(92vw,520px)] items-center justify-between gap-3 rounded-2xl bg-ink-900 px-4 py-3 text-white shadow-2xl lg:left-[256px]">
          <span className="text-sm font-semibold">You have unsaved changes</span>
          <div className="flex gap-2">
            <button type="button" onClick={() => saved && setF(saved)} className="rounded-xl px-3 py-2 text-sm font-semibold text-ink-300 hover:text-white">Discard</button>
            <Button variant="accent" busy={busy} onClick={save}>Save</Button>
          </div>
        </div>
      )}
    </>
  );
}

/* ------------------------------------------------------------------ pieces */
function HeaderSketch({ mode, color }: { mode: HeaderDisplay; color: string }) {
  return (
    <span className="flex h-8 items-center gap-1.5 rounded-lg bg-white px-2 ring-1 ring-ink-100" aria-hidden>
      {mode !== "name" && <span className={`rounded ${mode === "logo" ? "h-5 w-12" : "h-5 w-5"}`} style={{ background: color }} />}
      {mode !== "logo" && <span className="h-2 w-14 rounded-full" style={{ background: color, opacity: 0.55 }} />}
    </span>
  );
}

function Toggle({ on, onChange, label }: { on: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button type="button" role="switch" aria-checked={on} aria-label={label} onClick={(e) => { e.preventDefault(); onChange(!on); }}
      className={`relative h-6 w-11 shrink-0 rounded-full transition ${on ? "bg-leaf-600" : "bg-ink-300"}`}>
      <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all ${on ? "left-[22px]" : "left-0.5"}`} />
    </button>
  );
}

function Section({ title, sub, badge, children }: { title: string; sub?: string; badge?: string; children: React.ReactNode }) {
  return (
    <Card className="dash-in sm:p-6">
      <div className="mb-4">
        <h2 className="flex items-center gap-2 font-display text-lg font-bold">{title}{badge && <span className="rounded-full bg-ink-100 px-2 py-0.5 text-[11px] font-semibold text-ink-500">{badge}</span>}</h2>
        {sub && <p className="mt-0.5 text-sm text-ink-500">{sub}</p>}
      </div>
      {children}
    </Card>
  );
}

function Text({ label, value, onChange, max, placeholder, hint }: { label: string; value: string; onChange: (v: string) => void; max: number; placeholder?: string; hint?: string }) {
  return (
    <label className="block text-sm">
      <span className="mb-1.5 flex justify-between font-medium text-ink-800">{label}<span className="tnum text-xs font-normal text-ink-400">{value.length}/{max}</span></span>
      <input value={value} maxLength={max} placeholder={placeholder} onChange={(e) => onChange(e.target.value)}
        className="h-11 w-full rounded-xl border border-ink-200 bg-white px-3.5 transition placeholder:text-ink-400 hover:border-ink-300 focus:border-ink-900 focus:outline-none focus:ring-4 focus:ring-marigold-500/25 disabled:bg-ink-50" />
      {hint && <span className="mt-1 block text-xs text-ink-500">{hint}</span>}
    </label>
  );
}

function UploadButton({ label, busy, onFile, small }: { label: string; busy: boolean; onFile: (f?: File) => void; small?: boolean }) {
  return (
    <label className={`inline-flex cursor-pointer items-center gap-2 font-semibold shadow-sm transition focus-within:outline focus-within:outline-2 focus-within:outline-marigold-500 ${small ? "rounded-lg bg-white/90 px-3 py-1.5 text-xs hover:bg-white" : "rounded-xl border border-ink-200 bg-white px-4 py-2 text-sm hover:bg-ink-50"}`}>
      {busy && <Spinner className="h-3.5 w-3.5" />}{busy ? "Uploading…" : label}
      <input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={(e) => onFile(e.target.files?.[0])} />
    </label>
  );
}

function Mini({ t, color }: { t: Template; color: string }) {
  const tile = <div className="aspect-[4/5] rounded-sm bg-ink-200" />;
  if (t === "boutique")
    return (<div className="space-y-1.5 p-2.5"><div className="text-center text-[10px] font-semibold" style={{ color, fontFamily: "serif" }}>Store name</div>
      <div className="grid grid-cols-[1.4fr_1fr] gap-1.5"><div className="aspect-[4/5] rounded-sm bg-ink-200" /><div className="flex flex-col justify-center gap-1"><div className="h-1.5 w-full rounded bg-ink-300" /><div className="h-1.5 w-2/3 rounded bg-ink-200" /></div></div></div>);
  if (t === "bazaar")
    return (<div><div className="h-5 w-full" style={{ background: color }} /><div className="grid grid-cols-4 gap-1 p-2">{[0, 1, 2, 3, 4, 5, 6, 7].map((i) => <div key={i} className="aspect-square rounded-sm border-2 border-ink-900 bg-ink-100" />)}</div></div>);
  return (<div className="space-y-1.5 p-2.5"><div className="flex items-center justify-between"><div className="text-[10px] font-bold" style={{ color }}>Store name</div><div className="h-2 w-8 rounded-full bg-ink-100" /></div>
    <div className="grid grid-cols-3 gap-1.5">{tile}{tile}{tile}</div></div>);
}

/** A small, faithful sketch of the storefront: announcement, header, banner, products in the chosen layout. */
function Preview({ name, slug, f }: { name: string; slug: string; f: Form }) {
  const serif = f.template === "boutique";
  const cols = f.template === "bazaar" ? "grid-cols-4" : f.template === "boutique" ? "grid-cols-2" : "grid-cols-3";
  const n = f.template === "bazaar" ? 8 : f.template === "boutique" ? 4 : 6;
  const tints = ["#fde3ee", "#fff1cc", "#dcf3e7", "#e0ecff", "#f3e8ff", "#ffe4d6"];
  return (
    <div className="overflow-hidden rounded-3xl border border-ink-200 bg-white shadow-[0_24px_60px_-30px_rgba(20,24,58,0.45)]">
      <div className="flex items-center gap-1.5 border-b border-ink-100 bg-ink-50 px-3 py-2">
        <i className="h-2 w-2 rounded-full bg-[#ff6159]" /><i className="h-2 w-2 rounded-full bg-[#ffbd2e]" /><i className="h-2 w-2 rounded-full bg-[#28c941]" />
        <span className="ml-2 flex-1 truncate rounded bg-white px-2 py-0.5 font-mono text-[10px] text-ink-500 ring-1 ring-ink-100">{storefrontLabel(slug)}</span>
      </div>
      {f.tagline && <p className="truncate px-3 py-1.5 text-center text-[10px] font-semibold text-white" style={{ background: f.primary }}>{f.tagline}</p>}
      <div className={`flex items-center gap-2 px-4 py-3 ${serif ? "justify-center" : ""}`}>
        {f.logo && f.header !== "name" && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={mediaUrl(f.logo)} alt="" className={`rounded object-contain ${f.header === "logo" ? "h-9 max-w-[120px]" : "h-7 w-7"}`} />
        )}
        {(!f.logo || f.header !== "logo") && <span className="truncate text-sm font-bold" style={{ color: f.primary, fontFamily: serif ? "serif" : undefined }}>{name}</span>}
        {!serif && <span className="ml-auto h-2 w-10 rounded-full bg-ink-100" />}
      </div>
      {f.banner && (
        <div className="relative mx-3 overflow-hidden rounded-xl">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={mediaUrl(f.banner)} alt="" className="aspect-[3/1] w-full object-cover" />
          {(f.title || f.subtitle || f.cta) && (
            <div className="absolute inset-0 flex flex-col justify-end bg-gradient-to-t from-black/60 via-black/20 to-transparent p-3 text-white">
              {f.title && <p className="truncate text-sm font-extrabold leading-tight">{f.title}</p>}
              {f.subtitle && <p className="truncate text-[10px] opacity-90">{f.subtitle}</p>}
              {f.cta && <span className="mt-1.5 w-fit rounded-md bg-white px-2 py-0.5 text-[10px] font-bold" style={{ color: f.primary }}>{f.cta}</span>}
            </div>
          )}
        </div>
      )}
      <div className="p-3">
        <p className="mb-2 text-xs font-bold" style={{ color: f.primary, fontFamily: serif ? "serif" : undefined }}>All products</p>
        {f.filters.enabled && (
          <div className="mb-2 flex flex-wrap gap-1">
            {f.filters.category && <span className="rounded-full border border-ink-200 px-2 py-0.5 text-[9px] font-semibold">Category ▾</span>}
            {f.filters.price && <span className="rounded-full border border-ink-200 px-2 py-0.5 text-[9px] font-semibold">Price ▾</span>}
            {f.filters.stock && <span className="rounded-full border border-ink-200 px-2 py-0.5 text-[9px] font-semibold">In stock</span>}
            {f.filters.sale && <span className="rounded-full border border-ink-200 px-2 py-0.5 text-[9px] font-semibold">On sale</span>}
            {f.filters.sort && <span className="ml-auto rounded-full border border-ink-200 px-2 py-0.5 text-[9px] font-semibold">Sort ▾</span>}
          </div>
        )}
        <div className={`grid gap-2 ${cols}`}>
          {Array.from({ length: n }, (_, i) => (
            <div key={i}>
              <div className={`aspect-[4/5] rounded-md ${f.template === "bazaar" ? "border-2 border-ink-900" : ""}`} style={{ background: tints[i % tints.length] }} />
              <div className="mt-1 h-1.5 w-3/4 rounded bg-ink-100" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
