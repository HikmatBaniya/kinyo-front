"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Collection, Product, ProductStatus, formatPrice } from "@/lib/api";
import { call } from "@/lib/client";
import { Button, Spinner } from "@/components/ui";
import ImageManager from "./ImageManager";

/* ------------------------------------------------------------------ form model */

type Row = {
  key: string; id?: string; title: string; sku: string; regular: string; sale: string; cost: string;
  stock: string; track: boolean; reserved: number; options: Record<string, string>; skuTouched?: boolean;
};
type Opt = { name: string; values: string[] };
type Form = {
  title: string; slug: string; slugTouched: boolean; short: string; description: string; brand: string; tags: string[];
  featured: boolean; status: ProductStatus; images: string[]; collections: string[]; hasVariants: boolean; options: Opt[]; rows: Row[];
};
type Errors = Record<string, string>;

const uid = () => Math.random().toString(36).slice(2, 10);
export const slugify = (s: string) => s.toLowerCase().normalize("NFKD").replace(/[^\w\s-]/g, "").trim().replace(/[\s_-]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 80);
const skuBase = (title: string) => title.toUpperCase().replace(/[^A-Z0-9 ]/g, "").split(/\s+/).filter(Boolean).slice(0, 3).map((w) => w.slice(0, 3)).join("-") || "SKU";
const skuPart = (s: string) => s.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 6) || "X";
const num = (s: string) => (s.trim() === "" ? null : Number(s));
const money = (s: string | null | undefined) => (s == null ? "" : String(Number(s)));

function emptyRow(title = "Default"): Row {
  return { key: uid(), title, sku: "", regular: "", sale: "", cost: "", stock: "0", track: true, reserved: 0, options: {} };
}

function fromProduct(p: Product): Form {
  const rows: Row[] = p.variants.map((v) => {
    const onSale = v.compare_at_price != null && Number(v.compare_at_price) > Number(v.price);
    return {
      key: v.id, id: v.id, title: v.title, sku: v.sku, skuTouched: true,
      regular: money(onSale ? v.compare_at_price : v.price), sale: onSale ? money(v.price) : "", cost: money(v.cost_price),
      stock: String(v.on_hand), track: v.track_inventory, reserved: v.reserved, options: v.options ?? {},
    };
  });
  const names = Array.from(new Set(p.variants.flatMap((v) => Object.keys(v.options ?? {}))));
  const options = names.map((name) => ({ name, values: Array.from(new Set(p.variants.map((v) => v.options?.[name]).filter(Boolean) as string[])) }));
  return {
    title: p.title, slug: p.slug, slugTouched: true, short: p.short_description ?? "", description: p.description ?? "",
    brand: p.brand ?? "", tags: p.tags ?? [], featured: !!p.featured, status: p.status, images: p.images ?? [],
    collections: p.collection_ids ?? [], hasVariants: rows.length > 1 || names.length > 0, options, rows,
  };
}

function blankForm(): Form {
  return {
    title: "", slug: "", slugTouched: false, short: "", description: "", brand: "", tags: [], featured: false,
    status: "published", images: [], collections: [], hasVariants: false, options: [], rows: [emptyRow()],
  };
}

/** Every combination of option values, e.g. Size × Colour. */
function combos(options: Opt[]): Record<string, string>[] {
  const used = options.filter((o) => o.name.trim() && o.values.length);
  return used.reduce<Record<string, string>[]>((acc, o) => acc.flatMap((c) => o.values.map((v) => ({ ...c, [o.name.trim()]: v }))), [{}]).filter((c) => Object.keys(c).length);
}

function validate(f: Form): Errors {
  const e: Errors = {};
  if (!f.title.trim()) e.title = "Give your product a name";
  if (f.slug && !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(f.slug)) e.slug = "Use lowercase letters, numbers and single hyphens";
  if (f.short.length > 300) e.short = "Keep it under 300 characters";
  const skus = new Map<string, number>();
  f.rows.forEach((r) => skus.set(r.sku.trim().toLowerCase(), (skus.get(r.sku.trim().toLowerCase()) ?? 0) + 1));
  f.rows.forEach((r) => {
    const k = r.key;
    if (f.hasVariants && !r.title.trim()) e[`${k}.title`] = "Name this variant";
    if (!r.sku.trim()) e[`${k}.sku`] = "SKU is required";
    else if ((skus.get(r.sku.trim().toLowerCase()) ?? 0) > 1) e[`${k}.sku`] = "Each SKU must be different";
    const reg = num(r.regular), sale = num(r.sale), cost = num(r.cost), stock = num(r.stock);
    if (reg == null || Number.isNaN(reg) || reg < 0) e[`${k}.regular`] = "Enter a price";
    if (sale != null && (Number.isNaN(sale) || sale < 0)) e[`${k}.sale`] = "Enter a valid sale price";
    else if (sale != null && reg != null && sale >= reg) e[`${k}.sale`] = "Sale price must be lower than the regular price";
    if (cost != null && (Number.isNaN(cost) || cost < 0)) e[`${k}.cost`] = "Enter a valid cost";
    if (stock == null || Number.isNaN(stock) || stock < 0 || !Number.isInteger(stock)) e[`${k}.stock`] = "Whole number, 0 or more";
    else if (stock < r.reserved) e[`${k}.stock`] = `${r.reserved} are in open orders, so it can't go below that`;
  });
  if (f.hasVariants && f.rows.length === 0) e.variants = "Add at least one variant";
  return e;
}

function payload(f: Form) {
  return {
    title: f.title.trim(), slug: f.slug || undefined, short_description: f.short.trim(), description: f.description,
    brand: f.brand.trim(), tags: f.tags, featured: f.featured, status: f.status, images: f.images, collection_ids: f.collections,
    variants: f.rows.map((r) => {
      const sale = num(r.sale);
      return {
        id: r.id, sku: r.sku.trim(), title: f.hasVariants ? r.title.trim() : r.title || "Default",
        price: String(sale ?? num(r.regular) ?? 0), compare_at_price: sale != null ? String(num(r.regular)) : null,
        cost_price: num(r.cost) == null ? null : String(num(r.cost)), on_hand: Number(r.stock) || 0, track_inventory: r.track,
        options: f.hasVariants ? r.options : {},
      };
    }),
  };
}

/* ------------------------------------------------------------------ dialog */

const SECTIONS = [
  { id: "basics", label: "Basic information" },
  { id: "photos", label: "Photos" },
  { id: "pricing", label: "Pricing & inventory" },
  { id: "variants", label: "Variants" },
  { id: "organise", label: "Organisation" },
] as const;

export default function ProductForm({ storeId, productId, storeUrl, brands, tags, onClose, onSaved }: {
  storeId: string; productId: string | null; storeUrl: string; brands: string[]; tags: string[];
  onClose: () => void; onSaved: (p: Product, created: boolean) => void;
}) {
  const editing = !!productId;
  // One blank form for both the state and the "unchanged" snapshot (rows carry random keys).
  const [blank] = useState(() => (editing ? null : blankForm()));
  const [f, setF] = useState<Form | null>(blank);
  const [initial, setInitial] = useState<string>(blank ? JSON.stringify(blank) : "");
  const [loadErr, setLoadErr] = useState("");
  const [errors, setErrors] = useState<Errors>({});
  const [serverErr, setServerErr] = useState("");
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [collections, setCollections] = useState<Collection[] | null>(null);
  const [confirmClose, setConfirmClose] = useState(false);
  const [section, setSection] = useState<string>("basics");
  const scroller = useRef<HTMLDivElement>(null);
  const tried = useRef(false);

  useEffect(() => {
    call<Collection[]>("/store/collections", { storeId }).then(setCollections).catch(() => setCollections([]));
    if (!productId) return;
    call<Product>(`/store/products/${productId}`, { storeId })
      .then((p) => { const form = fromProduct(p); setF(form); setInitial(JSON.stringify(form)); })
      .catch((e) => setLoadErr(e.message));
  }, [productId, storeId]);

  const dirty = f != null && JSON.stringify(f) !== initial;
  const requestClose = useCallback(() => { if (saving) return; if (dirty) setConfirmClose(true); else onClose(); }, [dirty, onClose, saving]);

  useEffect(() => {
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") requestClose(); // the photo viewer and inline editors stop Escape themselves
    };
    window.addEventListener("keydown", key);
    const leave = (e: BeforeUnloadEvent) => { if (dirty) e.preventDefault(); };
    window.addEventListener("beforeunload", leave);
    return () => { document.body.style.overflow = overflow; window.removeEventListener("keydown", key); window.removeEventListener("beforeunload", leave); };
  }, [requestClose, dirty]);

  // Highlight the section in view.
  useEffect(() => {
    const root = scroller.current;
    if (!root || !f) return;
    const atBottom = () => root.scrollTop + root.clientHeight >= root.scrollHeight - 4;
    const obs = new IntersectionObserver((entries) => {
      if (atBottom()) return setSection(SECTIONS[SECTIONS.length - 1].id);
      const vis = entries.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0];
      if (vis) setSection(vis.target.id.replace("pf-", ""));
    }, { root, rootMargin: "-10% 0px -70% 0px" });
    root.querySelectorAll("section[id^=pf-]").forEach((s) => obs.observe(s));
    // The last section is short and never reaches the top band, so at the very bottom, mark it as current.
    const bottom = () => { if (atBottom()) setSection(SECTIONS[SECTIONS.length - 1].id); };
    root.addEventListener("scroll", bottom, { passive: true });
    return () => { obs.disconnect(); root.removeEventListener("scroll", bottom); };
  }, [f == null]); // eslint-disable-line react-hooks/exhaustive-deps

  const update = useCallback((patch: Partial<Form> | ((f: Form) => Partial<Form>)) => {
    setF((cur) => {
      if (!cur) return cur;
      const next = { ...cur, ...(typeof patch === "function" ? patch(cur) : patch) };
      if (tried.current) setErrors(validate(next));
      return next;
    });
  }, []);
  const setRow = (key: string, patch: Partial<Row>) => update((cur) => ({ rows: cur.rows.map((r) => (r.key === key ? { ...r, ...patch } : r)) }));

  const setTitle = (title: string) => update((cur) => {
    const patch: Partial<Form> = { title };
    if (!cur.slugTouched) patch.slug = slugify(title);
    if (!editing) patch.rows = cur.rows.map((r) => (r.skuTouched ? r : { ...r, sku: cur.hasVariants ? `${skuBase(title)}-${Object.values(r.options).map(skuPart).join("-") || skuPart(r.title)}` : skuBase(title) }));
    return patch;
  });

  function generate(options: Opt[]) {
    update((cur) => {
      const wanted = combos(options);
      const label = (o: Record<string, string>) => Object.values(o).join(" / ");
      const pool = [...cur.rows];
      const base = cur.rows[0] ?? emptyRow();
      const rows = wanted.map((o) => {
        const t = label(o);
        const idx = pool.findIndex((r) => r.title === t || JSON.stringify(r.options) === JSON.stringify(o));
        if (idx >= 0) { const [r] = pool.splice(idx, 1); return { ...r, title: t, options: o }; }
        // Reuse the original single variant for the first new combination so its order history stays linked.
        const dflt = pool.findIndex((r) => r.id && Object.keys(r.options).length === 0);
        if (dflt >= 0) { const [r] = pool.splice(dflt, 1); return { ...r, title: t, options: o, skuTouched: false, sku: `${skuBase(cur.title)}-${Object.values(o).map(skuPart).join("-")}` }; }
        return { ...emptyRow(t), options: o, regular: base.regular, sale: base.sale, cost: base.cost, track: base.track, sku: `${skuBase(cur.title)}-${Object.values(o).map(skuPart).join("-")}` };
      });
      const kept = pool.filter((r) => r.reserved > 0); // never silently drop variants with open orders
      return { options, rows: [...rows, ...kept] };
    });
  }

  async function save(e?: React.FormEvent) {
    e?.preventDefault();
    if (!f || saving) return;
    tried.current = true;
    const errs = validate(f);
    setErrors(errs);
    setServerErr("");
    if (Object.keys(errs).length) {
      const first = Object.keys(errs)[0];
      const sec = ["title", "slug", "short"].includes(first) ? "basics" : f.hasVariants ? "variants" : "pricing";
      document.getElementById(`pf-${sec}`)?.scrollIntoView({ behavior: "smooth", block: "start" });
      return;
    }
    setSaving(true);
    try {
      const body = payload(f);
      const p = editing
        ? await call<Product>(`/store/products/${productId}`, { method: "PATCH", storeId, body })
        : await call<Product>("/store/products", { storeId, body });
      onSaved(p, !editing);
    } catch (err) {
      setServerErr((err as Error).message);
      scroller.current?.scrollTo({ top: 0, behavior: "smooth" });
    } finally {
      setSaving(false);
    }
  }

  async function addCollection(title: string) {
    const c = await call<Collection>("/store/collections", { storeId, body: { title } });
    setCollections((l) => [...(l ?? []), c].sort((a, b) => a.title.localeCompare(b.title)));
    update((cur) => ({ collections: [...cur.collections, c.id] }));
  }

  const summary = useMemo(() => {
    if (!f) return null;
    const prices = f.rows.map((r) => num(r.sale) ?? num(r.regular)).filter((x): x is number => x != null && !Number.isNaN(x));
    const stock = f.rows.reduce((a, r) => a + (r.track ? Number(r.stock) || 0 : 0), 0);
    return { min: prices.length ? Math.min(...prices) : null, max: prices.length ? Math.max(...prices) : null, stock, untracked: f.rows.some((r) => !r.track) };
  }, [f]);

  if (typeof document === "undefined") return null;
  const err = (k: string) => errors[k];
  const nErrors = Object.keys(errors).length;

  return createPortal(
    <div className="fixed inset-0 z-[90] flex items-stretch justify-center sm:items-center sm:p-4" role="dialog" aria-modal="true" aria-labelledby="pf-title">
      <div className="dialog-fade absolute inset-0 bg-ink-950/55 backdrop-blur-[2px]" onClick={requestClose} />
      <form onSubmit={save} noValidate className="dialog-pop relative flex h-full w-full max-w-5xl flex-col overflow-hidden bg-ink-50 shadow-2xl sm:h-[min(92svh,920px)] sm:rounded-3xl">
        {/* header */}
        <header className="flex items-center justify-between gap-4 border-b border-ink-200/70 bg-white px-5 py-4 sm:px-7">
          <div className="min-w-0">
            <p className="text-xs font-bold uppercase tracking-[0.14em] text-marigold-600">{editing ? "Edit product" : "New product"}</p>
            <h2 id="pf-title" className="truncate font-display text-xl font-extrabold">{f?.title.trim() || (editing ? "Loading…" : "Untitled product")}</h2>
          </div>
          <button type="button" onClick={requestClose} className="grid h-10 w-10 shrink-0 place-items-center rounded-full text-ink-500 transition hover:bg-ink-100 hover:text-ink-900" aria-label="Close">
            <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden><path d="M6 6l12 12M18 6L6 18" /></svg>
          </button>
        </header>

        {!f ? (
          <div className="grid flex-1 place-items-center text-ink-500">
            {loadErr ? <div className="text-center"><p className="font-semibold text-magenta-600">{loadErr}</p><Button type="button" variant="ghost" className="mt-4" onClick={onClose}>Close</Button></div>
              : <div className="flex items-center gap-3"><Spinner className="h-5 w-5" />Loading product…</div>}
          </div>
        ) : (
          <div className="flex min-h-0 flex-1">
            {/* section nav */}
            <nav aria-label="Form sections" className="hidden w-56 shrink-0 flex-col gap-1 border-r border-ink-200/70 bg-white/60 p-4 md:flex">
              {SECTIONS.map((s) => (
                <button key={s.id} type="button" onClick={() => document.getElementById(`pf-${s.id}`)?.scrollIntoView({ behavior: "smooth", block: "start" })}
                  className={`flex items-center justify-between rounded-xl px-3 py-2.5 text-left text-sm font-semibold transition ${section === s.id ? "bg-ink-900 text-white" : "text-ink-600 hover:bg-ink-100 hover:text-ink-900"}`}>
                  {s.label}
                  {s.id === "photos" && f.images.length > 0 && <span className={`tnum text-xs ${section === s.id ? "text-white/70" : "text-ink-400"}`}>{f.images.length}</span>}
                  {s.id === "variants" && f.hasVariants && <span className={`tnum text-xs ${section === s.id ? "text-white/70" : "text-ink-400"}`}>{f.rows.length}</span>}
                </button>
              ))}
              {summary && (
                <div className="mt-auto rounded-2xl bg-white p-4 text-sm ring-1 ring-ink-200/70">
                  <p className="text-xs font-bold uppercase tracking-wider text-ink-400">Summary</p>
                  <p className="mt-2 font-semibold tnum">{summary.min == null ? "No price yet" : summary.min === summary.max ? formatPrice(summary.min) : `${formatPrice(summary.min)} – ${formatPrice(summary.max!)}`}</p>
                  <p className="mt-0.5 text-ink-500 tnum">{summary.untracked && summary.stock === 0 ? "Stock not tracked" : `${summary.stock} in stock`}</p>
                  <p className="mt-0.5 text-ink-500">{f.rows.length} {f.rows.length === 1 ? "SKU" : "SKUs"} · {f.images.length} photo{f.images.length === 1 ? "" : "s"}</p>
                </div>
              )}
            </nav>

            <div ref={scroller} className="min-w-0 flex-1 overflow-y-auto scroll-smooth">
              <div className="mx-auto max-w-3xl space-y-5 p-4 sm:p-7">
                {serverErr && <p role="alert" className="rounded-2xl bg-magenta-100 px-4 py-3 text-sm font-medium text-magenta-600">{serverErr}</p>}

                {/* ---------- basics */}
                <Section id="basics" title="Basic information" sub="What shoppers see first.">
                  <Field label="Product name" error={err("title")} required>
                    <input autoFocus={!editing} value={f.title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Chicken Nuggets" maxLength={200} className={inputCls(err("title"))} />
                  </Field>
                  <Field group label="Web address" error={err("slug")} hint={f.slugTouched && !editing ? <button type="button" className="font-semibold text-ink-700 underline" onClick={() => update((c) => ({ slugTouched: false, slug: slugify(c.title) }))}>Match the name again</button> : undefined}>
                    <div className={`flex items-center overflow-hidden rounded-xl border bg-white transition focus-within:border-ink-900 focus-within:ring-4 focus-within:ring-marigold-500/25 ${err("slug") ? "border-magenta-600" : "border-ink-200 hover:border-ink-300"}`}>
                      <span className="hidden max-w-[45%] shrink-0 truncate border-r border-ink-100 bg-ink-50 px-3 py-2.5 text-sm text-ink-400 sm:block">{storeUrl.replace(/^https?:\/\//, "")}/products/</span>
                      <input value={f.slug} onChange={(e) => update({ slug: e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, "-").replace(/-{2,}/g, "-"), slugTouched: true })}
                        onBlur={() => update((c) => ({ slug: c.slug.replace(/^-+|-+$/g, "") }))} placeholder="chicken-nuggets" className="min-w-0 flex-1 px-3 py-2.5 text-sm focus:outline-none" />
                    </div>
                  </Field>
                  <Field label="Short description" error={err("short")} hint={`${f.short.length}/300 · Shown under the name in lists`}>
                    <input value={f.short} onChange={(e) => update({ short: e.target.value })} maxLength={300} placeholder="One line that sells it" className={inputCls(err("short"))} />
                  </Field>
                  <Field label="Full description" hint="Materials, sizes, what's in the box, care. Line breaks are kept.">
                    <textarea rows={5} value={f.description} onChange={(e) => update({ description: e.target.value })} className={`${inputCls()} resize-y`} placeholder="Tell shoppers everything they'd ask you on WhatsApp." />
                  </Field>
                </Section>

                {/* ---------- photos */}
                <Section id="photos" title="Photos" sub="The first photo is the main one. Drag to reorder.">
                  <ImageManager storeId={storeId} title={f.title} value={f.images} onChange={(images) => update({ images })} onBusy={setUploading} />
                </Section>

                {/* ---------- pricing */}
                <Section id="pricing" title="Pricing & inventory" sub={f.hasVariants ? "Each variant has its own price and stock. Set them in Variants below." : "Prices are in Nepali rupees."}>
                  {f.hasVariants ? (
                    <BulkFill rows={f.rows} onApply={(patch) => update((c) => ({ rows: c.rows.map((r) => ({ ...r, ...patch })) }))} />
                  ) : (
                    <SingleVariant row={f.rows[0]} err={err} onChange={(p) => setRow(f.rows[0].key, p)} />
                  )}
                </Section>

                {/* ---------- variants */}
                <Section id="variants" title="Variants" sub="Use variants when one product comes in sizes, colours or pack sizes.">
                  {!f.hasVariants ? (
                    <div className="flex flex-col items-start gap-4 rounded-2xl bg-ink-50 p-5 sm:flex-row sm:items-center sm:justify-between">
                      <div><p className="font-semibold">This product has one version</p><p className="mt-0.5 text-sm text-ink-500">For example, sizes Regular, Large and Family Pack, each with its own SKU, price and stock.</p></div>
                      <Button type="button" variant="ghost" onClick={() => update({ hasVariants: true, options: [{ name: "Size", values: [] }] })}>Add options</Button>
                    </div>
                  ) : (
                    <Variants form={f} err={err} errors={errors} generate={generate} setRow={setRow}
                      remove={(key) => update((c) => ({ rows: c.rows.filter((r) => r.key !== key) }))}
                      add={() => update((c) => ({ rows: [...c.rows, { ...emptyRow(""), regular: c.rows[0]?.regular ?? "", sku: `${skuBase(c.title)}-${c.rows.length + 1}` }] }))}
                      single={() => update((c) => ({ hasVariants: false, options: [], rows: [{ ...c.rows[0], title: "Default", options: {} }] }))} />
                  )}
                </Section>

                {/* ---------- organisation */}
                <Section id="organise" title="Organisation" sub="Help shoppers find it, and decide who can see it.">
                  <div>
                    <p className="mb-2 text-sm font-medium text-ink-800">Visibility</p>
                    <div className="grid gap-2 sm:grid-cols-3" role="radiogroup" aria-label="Visibility">
                      {([
                        ["published", "Published", "Visible in your shop"],
                        ["draft", "Draft", "Hidden while you work on it"],
                        ["archived", "Archived", "Hidden, kept for records"],
                      ] as const).map(([v, t, d]) => (
                        <button key={v} type="button" role="radio" aria-checked={f.status === v} onClick={() => update({ status: v })}
                          className={`rounded-xl px-4 py-3 text-left ring-1 transition focus:outline-none focus-visible:ring-4 focus-visible:ring-marigold-500/40 ${f.status === v ? "bg-ink-900 text-white ring-ink-900" : "bg-white ring-ink-200 hover:ring-ink-400"}`}>
                          <span className="flex items-center gap-2 text-sm font-semibold"><span className={`h-2 w-2 rounded-full ${v === "published" ? "bg-leaf-600" : v === "draft" ? "bg-marigold-500" : "bg-ink-400"}`} />{t}</span>
                          <span className={`mt-0.5 block text-xs ${f.status === v ? "text-white/60" : "text-ink-500"}`}>{d}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                  <Toggle checked={f.featured} onChange={(featured) => update({ featured })} label="Featured product" hint="Shown first in your shop, ahead of newer products." />
                  <Field group label="Categories" hint="A product can be in several.">
                    <Categories all={collections} value={f.collections} onChange={(collections) => update({ collections })} onCreate={addCollection} />
                  </Field>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <Field label="Brand" hint="Optional">
                      <input list="pf-brands" value={f.brand} onChange={(e) => update({ brand: e.target.value })} maxLength={120} placeholder="e.g. Himalayan Foods" className={inputCls()} />
                      <datalist id="pf-brands">{brands.map((b) => <option key={b} value={b} />)}</datalist>
                    </Field>
                    <Field group label="Tags" hint="Press Enter or comma to add">
                      <TagInput value={f.tags} suggestions={tags} onChange={(t) => update({ tags: t })} />
                    </Field>
                  </div>
                </Section>
                <div className="h-4" />
              </div>
            </div>
          </div>
        )}

        {/* footer */}
        {f && (
          <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-ink-200/70 bg-white px-5 py-3.5 sm:px-7">
            <p className="text-sm text-ink-500" aria-live="polite">
              {uploading ? <span className="inline-flex items-center gap-2 text-ink-700"><Spinner />Waiting for photos to finish uploading</span>
                : nErrors ? <span className="font-semibold text-magenta-600">{nErrors} {nErrors === 1 ? "thing needs" : "things need"} fixing</span>
                : dirty ? "Unsaved changes" : editing ? "No changes yet" : ""}
            </p>
            <div className="flex gap-2">
              <Button type="button" variant="ghost" onClick={requestClose} disabled={saving}>Cancel</Button>
              <Button type="submit" variant="accent" busy={saving} disabled={uploading || (editing && !dirty)}>
                {saving ? "Saving…" : editing ? "Save changes" : f.status === "published" ? "Publish product" : "Save product"}
              </Button>
            </div>
          </footer>
        )}

        {confirmClose && (
          <div className="absolute inset-0 z-10 grid place-items-center bg-ink-950/40 p-4" role="alertdialog" aria-modal="true" aria-labelledby="pf-discard">
            <div className="dialog-pop w-full max-w-sm rounded-2xl bg-white p-6 shadow-2xl">
              <h3 id="pf-discard" className="font-display text-lg font-bold">Discard your changes?</h3>
              <p className="mt-1.5 text-sm text-ink-500">You have edits that aren&apos;t saved. Photos you uploaded stay in storage but won&apos;t be added to the product.</p>
              <div className="mt-5 flex justify-end gap-2">
                <Button type="button" variant="ghost" autoFocus onClick={() => setConfirmClose(false)}>Keep editing</Button>
                <Button type="button" variant="danger" onClick={onClose}>Discard</Button>
              </div>
            </div>
          </div>
        )}
      </form>
    </div>,
    document.body,
  );
}

/* ------------------------------------------------------------------ pieces */

const inputCls = (error?: string) =>
  `w-full rounded-xl border bg-white px-3.5 py-2.5 text-sm text-ink-900 transition placeholder:text-ink-300 focus:outline-none focus:ring-4 focus:ring-marigold-500/25 ${error ? "border-magenta-600 focus:border-magenta-600" : "border-ink-200 hover:border-ink-300 focus:border-ink-900"}`;

function Section({ id, title, sub, children }: { id: string; title: string; sub?: string; children: React.ReactNode }) {
  return (
    <section id={`pf-${id}`} className="scroll-mt-4 rounded-2xl bg-white p-5 shadow-[0_1px_2px_rgba(20,24,58,0.04)] ring-1 ring-ink-200/60 sm:p-6">
      <h3 className="font-display text-lg font-bold">{title}</h3>
      {sub && <p className="mt-0.5 text-sm text-ink-500">{sub}</p>}
      <div className="mt-5 space-y-4">{children}</div>
    </section>
  );
}

function Field({ label, hint, error, required, group, children }: { label: string; hint?: React.ReactNode; error?: string; required?: boolean; group?: boolean; children: React.ReactNode }) {
  // `group` for controls made of several buttons: a <label> would forward stray clicks to the first one.
  const Tag = group ? "div" : "label";
  return (
    <Tag className="block text-sm" {...(group ? { role: "group", "aria-label": label } : {})}>
      <span className="mb-1.5 block font-medium text-ink-800">{label}{required && <span className="text-magenta-600"> *</span>}</span>
      {children}
      {error ? <span className="mt-1 block text-xs font-medium text-magenta-600">{error}</span> : hint ? <span className="mt-1 block text-xs text-ink-500">{hint}</span> : null}
    </Tag>
  );
}

function Money({ value, onChange, error, placeholder = "0", label }: { value: string; onChange: (v: string) => void; error?: string; placeholder?: string; label?: string }) {
  return (
    <div className={`flex items-center overflow-hidden rounded-xl border bg-white transition focus-within:ring-4 focus-within:ring-marigold-500/25 ${error ? "border-magenta-600" : "border-ink-200 hover:border-ink-300 focus-within:border-ink-900"}`}>
      <span className="pl-3 text-sm text-ink-400">Rs.</span>
      <input aria-label={label} inputMode="decimal" value={value} onChange={(e) => onChange(e.target.value.replace(/[^\d.]/g, ""))} placeholder={placeholder}
        className="tnum min-w-0 flex-1 px-2 py-2.5 text-sm focus:outline-none" />
    </div>
  );
}

function Toggle({ checked, onChange, label, hint }: { checked: boolean; onChange: (v: boolean) => void; label: string; hint?: string }) {
  return (
    <button type="button" role="switch" aria-checked={checked} onClick={() => onChange(!checked)} className="group flex w-full items-start gap-3 rounded-xl text-left focus:outline-none">
      <span className={`mt-0.5 flex h-6 w-11 shrink-0 items-center rounded-full p-0.5 transition group-focus-visible:ring-4 group-focus-visible:ring-marigold-500/30 ${checked ? "bg-leaf-600" : "bg-ink-200 group-hover:bg-ink-300"}`}>
        <span className={`h-5 w-5 rounded-full bg-white shadow transition ${checked ? "translate-x-5" : ""}`} />
      </span>
      <span><span className="block text-sm font-semibold text-ink-900">{label}</span>{hint && <span className="block text-xs text-ink-500">{hint}</span>}</span>
    </button>
  );
}

function margin(r: Row) {
  const price = num(r.sale) ?? num(r.regular), cost = num(r.cost);
  if (price == null || cost == null || !price || Number.isNaN(price) || Number.isNaN(cost)) return null;
  return Math.round(((price - cost) / price) * 100);
}

function SingleVariant({ row, err, onChange }: { row: Row; err: (k: string) => string | undefined; onChange: (p: Partial<Row>) => void }) {
  const k = row.key;
  const m = margin(row);
  return (
    <>
      <div className="grid gap-4 sm:grid-cols-3">
        <Field label="Regular price" required error={err(`${k}.regular`)}><Money label="Regular price" value={row.regular} onChange={(regular) => onChange({ regular })} error={err(`${k}.regular`)} /></Field>
        <Field label="Sale price" error={err(`${k}.sale`)} hint="Optional. Shows the regular price crossed out."><Money label="Sale price" value={row.sale} onChange={(sale) => onChange({ sale })} error={err(`${k}.sale`)} placeholder="—" /></Field>
        <Field label="Cost price" error={err(`${k}.cost`)} hint={m != null ? `${m}% margin · only you see this` : "Only you see this"}><Money label="Cost price" value={row.cost} onChange={(cost) => onChange({ cost })} error={err(`${k}.cost`)} placeholder="—" /></Field>
      </div>
      <div className="grid gap-4 sm:grid-cols-3">
        <Field label="SKU" required error={err(`${k}.sku`)} hint="Your own stock code. Unique in your shop.">
          <input value={row.sku} onChange={(e) => onChange({ sku: e.target.value.toUpperCase(), skuTouched: true })} maxLength={64} className={`${inputCls(err(`${k}.sku`))} font-mono uppercase`} />
        </Field>
        <Field label="Stock on hand" error={err(`${k}.stock`)} hint={row.reserved ? `${row.reserved} reserved by open orders` : row.track ? undefined : "Not tracked: always available"}>
          <input inputMode="numeric" value={row.stock} disabled={!row.track} onChange={(e) => onChange({ stock: e.target.value.replace(/\D/g, "") })} className={`${inputCls(err(`${k}.stock`))} tnum disabled:bg-ink-50 disabled:text-ink-400`} />
        </Field>
        <div className="sm:pt-7"><Toggle checked={row.track} onChange={(track) => onChange({ track })} label="Track stock" hint="Stops orders when it runs out" /></div>
      </div>
    </>
  );
}

function BulkFill({ rows, onApply }: { rows: Row[]; onApply: (p: Partial<Row>) => void }) {
  const [price, setPrice] = useState("");
  const [stock, setStock] = useState("");
  const total = rows.reduce((a, r) => a + (r.track ? Number(r.stock) || 0 : 0), 0);
  const prices = rows.map((r) => num(r.sale) ?? num(r.regular)).filter((x): x is number => x != null && !Number.isNaN(x));
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-3 gap-3 text-sm">
        <Stat label="Variants" value={rows.length} />
        <Stat label="Price range" value={prices.length ? (Math.min(...prices) === Math.max(...prices) ? formatPrice(Math.min(...prices)) : `${formatPrice(Math.min(...prices))} – ${formatPrice(Math.max(...prices))}`) : "—"} />
        <Stat label="Total stock" value={total} />
      </div>
      <div className="rounded-2xl bg-ink-50 p-4">
        <p className="text-sm font-semibold">Set every variant at once</p>
        <div className="mt-3 flex flex-wrap items-end gap-3">
          <div className="w-40"><Money label="Price for all variants" value={price} onChange={setPrice} placeholder="Price" /></div>
          <Button type="button" variant="ghost" disabled={!price} onClick={() => { onApply({ regular: price, sale: "" }); setPrice(""); }}>Apply price</Button>
          <input aria-label="Stock for all variants" inputMode="numeric" value={stock} onChange={(e) => setStock(e.target.value.replace(/\D/g, ""))} placeholder="Stock" className={`${inputCls()} w-28 tnum`} />
          <Button type="button" variant="ghost" disabled={!stock} onClick={() => { onApply({ stock }); setStock(""); }}>Apply stock</Button>
        </div>
      </div>
    </div>
  );
}

const Stat = ({ label, value }: { label: string; value: React.ReactNode }) => (
  <div className="rounded-xl bg-ink-50 px-3.5 py-3"><p className="text-xs text-ink-500">{label}</p><p className="mt-0.5 truncate font-semibold tnum">{value}</p></div>
);

function Variants({ form, err, errors, generate, setRow, remove, add, single }: {
  form: Form; err: (k: string) => string | undefined; errors: Errors; generate: (o: Opt[]) => void;
  setRow: (key: string, p: Partial<Row>) => void; remove: (key: string) => void; add: () => void; single: () => void;
}) {
  const [opts, setOpts] = useState<Opt[]>(form.options.length ? form.options : [{ name: "Size", values: [] }]);
  const preview = combos(opts).length;
  const changed = JSON.stringify(opts) !== JSON.stringify(form.options);

  return (
    <div className="space-y-5">
      {/* option builder */}
      <div className="rounded-2xl bg-ink-50 p-4 sm:p-5">
        <div className="flex items-center justify-between"><p className="text-sm font-semibold">Options</p>
          {opts.length < 3 && <button type="button" className="text-sm font-semibold text-ink-700 underline underline-offset-2" onClick={() => setOpts([...opts, { name: opts.some((o) => o.name === "Colour") ? "" : "Colour", values: [] }])}>+ Add another option</button>}
        </div>
        <div className="mt-3 space-y-3">
          {opts.map((o, i) => (
            <div key={i} className="grid gap-2 sm:grid-cols-[160px_1fr_auto] sm:items-start">
              <input aria-label={`Option ${i + 1} name`} value={o.name} onChange={(e) => setOpts(opts.map((x, j) => (j === i ? { ...x, name: e.target.value } : x)))} placeholder="Option name" className={inputCls()} />
              <TagInput value={o.values} keepCase onChange={(values) => setOpts(opts.map((x, j) => (j === i ? { ...x, values } : x)))} placeholder={i === 0 ? "Regular, Large, Family Pack" : "Add values"} />
              <button type="button" onClick={() => setOpts(opts.filter((_, j) => j !== i))} className="h-10 rounded-xl px-3 text-sm font-semibold text-ink-500 hover:bg-white hover:text-magenta-600" aria-label={`Remove option ${o.name || i + 1}`}>Remove</button>
            </div>
          ))}
        </div>
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <Button type="button" variant="primary" disabled={!preview || !changed} onClick={() => generate(opts)}>
            {combos(form.options).length ? "Update variants" : "Create variants"}{preview ? ` (${preview})` : ""}
          </Button>
          <p className="text-xs text-ink-500">{preview ? `Makes one variant for each combination. Existing variants keep their SKU, price and stock.` : "Add values to each option, then create the variants."}</p>
        </div>
      </div>

      {errors.variants && <p className="text-sm font-medium text-magenta-600">{errors.variants}</p>}

      {/* variant rows */}
      {form.rows.length > 0 && (
        <div className="overflow-hidden rounded-2xl ring-1 ring-ink-200">
          <div className="hidden grid-cols-[minmax(0,1.3fr)_minmax(0,1.1fr)_100px_100px_84px_36px] gap-2 bg-ink-50 px-3 py-2 text-[11px] font-bold uppercase tracking-wider text-ink-500 lg:grid">
            <span>Variant</span><span>SKU</span><span>Price</span><span>Sale</span><span>Stock</span><span />
          </div>
          <ul className="divide-y divide-ink-100">
            {form.rows.map((r) => {
              const k = r.key;
              const rowErr = [err(`${k}.title`), err(`${k}.sku`), err(`${k}.regular`), err(`${k}.sale`), err(`${k}.stock`)].filter(Boolean)[0];
              return (
                <li key={k} className="bg-white px-3 py-3">
                  <div className="grid grid-cols-2 gap-2 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1.1fr)_100px_100px_84px_36px] lg:items-center">
                    <input aria-label="Variant name" value={r.title} onChange={(e) => setRow(k, { title: e.target.value })} placeholder="e.g. Large" className={`${inputCls(err(`${k}.title`))} col-span-2 font-semibold lg:col-span-1`} />
                    <input aria-label={`SKU for ${r.title}`} value={r.sku} onChange={(e) => setRow(k, { sku: e.target.value.toUpperCase(), skuTouched: true })} placeholder="SKU" className={`${inputCls(err(`${k}.sku`))} col-span-2 font-mono text-xs uppercase lg:col-span-1`} />
                    <Money label={`Price for ${r.title}`} value={r.regular} onChange={(regular) => setRow(k, { regular })} error={err(`${k}.regular`)} />
                    <Money label={`Sale price for ${r.title}`} value={r.sale} onChange={(sale) => setRow(k, { sale })} error={err(`${k}.sale`)} placeholder="—" />
                    <input aria-label={`Stock for ${r.title}`} inputMode="numeric" value={r.track ? r.stock : "∞"} disabled={!r.track} onChange={(e) => setRow(k, { stock: e.target.value.replace(/\D/g, "") })} className={`${inputCls(err(`${k}.stock`))} tnum disabled:bg-ink-50`} />
                    <button type="button" onClick={() => remove(k)} disabled={r.reserved > 0} title={r.reserved > 0 ? `${r.reserved} in open orders, can't remove yet` : `Remove ${r.title}`} aria-label={`Remove ${r.title || "variant"}`}
                      className="grid h-10 w-10 place-items-center justify-self-end rounded-xl text-ink-400 transition hover:bg-magenta-100 hover:text-magenta-600 disabled:opacity-30 lg:w-9">
                      <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M5 7h14M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3" /></svg>
                    </button>
                  </div>
                  <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-ink-500">
                    <label className="inline-flex items-center gap-1.5"><input type="checkbox" className="h-3.5 w-3.5 accent-ink-900" checked={r.track} onChange={(e) => setRow(k, { track: e.target.checked })} />Track stock</label>
                    <label className="inline-flex items-center gap-1.5">Cost
                      <input aria-label={`Cost for ${r.title}`} inputMode="decimal" value={r.cost} onChange={(e) => setRow(k, { cost: e.target.value.replace(/[^\d.]/g, "") })} placeholder="—" className="tnum w-20 rounded-lg border border-ink-200 px-2 py-1 focus:border-ink-900 focus:outline-none" />
                      {margin(r) != null && <span className="text-leaf-600">{margin(r)}% margin</span>}
                    </label>
                    {r.reserved > 0 && <span className="text-marigold-600">{r.reserved} in open orders</span>}
                    {!r.id && <span className="rounded-full bg-leaf-100 px-2 py-0.5 font-semibold text-leaf-600">New</span>}
                    {rowErr && <span className="font-medium text-magenta-600">{rowErr}</span>}
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      )}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Button type="button" variant="ghost" onClick={add}>+ Add a variant</Button>
        {form.rows.length <= 1 && <button type="button" onClick={single} className="text-sm font-semibold text-ink-500 underline underline-offset-2 hover:text-ink-900">Go back to a single version</button>}
      </div>
    </div>
  );
}

function TagInput({ value, onChange, suggestions = [], placeholder = "Add a tag", keepCase }: { value: string[]; onChange: (v: string[]) => void; suggestions?: string[]; placeholder?: string; keepCase?: boolean }) {
  const [draft, setDraft] = useState("");
  const norm = (s: string) => (keepCase ? s.trim() : s.trim().toLowerCase());
  const commit = (raw: string) => {
    const add = raw.split(",").map(norm).filter((t) => t && !value.some((v) => v.toLowerCase() === t.toLowerCase()));
    if (add.length) onChange([...value, ...add]);
    setDraft("");
  };
  const listId = useMemo(() => `tags-${uid()}`, []);
  return (
    <div className="flex min-h-[42px] cursor-text flex-wrap items-center gap-1.5 rounded-xl border border-ink-200 bg-white px-2 py-[5px] transition hover:border-ink-300 focus-within:border-ink-900 focus-within:ring-4 focus-within:ring-marigold-500/25"
      onClick={(e) => (e.currentTarget.querySelector("input") as HTMLInputElement | null)?.focus()}>
      {value.map((t) => (
        <span key={t} className="inline-flex h-7 items-center gap-0.5 rounded-lg bg-ink-100 pl-2.5 pr-1 text-[13px] font-semibold text-ink-800">
          {t}<button type="button" aria-label={`Remove ${t}`} onClick={(e) => { e.stopPropagation(); onChange(value.filter((x) => x !== t)); }}
            className="grid h-5 w-5 place-items-center rounded-md text-ink-400 transition hover:bg-ink-200 hover:text-ink-900 focus:outline-none focus-visible:bg-ink-200">
            <svg viewBox="0 0 20 20" className="h-3 w-3" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden><path d="M6 6l8 8M14 6l-8 8" /></svg></button>
        </span>
      ))}
      <input value={draft} list={suggestions.length ? listId : undefined} placeholder={value.length ? "" : placeholder}
        onChange={(e) => { if (e.target.value.endsWith(",")) commit(e.target.value); else setDraft(e.target.value); }}
        onKeyDown={(e) => {
          if (e.key === "Enter") { e.preventDefault(); commit(draft); }
          else if (e.key === "Backspace" && !draft && value.length) onChange(value.slice(0, -1));
        }}
        onBlur={() => draft && commit(draft)} className="h-7 min-w-[90px] flex-1 bg-transparent px-1.5 text-sm placeholder:text-ink-300 focus:outline-none" />
      {suggestions.length > 0 && <datalist id={listId}>{suggestions.filter((s) => !value.includes(s)).map((s) => <option key={s} value={s} />)}</datalist>}
    </div>
  );
}

function Categories({ all, value, onChange, onCreate }: { all: Collection[] | null; value: string[]; onChange: (v: string[]) => void; onCreate: (title: string) => Promise<void> }) {
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  if (!all) return <div className="flex gap-2"><span className="skel h-8 w-24 !rounded-full" /><span className="skel h-8 w-20 !rounded-full" /></div>;
  async function create() {
    if (!name.trim()) return;
    setBusy(true); setError("");
    try { await onCreate(name.trim()); setName(""); setAdding(false); } catch (e) { setError((e as Error).message); } finally { setBusy(false); }
  }
  return (
    <div>
      <div className="flex flex-wrap gap-2">
        {all.map((c) => {
          const on = value.includes(c.id);
          return (
            <button key={c.id} type="button" aria-pressed={on} onClick={() => onChange(on ? value.filter((x) => x !== c.id) : [...value, c.id])}
              className={`inline-flex h-9 items-center gap-1.5 rounded-full px-3.5 text-sm font-semibold ring-1 transition focus:outline-none focus-visible:ring-4 focus-visible:ring-marigold-500/30 ${on ? "bg-ink-900 text-white ring-ink-900" : "bg-white text-ink-700 ring-ink-200 hover:ring-ink-400"}`}>
              {on && <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M5 12l5 5 9-10" /></svg>}{c.title}
            </button>
          );
        })}
        {adding ? (
          <span className="inline-flex h-9 items-center gap-1 rounded-full border border-ink-900 bg-white pl-3.5 pr-1 ring-4 ring-marigold-500/20">
            <input autoFocus value={name} onChange={(e) => setName(e.target.value)} placeholder="Category name" maxLength={120} aria-label="New category name"
              onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); create(); } if (e.key === "Escape") { e.stopPropagation(); setAdding(false); setName(""); } }}
              className="w-36 bg-transparent text-sm font-medium placeholder:font-normal placeholder:text-ink-300 focus:outline-none" />
            <button type="button" onClick={create} disabled={busy || !name.trim()}
              className="h-7 rounded-full bg-ink-900 px-3 text-xs font-bold text-white transition hover:bg-ink-700 disabled:bg-ink-200 disabled:text-ink-400 focus:outline-none focus-visible:ring-2 focus-visible:ring-marigold-500">{busy ? "Adding…" : "Add"}</button>
            <button type="button" onClick={() => { setAdding(false); setName(""); }} aria-label="Cancel new category"
              className="grid h-7 w-7 place-items-center rounded-full text-ink-400 transition hover:bg-ink-100 hover:text-ink-900 focus:outline-none focus-visible:bg-ink-100">
              <svg viewBox="0 0 20 20" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden><path d="M6 6l8 8M14 6l-8 8" /></svg>
            </button>
          </span>
        ) : (
          <button type="button" onClick={() => setAdding(true)} className="inline-flex h-9 items-center gap-1.5 rounded-full border border-dashed border-ink-300 px-3.5 text-sm font-semibold text-ink-500 transition hover:border-ink-500 hover:text-ink-900 focus:outline-none focus-visible:ring-4 focus-visible:ring-marigold-500/25">
            <svg viewBox="0 0 20 20" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden><path d="M10 4v12M4 10h12" /></svg>New category</button>
        )}
      </div>
      {all.length === 0 && !adding && <p className="mt-2 text-xs text-ink-500">No categories yet. Create one like &ldquo;Snacks&rdquo; or &ldquo;Winter wear&rdquo;.</p>}
      {error && <p className="mt-2 text-xs font-medium text-magenta-600">{error}</p>}
    </div>
  );
}
