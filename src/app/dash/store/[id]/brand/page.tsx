"use client";
import { createContext, useContext, useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { useStoreId } from "@/components/StoreShell";
import { Button, Card, ErrorText, PageHeader, Skel, Spinner } from "@/components/ui";
import { BannerLayout, BannerHeight, DEFAULT_FILTERS, FilterSettings, HeaderDisplay, MyStore, ProductPage, Template, mediaUrl } from "@/lib/api";
import { call, uploadImage, useBusy, useLoad } from "@/lib/client";
import { dash, storefrontLabel, storefrontUrl } from "@/lib/routes";
import Customize, { Swatches, changeCount, useLogoColours } from "@/components/brand/Customize";
import { Design, DesignOverrides, GROUPS, Group, IMAGE, TEMPLATES, TEMPLATE_IDS, designVars, headingWeight, resolveDesign } from "@/lib/design";
import { allFontClasses } from "@/lib/fonts";
import { PremiumTag } from "@/components/PlanSummary";
import { locked, useStorePlan } from "@/lib/plans";
import type { PageStyles } from "@/lib/pages";

const swatches = ["#14183a", "#b8145a", "#1f7a4d", "#c2410c", "#0e5a8a", "#6d28d9", "#a16207", "#0f766e"];
const groups = Object.keys(GROUPS) as Group[];

type Form = {
  logo: string | null; header: HeaderDisplay; template: Template; primary: string; tagline: string;
  banner: string | null; title: string; subtitle: string; cta: string;
  bLayout: BannerLayout; bHeight: BannerHeight; bAlign: "left" | "center"; bShade: "dark" | "light" | "none";
  filters: FilterSettings;
  design: DesignOverrides; // the owner's changes on top of the template
};
const fromStore = (s: MyStore): Form => ({
  logo: s.logo_url, header: s.theme.header ?? "both", template: s.theme.template ?? "market", primary: s.theme.primary ?? "#14183a", tagline: s.theme.tagline ?? "",
  banner: s.theme.banner_url ?? null, title: s.theme.banner_title ?? "", subtitle: s.theme.banner_subtitle ?? "", cta: s.theme.banner_cta ?? "",
  bLayout: s.theme.banner_layout ?? "card", bHeight: s.theme.banner_height ?? "medium", bAlign: s.theme.banner_align ?? "left", bShade: s.theme.banner_shade ?? "dark",
  filters: { ...DEFAULT_FILTERS, ...s.theme.filters },
  design: s.theme.design ?? {},
});

export default function Brand() {
  const id = useStoreId();
  const plan = useStorePlan(id);
  const noDesign = locked(plan, "custom_design");
  const noEditor = locked(plan, "site_editor");
  const { data, reload } = useLoad(() => call<MyStore[]>("/stores/mine"));
  const store = data?.find((s) => s.id === id);
  const [f, setF] = useState<Form | null>(null);
  const [saved, setSaved] = useState<Form | null>(null);
  const [err, setErr] = useState("");
  const [msg, setMsg] = useState("");
  const [uploading, setUploading] = useState<"logo" | "banner" | null>(null);
  const [busy, run] = useBusy();
  const [browsing, setBrowsing] = useState(false);
  const [customizing, setCustomizing] = useState(false);
  useEffect(() => {
    if (!customizing) return;
    const k = (e: KeyboardEvent) => { if (e.key === "Escape") setCustomizing(false); };
    window.addEventListener("keydown", k); return () => window.removeEventListener("keydown", k);
  }, [customizing]);
  const [prev, setPrev] = useState<{ template: Template; design: DesignOverrides } | null>(null);
  // A new template starts clean: customisations were made for the old one. Undo brings both back.
  const switchTemplate = (id: Template) => {
    if (!f || id === f.template) return;
    setPrev({ template: f.template, design: f.design });
    setF({ ...f, template: id, design: {} }); setMsg("");
  };
  const logoColours = useLogoColours(f?.logo ?? null);
  // The store's own product photos, so template sketches show this shop rather than stock squares.
  const { data: products } = useLoad(() => call<ProductPage>("/store/products/page?status=published&limit=8", { storeId: id }));
  // Site styles published from the site editor sit on top of this page's colours and fonts.
  // Only Business plans have the editor (and its styles show on the storefront only then).
  const hasEditor = !!plan && !noEditor;
  const { data: layoutPage } = useLoad(
    () => (hasEditor ? call<{ published: { styles?: PageStyles | null } | null }>("/store/pages/layout", { storeId: id }) : Promise.resolve(null)),
    [id, hasEditor],
  );
  const siteStyles = layoutPage?.published?.styles;
  const photos = useMemo(() => (products?.items ?? []).map((p) => p.images[0]).filter(Boolean).map(mediaUrl), [products]);

  useEffect(() => { if (store) { const v = fromStore(store); setF(v); setSaved(v); } }, [store]);
  const dirty = useMemo(() => !!f && !!saved && JSON.stringify(f) !== JSON.stringify(saved), [f, saved]);
  const canEdit = store?.role === "owner";
  const [bannerOpen, setBannerOpen] = useState(false);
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
          theme: { design: f.design, header: f.header, template: f.template, primary: f.primary, tagline: f.tagline.trim(), banner_url: f.banner,
                   banner_title: f.title.trim(), banner_subtitle: f.subtitle.trim(), banner_cta: f.cta.trim(),
                   banner_layout: f.bLayout, banner_height: f.bHeight, banner_align: f.bAlign, banner_shade: f.bShade, filters: f.filters },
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
    <Photos.Provider value={photos}>
      <PageHeader title="Brand and theme" sub="How your storefront looks to customers.">
        {noEditor ? (
          <span className="inline-flex flex-col items-end">
            <button type="button" disabled aria-disabled="true" title={`The site editor is only on the Business plan. You're on ${plan?.plan.name ?? "a lower"} plan.`}
              className="inline-flex cursor-not-allowed items-center gap-2 rounded-xl border border-ink-200 bg-ink-50 px-4 py-2.5 text-sm font-semibold text-ink-400">
              🔒 Site editor
              <span className="rounded-full bg-marigold-100 px-1.5 py-px text-[10px] font-bold uppercase tracking-wide text-marigold-600">Business only</span>
            </button>
            <span className="mt-1 text-xs text-ink-500">
              Not included in your {plan?.plan.name} plan. <a href={dash(`/store/${id}/billing`)} className="font-semibold underline">Upgrade to Business</a>
            </span>
          </span>
        ) : (
          <a href={dash(`/editor/${id}`)} className="inline-flex items-center gap-2 rounded-xl border border-ink-200 bg-white px-4 py-2.5 text-sm font-semibold text-ink-900 shadow-sm hover:border-ink-300 hover:bg-ink-50">
            Open site editor
          </a>
        )}
        {canEdit && <Button variant="accent" busy={busy} disabled={!dirty} onClick={save}>{busy ? "Saving…" : dirty ? "Save changes" : "Saved"}</Button>}
      </PageHeader>
      {hasEditor && siteStyles && (
        <p className="mb-4 rounded-xl border border-marigold-600/30 bg-marigold-100 px-4 py-3 text-sm text-ink-800">
          Your site editor has its own <b>Site styles</b>, which replace some of the colours, fonts and shapes set here.
          {" "}<a href={dash(`/editor/${id}`)} className="font-semibold underline">Change them in the site editor</a>.
        </p>
      )}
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
                  <button type="button" onClick={() => setBannerOpen(true)} disabled={!canEdit} className="inline-flex items-center gap-1.5 rounded-lg bg-white/90 px-3 py-1.5 text-xs font-semibold text-ink-900 shadow hover:bg-white disabled:opacity-60">
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden><path d="M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12M20 18h0" /><circle cx="16" cy="6" r="2" /><circle cx="10" cy="12" r="2" /><circle cx="18" cy="18" r="2" /></svg>
                    Settings
                  </button>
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
              <div className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-xl bg-ink-50 px-4 py-3 text-sm">
                <p className="min-w-0 text-ink-600">
                  <b className="text-ink-900">{BANNER_LAYOUTS.find(([v]) => v === f.bLayout)?.[1]}</b> · {f.bLayout === "full" && f.bHeight === "tall" ? "Full screen" : { short: "Short", medium: "Medium", tall: "Tall" }[f.bHeight]}
                  {f.title ? <> · <span className="truncate">&ldquo;{f.title}&rdquo;</span></> : <> · no text</>}
                </p>
                <button type="button" onClick={() => setBannerOpen(true)} disabled={!canEdit} className="text-sm font-semibold text-ink-900 underline decoration-marigold-500 decoration-2 underline-offset-4 disabled:opacity-50">Edit text and design</button>
              </div>
            )}
            {bannerOpen && f.banner && <BannerDialog f={f} onClose={() => setBannerOpen(false)} onApply={(d) => { setF((x) => (x ? { ...x, ...d } : x)); setMsg(""); setBannerOpen(false); }} />}
          </Section>

          {/* ---------- template ---------- */}
          <Section title="Template" sub="Changes the whole look of your storefront: fonts, colours, layout. Products stay the same.">
            <div role="radiogroup" aria-label="Template" className={`grid grid-cols-2 gap-3 sm:grid-cols-4 ${allFontClasses}`}>
              {shortlist(f.template).map((id) => (
                <TemplateCard key={id} id={id} on={f.template === id} color={f.primary} onPick={() => switchTemplate(id)} />
              ))}
            </div>
            <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-ink-50 px-4 py-3">
              {prev
                ? <p className="text-sm text-ink-600">Switched to <b className="text-ink-900">{TEMPLATES[f.template].name}</b>. Your products, logo and banner are unchanged.{" "}
                    <button type="button" className="font-semibold text-ink-900 underline" onClick={() => { setF({ ...f, template: prev.template, design: prev.design }); setPrev(null); }}>Undo, back to {TEMPLATES[prev.template].name}</button></p>
                : <p className="text-sm text-ink-600">Using <b className="text-ink-900">{TEMPLATES[f.template].name}</b> · {TEMPLATE_IDS.length} templates for fashion, food, crafts, tech, beauty and more.</p>}
              <Button type="button" variant="ghost" onClick={() => setBrowsing(true)}>Browse all templates</Button>
            </div>
            {browsing && store && (
              <TemplateBrowser name={store.name} slug={store.slug} f={f} onClose={() => setBrowsing(false)}
                onApply={(id) => { switchTemplate(id); setBrowsing(false); }} />
            )}
          </Section>

          {/* ---------- customise ---------- */}
          <Section title={`Customize ${TEMPLATES[f.template].name}`} sub="Fine-tune fonts, colours, shapes and layout. Anything you don't change keeps following the template."
            badge={changeCount(f.design) ? `${changeCount(f.design)} changed` : undefined}>
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-ink-50 px-4 py-3">
              <p className="text-sm text-ink-600">{noDesign ? "Fine-tuning a template is part of the premium plans. Templates, colours and your logo are free to change." : changeCount(f.design) ? `${changeCount(f.design)} settings changed from the template.` : "Using the template as it comes."}</p>
              <div className="flex gap-2">
                {changeCount(f.design) > 0 && <Button type="button" variant="ghost" onClick={() => set("design", {})}>Reset</Button>}
                <Button type="button" variant="ghost" disabled={noDesign} title={noDesign ? "Advanced design is not part of your plan" : undefined} onClick={() => setCustomizing(true)}>Customize{noDesign && <PremiumTag />}</Button>
              </div>
            </div>
            {customizing && createPortal(
              <div className="fixed inset-0 z-[100] flex items-stretch justify-center sm:items-center sm:p-4" role="dialog" aria-modal="true" aria-labelledby="cz-title">
                <div className="dialog-fade absolute inset-0 bg-ink-950/50" onClick={() => setCustomizing(false)} />
                <div className="dialog-pop relative flex max-h-full w-full max-w-6xl flex-col overflow-hidden bg-white shadow-2xl sm:max-h-[90vh] sm:rounded-2xl">
                  <div className="flex shrink-0 items-center justify-between gap-3 border-b border-ink-100 px-5 py-4">
                    <h2 id="cz-title" className="text-lg font-bold">Customize {TEMPLATES[f.template].name}</h2>
                    <button type="button" onClick={() => setCustomizing(false)} aria-label="Close" className="grid h-9 w-9 place-items-center rounded-full text-ink-500 hover:bg-ink-50">✕</button>
                  </div>
                  <div className="grid min-h-0 flex-1 lg:grid-cols-[1fr_380px]">
                    <div className="overflow-y-auto p-5">
                      <Customize template={f.template} design={resolveDesign({ template: f.template, design: f.design })} overrides={f.design}
                        onChange={(d) => set("design", d)} logoColours={logoColours} />
                    </div>
                    <div className="hidden overflow-y-auto border-l border-ink-100 bg-ink-50 p-5 lg:block"><Preview name={store.name} slug={store.slug} f={f} /></div>
                  </div>
                  <div className="flex shrink-0 items-center justify-between gap-3 border-t border-ink-100 px-5 py-3">
                    <Button type="button" variant="ghost" disabled={!changeCount(f.design)} onClick={() => set("design", {})}>Reset to {TEMPLATES[f.template].name} defaults</Button>
                    <Button type="button" onClick={() => setCustomizing(false)}>Done</Button>
                  </div>
                </div>
              </div>, document.body)}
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
              {logoColours.length > 0 && (
                <div className="mt-3 flex flex-wrap items-center gap-3 rounded-xl bg-ink-50 px-3 py-2">
                  <span className="text-xs font-semibold text-ink-600">From your logo</span>
                  <Swatches value={f.primary} colours={logoColours} onChange={(c) => set("primary", c)} />
                </div>
              )}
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
    </Photos.Provider>
  );
}

/* ------------------------------------------------------------------ pieces */
const BANNER_LAYOUTS: [BannerLayout, string, string][] = [
  ["card", "Card", "Rounded, inside the page"],
  ["full", "Full width", "Edge to edge, under the header"],
  ["split", "Split", "Photo beside your text"],
  ["below", "Text below", "Clean photo, words under it"],
];

function LayoutSketch({ kind, color }: { kind: BannerLayout; color: string }) {
  const photo = "linear-gradient(135deg,#f5a623 0%,#e85d75 100%)";
  const lines = (dark?: boolean) => <><span className={`block h-1.5 w-10 rounded-full ${dark ? "bg-ink-700" : "bg-white"}`} /><span className={`mt-1 block h-1 w-7 rounded-full ${dark ? "bg-ink-300" : "bg-white/70"}`} /></>;
  return (
    <span className="relative block h-16 overflow-hidden rounded-lg bg-white ring-1 ring-ink-100" aria-hidden>
      <span className="absolute inset-x-0 top-0 h-2.5 bg-ink-100" />
      {kind === "card" && <span className="absolute inset-x-2 bottom-2 top-4 flex flex-col justify-end rounded-md p-1.5" style={{ background: photo }}>{lines()}</span>}
      {kind === "full" && <span className="absolute inset-x-0 bottom-3 top-2.5 flex flex-col justify-end p-2" style={{ background: photo }}>{lines()}</span>}
      {kind === "split" && <span className="absolute inset-x-2 bottom-2 top-4 grid grid-cols-2 overflow-hidden rounded-md"><span style={{ background: photo }} /><span className="flex flex-col justify-center p-1.5" style={{ background: color }}>{lines()}</span></span>}
      {kind === "below" && <><span className="absolute inset-x-2 top-4 h-7 rounded-md" style={{ background: photo }} /><span className="absolute bottom-1.5 left-2.5">{lines(true)}</span></>}
    </span>
  );
}

function Pills<T extends string>({ label, value, onChange, options, hint }: { label: string; value: T; onChange: (v: T) => void; options: [T, string][]; hint?: string }) {
  return (
    <div>
      <p className="mb-2 text-sm font-semibold text-ink-800">{label}</p>
      <div role="radiogroup" aria-label={label} className="inline-flex rounded-xl bg-ink-100 p-1">
        {options.map(([v, t]) => (
          <button key={v} type="button" role="radio" aria-checked={value === v} onClick={() => onChange(v)}
            className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${value === v ? "bg-white text-ink-900 shadow-sm" : "text-ink-500 hover:text-ink-900"}`}>{t}</button>
        ))}
      </div>
      {hint && <p className="mt-1.5 text-xs text-ink-500">{hint}</p>}
    </div>
  );
}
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

/** Brand page shortlist: the current template first, then others from its group, topped up with popular picks: four in all. */
const POPULAR: Template[] = ["market", "boutique", "atelier", "harvest", "circuit", "pop"];
function shortlist(cur: Template): Template[] {
  const same = TEMPLATE_IDS.filter((id) => id !== cur && TEMPLATES[id].group === TEMPLATES[cur].group);
  return [...new Set([cur, ...same, ...POPULAR])].slice(0, 4);
}

function TemplateCard({ id, on, color, onPick, onOpen }: { id: Template; on: boolean; color: string; onPick: () => void; onOpen?: () => void }) {
  return (
    <button type="button" role="radio" aria-checked={on} onClick={onPick} onDoubleClick={onOpen}
      className={`relative shrink-0 overflow-hidden rounded-2xl border-2 bg-white text-left transition ${on ? "border-ink-900 shadow-[0_14px_30px_-18px_rgba(20,24,58,0.5)]" : "border-ink-200 hover:-translate-y-0.5 hover:border-ink-400"}`}>
      {on && <span className="absolute right-2 top-2 z-10 grid h-5 w-5 place-items-center rounded-full bg-ink-900 text-[10px] text-white">✓</span>}
      <Mini design={TEMPLATES[id].design} color={color} />
      <div className="border-t border-ink-100 p-3"><p className="text-sm font-semibold">{TEMPLATES[id].name}</p><p className="line-clamp-2 text-xs text-ink-500">{TEMPLATES[id].blurb}</p></div>
    </button>
  );
}

/** Every template, filterable by business type, with a large live preview of the one being looked at. */
function TemplateBrowser({ name, slug, f, onClose, onApply }: { name: string; slug: string; f: Form; onClose: () => void; onApply: (id: Template) => void }) {
  const [pick, setPick] = useState<Template>(f.template);
  const [group, setGroup] = useState<Group | "all">("all");
  const [full, setFull] = useState(false);
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === "Escape") { if (full) setFull(false); else onClose(); } };
    window.addEventListener("keydown", k);
    const o = document.body.style.overflow; document.body.style.overflow = "hidden";
    return () => { window.removeEventListener("keydown", k); document.body.style.overflow = o; };
  }, [onClose, full]);
  const ids = TEMPLATE_IDS.filter((id) => group === "all" || TEMPLATES[id].group === group);
  const chip = (on: boolean) => `shrink-0 whitespace-nowrap rounded-full px-3 py-1.5 text-xs font-semibold transition ${on ? "bg-ink-900 text-white" : "bg-ink-50 text-ink-600 hover:bg-ink-100"}`;
  return createPortal(
    <div className="fixed inset-0 z-[100] flex items-stretch justify-center sm:items-center sm:p-4" role="dialog" aria-modal="true" aria-labelledby="tpl-title">
      <div className="dialog-fade absolute inset-0 bg-ink-950/50" onClick={onClose} />
      <div className="dialog-pop relative flex max-h-full w-full max-w-6xl flex-col overflow-hidden bg-white shadow-2xl sm:max-h-[90vh] sm:rounded-2xl">
        <div className="flex shrink-0 items-center justify-between gap-3 border-b border-ink-100 px-5 py-4">
          <div><h2 id="tpl-title" className="text-lg font-bold">Choose a template</h2><p className="text-xs text-ink-500">Click one to preview it with your logo, colour and banner.</p></div>
          <button type="button" onClick={onClose} aria-label="Close" className="grid h-9 w-9 place-items-center rounded-full text-ink-500 hover:bg-ink-50">✕</button>
        </div>
        <div className="flex shrink-0 gap-1.5 overflow-x-auto border-b border-ink-100 px-5 py-3">
          <button type="button" className={chip(group === "all")} onClick={() => setGroup("all")}>All ({TEMPLATE_IDS.length})</button>
          {groups.map((g) => <button key={g} type="button" className={chip(group === g)} onClick={() => setGroup(g)}>{GROUPS[g]}</button>)}
        </div>
        <div className="grid min-h-0 flex-1 lg:grid-cols-[1fr_380px]">
          <div role="radiogroup" aria-label="Templates" className={`grid auto-rows-max content-start grid-cols-2 gap-3 overflow-y-auto p-5 sm:grid-cols-3 ${allFontClasses}`}>
            {ids.map((id) => <TemplateCard key={id} id={id} on={pick === id} color={f.primary} onPick={() => setPick(id)} onOpen={() => onApply(id)} />)}
          </div>
          <div className="hidden overflow-y-auto border-l border-ink-100 bg-ink-50 p-5 lg:block">
            <Preview name={name} slug={slug} f={{ ...f, template: pick, design: pick === f.template ? f.design : {} }} />
          </div>
        </div>
        <div className="flex shrink-0 items-center justify-between gap-3 border-t border-ink-100 px-5 py-3">
          <p className="min-w-0 truncate text-sm"><b>{TEMPLATES[pick].name}</b> <span className="text-ink-500">· {pick !== f.template && changeCount(f.design) > 0 ? `replaces your ${changeCount(f.design)} customizations (you can undo)` : TEMPLATES[pick].blurb}</span></p>
          <div className="flex shrink-0 gap-2">
            <Button type="button" variant="ghost" onClick={onClose}>Cancel</Button>
            <Button type="button" variant="ghost" onClick={() => setFull(true)}>Full preview</Button>
            <Button type="button" onClick={() => onApply(pick)} disabled={pick === f.template}>{pick === f.template ? "Current template" : "Use this template"}</Button>
          </div>
        </div>
      </div>
      {full && <FullPreview slug={slug} template={pick} color={f.primary} onBack={() => setFull(false)} onApply={() => onApply(pick)} current={pick === f.template} />}
    </div>,
    document.body,
  );
}

/**
 * The real storefront with the template on top, before applying it: desktop or phone width.
 * Uses the saved logo, banner and products; only the look (and the colour being edited) changes.
 */
function FullPreview({ slug, template, color, current, onBack, onApply }: { slug: string; template: Template; color: string; current: boolean; onBack: () => void; onApply: () => void }) {
  const [device, setDevice] = useState<"desktop" | "mobile">("desktop");
  const [loading, setLoading] = useState(true);
  const src = useMemo(() => {
    const u = new URL(storefrontUrl(slug));
    u.searchParams.set("kinyo_preview", template);
    if (/^#[0-9a-fA-F]{6}$/.test(color)) u.searchParams.set("kinyo_color", color);
    return u.toString();
  }, [slug, template, color]);
  useEffect(() => setLoading(true), [src]);
  const seg = (on: boolean) => `rounded-full px-3 py-1.5 text-xs font-semibold transition ${on ? "bg-white text-ink-900 shadow" : "text-ink-300 hover:text-white"}`;
  return (
    <div className="dialog-fade fixed inset-0 z-[110] flex flex-col bg-ink-950" role="dialog" aria-modal="true" aria-label={`Preview of ${TEMPLATES[template].name}`}>
      <div className="flex shrink-0 items-center gap-3 px-4 py-3 text-white">
        <button type="button" onClick={onBack} className="rounded-full px-3 py-1.5 text-sm font-semibold text-ink-200 hover:bg-white/10">← Back</button>
        <p className="min-w-0 flex-1 truncate text-sm"><b>{TEMPLATES[template].name}</b> <span className="text-ink-300">· preview, nothing is saved</span></p>
        <div className="flex rounded-full bg-white/10 p-1" role="group" aria-label="Device">
          <button type="button" aria-pressed={device === "desktop"} className={seg(device === "desktop")} onClick={() => setDevice("desktop")}>Desktop</button>
          <button type="button" aria-pressed={device === "mobile"} className={seg(device === "mobile")} onClick={() => setDevice("mobile")}>Mobile</button>
        </div>
        <Button type="button" onClick={onApply} disabled={current}>{current ? "Current template" : "Use this template"}</Button>
      </div>
      <div className="relative flex min-h-0 flex-1 justify-center overflow-hidden px-4 pb-4">
        {loading && <div className="absolute inset-0 grid place-items-center text-ink-300"><Spinner className="h-6 w-6" /></div>}
        <iframe key={src} src={src} title={`${TEMPLATES[template].name} preview`} onLoad={() => setLoading(false)}
          className={`h-full rounded-xl bg-white transition-[width,opacity] duration-300 ${loading ? "opacity-0" : ""} ${device === "mobile" ? "w-[390px] max-w-full rounded-[28px] ring-8 ring-ink-800" : "w-full"}`} />
      </div>
    </div>
  );
}

const COLS = { comfortable: "grid-cols-3", airy: "grid-cols-2", dense: "grid-cols-4", large: "grid-cols-2" } as const;

/** One product tile drawn the way the design's card variant draws it. */
function Tile({ d, i, small }: { d: Design; i: number; small?: boolean }) {
  const fill = useFill(i);
  const shape = IMAGE[d.tokens.image];
  const r = { borderRadius: `calc(var(--r) * ${small ? 0.35 : 0.5})` };
  const line = <div className={`${small ? "mt-1 h-1" : "mt-1.5 h-1.5"} w-3/4 rounded bg-ink-200`} />;
  switch (d.sections.card) {
    case "bold": return <div className="overflow-hidden rounded-sm border-2 border-ink-900 bg-surface"><div className={shape} style={fill} /><div className="h-1.5" style={{ background: "var(--accent)" }} /></div>;
    case "framed": return <div className={`border border-ink-200 bg-surface ${small ? "p-0.5" : "p-1"}`} style={r}><div className={shape} style={{ ...r, ...fill }} />{line}</div>;
    case "overlay": return <div className={`relative overflow-hidden ${shape}`} style={{ ...r, ...fill }}><div className="absolute inset-x-0 bottom-0 h-1/3 bg-gradient-to-t from-black/60 to-transparent" /></div>;
    case "editorial": return <div><div className={shape} style={fill} /><div className={`mx-auto ${small ? "mt-1 h-1" : "mt-1.5 h-1.5"} w-1/2 rounded bg-ink-200`} /></div>;
    default: return <div><div className={shape} style={{ ...r, ...fill }} />{line}</div>;
  }
}

/** Product photos for the sketches (empty: plain colour tiles). */
const Photos = createContext<string[]>([]);
/** Tile background: the n-th product photo, or a soft tint. */
function useFill(i: number) {
  const photos = useContext(Photos);
  const tint = TINTS[i % TINTS.length];
  const photo = photos.length ? photos[i % photos.length] : null;
  return photo ? { background: `${tint} url("${photo}") center / cover no-repeat` } : { background: tint };
}

const TINTS = ["#fde3ee", "#fff1cc", "#dcf3e7", "#e0ecff", "#f3e8ff", "#ffe4d6", "#e6f6f4", "#fdecc8"];

/** Thumbnail of a template, drawn from its own design settings in the store's colour. */
function Mini({ design: d, color }: { design: Design; color: string }) {
  const n = { comfortable: 3, airy: 2, dense: 4, large: 2 }[d.sections.grid];
  const head = d.sections.header;
  return (
    <div className="sf h-[132px] overflow-hidden" style={designVars(d, color)}>
      {head === "bar"
        ? <div className="flex h-5 items-center px-2" style={{ background: "var(--brand)" }}><span className="h-1.5 w-8 rounded-full opacity-80" style={{ background: "var(--on-brand)" }} /></div>
        : <div className={`flex items-center px-2.5 ${head === "centered" ? "justify-center border-b border-ink-100 bg-surface py-1.5" : head === "minimal" ? "pt-2.5" : "border-b border-ink-100 bg-surface py-1.5"}`}>
            <span className={`text-[11px] leading-none ${headingWeight(d.tokens)} font-display`} style={{ color: "var(--brand-ink)" }}>Aa Store</span>
          </div>}
      <div className="p-2">
        {d.sections.intro === "block" && <div className="mb-1.5 h-4" style={{ background: "var(--brand)", borderRadius: "calc(var(--r) * 0.3)" }} />}
        {d.sections.intro === "statement" && <div className="mb-1.5 flex justify-center"><span className={`font-display text-[13px] leading-none ${headingWeight(d.tokens)}`} style={{ color: "var(--brand-ink)" }}>Store</span></div>}
        {d.sections.intro === "featured" && <div className="mb-1.5 grid grid-cols-[1.3fr_1fr] gap-1.5"><div className="h-7" style={{ background: TINTS[5] }} /><div className="flex flex-col justify-center gap-1"><div className="h-1.5 rounded bg-ink-300" /><div className="h-1 w-2/3 rounded bg-ink-200" /></div></div>}
        <div className={`grid gap-1.5 ${COLS[d.sections.grid]}`}>{Array.from({ length: n }, (_, i) => <Tile key={i} d={d} i={i} small />)}</div>
      </div>
    </div>
  );
}

/** A small, faithful sketch of the storefront: announcement, header, banner, products in the chosen layout. */
function Preview({ name, slug, f }: { name: string; slug: string; f: Form }) {
  const d = resolveDesign({ template: f.template, design: f.design });
  const head = d.sections.header;
  const brandText = { color: head === "bar" ? "var(--on-brand)" : "var(--brand-ink)" };
  const n = { comfortable: 6, airy: 4, dense: 8, large: 4 }[d.sections.grid];
  const chip = d.tokens.controls === "boxed" ? "rounded-sm border-2" : "rounded-full border";
  return (
    <div className="overflow-hidden rounded-3xl border border-ink-200 bg-white shadow-[0_24px_60px_-30px_rgba(20,24,58,0.45)]">
      <div className="flex items-center gap-1.5 border-b border-ink-100 bg-ink-50 px-3 py-2">
        <i className="h-2 w-2 rounded-full bg-[#ff6159]" /><i className="h-2 w-2 rounded-full bg-[#ffbd2e]" /><i className="h-2 w-2 rounded-full bg-[#28c941]" />
        <span className="ml-2 flex-1 truncate rounded bg-white px-2 py-0.5 font-mono text-[10px] text-ink-500 ring-1 ring-ink-100">{storefrontLabel(slug)}</span>
      </div>
      <div className={`sf ${allFontClasses}`} style={designVars(d, f.primary)}>
        {f.tagline && <p className="truncate px-3 py-1.5 text-center text-[10px] font-semibold" style={d.tokens.announce === "dark" ? { background: "#0f1230", color: "#fff" } : { background: "var(--brand)", color: "var(--on-brand)" }}>{f.tagline}</p>}
        <div className={`flex items-center gap-2 px-4 py-3 ${head === "centered" ? "justify-center border-b border-ink-100 bg-surface" : head === "classic" ? "border-b border-ink-100 bg-surface" : ""}`} style={head === "bar" ? { background: "var(--brand)" } : undefined}>
          {f.logo && f.header !== "name" && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={mediaUrl(f.logo)} alt="" className={`rounded object-contain ${f.header === "logo" ? "h-9 max-w-[120px]" : "h-7 w-7"}`} />
          )}
          {(!f.logo || f.header !== "logo") && <span className={`font-display truncate text-sm ${headingWeight(d.tokens)}`} style={brandText}>{name}</span>}
          {head !== "centered" && <span className="ml-auto h-2 w-10 rounded-full bg-ink-100" />}
        </div>
        {f.banner && <PreviewBanner f={f} radius={d.tokens.frame === "sharp" ? 0 : 12} />}
        <div className="p-3">
          {d.sections.intro === "block"
            ? <div className="mb-2 px-3 py-2.5" style={{ background: "var(--brand)", color: "var(--on-brand)", borderRadius: "calc(var(--r) * 0.6)" }}><p className="font-display text-sm font-extrabold">Everything at {name}</p></div>
            : d.sections.intro === "statement"
              ? <p className={`font-display mb-3 mt-1 text-center text-xl ${headingWeight(d.tokens)}`} style={{ color: "var(--brand-ink)" }}>{name}</p>
              : <p className={`font-display mb-2 text-xs font-bold ${d.sections.intro === "featured" ? "text-center" : ""}`} style={{ color: "var(--brand-ink)" }}>{d.sections.intro === "featured" ? "The collection" : "All products"}</p>}
          {f.filters.enabled && (
            <div className="mb-2 flex flex-wrap gap-1">
              {f.filters.category && <span className={`${chip} border-ink-200 px-2 py-0.5 text-[9px] font-semibold`}>Category ▾</span>}
              {f.filters.price && <span className={`${chip} border-ink-200 px-2 py-0.5 text-[9px] font-semibold`}>Price ▾</span>}
              {f.filters.stock && <span className={`${chip} border-ink-200 px-2 py-0.5 text-[9px] font-semibold`}>In stock</span>}
              {f.filters.sale && <span className={`${chip} border-ink-200 px-2 py-0.5 text-[9px] font-semibold`}>On sale</span>}
              {f.filters.sort && <span className={`${chip} ml-auto border-ink-200 px-2 py-0.5 text-[9px] font-semibold`}>Sort ▾</span>}
            </div>
          )}
          <div className={`grid gap-2 ${COLS[d.sections.grid]}`}>{Array.from({ length: n }, (_, i) => <Tile key={i} d={d} i={i} />)}</div>
        </div>
        {d.sections.footer === "brand" && <div className="h-6" style={{ background: "var(--brand)" }} />}
      </div>
    </div>
  );
}

/** The banner in the small live preview, following the chosen layout. */
function PreviewBanner({ f, radius }: { f: Form; radius: number }) {
  const hasText = !!(f.title || f.subtitle || f.cta);
  const center = f.bAlign === "center";
  const ratio = { short: "aspect-[4/1]", medium: "aspect-[3/1]", tall: f.bLayout === "full" ? "aspect-[16/9]" : "aspect-[16/7]" }[f.bHeight];
  const shade = f.bShade === "dark" ? "bg-gradient-to-t from-black/60 via-black/20 to-transparent text-white" : f.bShade === "light" ? "bg-gradient-to-t from-white/85 via-white/40 to-transparent text-ink-950" : "text-white [text-shadow:0_1px_6px_rgba(0,0,0,.5)]";
  const words = (onPhoto: boolean, onBrand = false) => (
    <div className={`flex flex-col ${center ? "items-center text-center" : ""}`}>
      {f.title && <p className="font-display truncate text-sm font-extrabold leading-tight" style={!onPhoto && !onBrand ? { color: f.primary } : undefined}>{f.title}</p>}
      {f.subtitle && <p className={`truncate text-[10px] ${onPhoto || onBrand ? "opacity-90" : "text-ink-500"}`}>{f.subtitle}</p>}
      {f.cta && <span className="mt-1.5 w-fit rounded-md px-2 py-0.5 text-[10px] font-bold" style={onPhoto && f.bShade !== "light" || onBrand ? { background: "#fff", color: f.primary } : { background: f.primary, color: "#fff" }}>{f.cta}</span>}
    </div>
  );
  // eslint-disable-next-line @next/next/no-img-element
  const img = (cls: string) => <img src={mediaUrl(f.banner!)} alt="" className={`w-full object-cover ${cls}`} />;
  if (f.bLayout === "split") return (
    <div className="mx-3 mt-3 grid grid-cols-2 overflow-hidden text-white" style={{ borderRadius: radius, background: f.primary }}>
      <div className="relative min-h-[70px]">{img("absolute inset-0 h-full")}</div>
      <div className="flex flex-col justify-center p-2.5">{hasText && words(false, true)}</div>
    </div>
  );
  if (f.bLayout === "below") return (
    <div className="mx-3 mt-3">
      <div className="overflow-hidden" style={{ borderRadius: radius }}>{img(ratio)}</div>
      {hasText && <div className="mt-2">{words(false)}</div>}
    </div>
  );
  const full = f.bLayout === "full";
  return (
    <div className={`relative overflow-hidden ${full ? "" : "mx-3 mt-3"}`} style={full ? undefined : { borderRadius: radius }}>
      {img(ratio)}
      {hasText && <div className={`absolute inset-0 flex flex-col p-3 ${center ? "items-center justify-center" : "justify-end"} ${shade}`}>{words(true)}</div>}
    </div>
  );
}

type BannerDraft = Pick<Form, "title" | "subtitle" | "cta" | "bLayout" | "bHeight" | "bAlign" | "bShade">;

/** Banner words and look, edited on a copy with a live preview. Apply puts them in the form; the page's Save stores them. */
function BannerDialog({ f, onClose, onApply }: { f: Form; onClose: () => void; onApply: (d: BannerDraft) => void }) {
  const [d, setD] = useState<BannerDraft>({ title: f.title, subtitle: f.subtitle, cta: f.cta, bLayout: f.bLayout, bHeight: f.bHeight, bAlign: f.bAlign, bShade: f.bShade });
  const put = <K extends keyof BannerDraft>(k: K, v: BannerDraft[K]) => setD((x) => ({ ...x, [k]: v }));
  useEffect(() => {
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", esc);
    const prev = document.body.style.overflow; document.body.style.overflow = "hidden";
    return () => { window.removeEventListener("keydown", esc); document.body.style.overflow = prev; };
  }, [onClose]);
  const preview: Form = { ...f, ...d };
  // Portal to <body>: an animated ancestor would otherwise trap this "fixed" layer inside the section.
  return createPortal(
    <div className="fixed inset-0 z-[100] flex items-stretch justify-center sm:items-center sm:p-4" role="dialog" aria-modal="true" aria-labelledby="bn-title">
      <div className="dialog-fade absolute inset-0 bg-ink-950/50" onClick={onClose} />
      <div className="dialog-pop relative flex max-h-full w-full max-w-5xl flex-col overflow-hidden bg-white shadow-2xl sm:max-h-[92vh] sm:rounded-2xl">
        <div className="flex items-center justify-between gap-4 border-b border-ink-100 px-5 py-4">
          <div><h2 id="bn-title" className="text-lg font-bold">Banner settings</h2><p className="text-xs text-ink-500">Words on your banner and how it sits on the page.</p></div>
          <button type="button" onClick={onClose} aria-label="Close" className="rounded-lg p-2 text-ink-400 hover:bg-ink-100 hover:text-ink-900">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden><path d="M6 6l12 12M18 6L6 18" /></svg>
          </button>
        </div>
        <div className="flex min-h-0 flex-1 flex-col-reverse overflow-y-auto lg:grid lg:grid-cols-[minmax(0,1fr)_360px]">
          <div className="min-w-0 space-y-6 p-5 sm:p-6">
            <div>
              <p className="mb-3 text-xs font-bold uppercase tracking-wider text-ink-400">Text</p>
              <div className="grid gap-3">
                <Text label="Headline" value={d.title} max={80} onChange={(v) => put("title", v)} placeholder="New winter collection" />
                <Text label="Subtext" value={d.subtitle} max={160} onChange={(v) => put("subtitle", v)} placeholder="Handmade pashmina, delivered across Nepal" />
                <Text label="Button text" value={d.cta} max={30} onChange={(v) => put("cta", v)} placeholder="Shop now" hint="Leave empty for no button" />
              </div>
            </div>
            <div>
              <p className="mb-3 text-xs font-bold uppercase tracking-wider text-ink-400">Layout</p>
              <div role="radiogroup" aria-label="Banner layout" className="grid gap-3 sm:grid-cols-2">
                {BANNER_LAYOUTS.map(([v, label, hint]) => (
                  <button key={v} type="button" role="radio" aria-checked={d.bLayout === v} onClick={() => put("bLayout", v)}
                    className={`flex items-center gap-3 rounded-2xl border-2 p-2.5 text-left transition ${d.bLayout === v ? "border-ink-900 bg-white shadow-sm" : "border-ink-100 bg-ink-50/50 hover:border-ink-300"}`}>
                    <span className="w-24 shrink-0"><LayoutSketch kind={v} color={f.primary} /></span>
                    <span className="min-w-0">
                      <span className="block text-sm font-semibold">{label}</span>
                      <span className="block text-xs leading-snug text-ink-500">{hint}</span>
                    </span>
                  </button>
                ))}
              </div>
            </div>
            <div className="flex flex-wrap gap-x-8 gap-y-5">
              <Pills label="Height" value={d.bHeight} onChange={(v) => put("bHeight", v)} options={[["short", "Short"], ["medium", "Medium"], ["tall", d.bLayout === "full" ? "Full screen" : "Tall"]]} />
              <Pills label="Text position" value={d.bAlign} onChange={(v) => put("bAlign", v)} options={[["left", "Left"], ["center", "Centre"]]} />
              {(d.bLayout === "card" || d.bLayout === "full") && (
                <div className="basis-full">
                  <Pills label="Shade over photo" value={d.bShade} onChange={(v) => put("bShade", v)} options={[["dark", "Dark"], ["light", "Light"], ["none", "None"]]}
                    hint={d.bShade === "none" ? "Use when the photo already has empty space for text." : "Keeps the text readable on busy photos."} />
                </div>
              )}
            </div>
          </div>
          <div className="border-b border-ink-100 bg-ink-50 p-5 lg:sticky lg:top-0 lg:self-start lg:border-b-0 lg:border-l">
            <p className="mb-3 text-xs font-bold uppercase tracking-wider text-ink-400">Preview</p>
            <div className="overflow-hidden rounded-xl bg-white pb-3 shadow-sm ring-1 ring-ink-100">
              <div className="flex h-7 items-center gap-1.5 border-b border-ink-100 px-3"><span className="h-2 w-2 rounded-full bg-ink-200" /><span className="h-1.5 w-16 rounded-full bg-ink-100" /></div>
              <PreviewBanner f={preview} radius={12} />
              <div className="mx-3 mt-3 grid grid-cols-3 gap-2">{[0, 1, 2].map((i) => <span key={i} className="aspect-square rounded-md bg-ink-100" />)}</div>
            </div>
          </div>
        </div>
        <div className="flex items-center justify-end gap-3 border-t border-ink-100 px-5 py-3.5">
          <p className="mr-auto hidden text-xs text-ink-500 sm:block">Press Save changes on the page afterwards to publish.</p>
          <button type="button" onClick={onClose} className="rounded-xl px-4 py-2.5 text-sm font-semibold text-ink-600 hover:bg-ink-100">Cancel</button>
          <button type="button" onClick={() => onApply(d)} className="rounded-xl bg-ink-900 px-5 py-2.5 text-sm font-bold text-white hover:bg-ink-700">Apply</button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
