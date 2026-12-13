"use client";
import { useRef, useState } from "react";
import { Spinner } from "@/components/ui";
import { call } from "@/lib/client";
import { useConfirm } from "@/components/ConfirmDialog";
import type { PageDoc, PageKind, Section, SectionType } from "@/lib/pages";
import { isCustom } from "@/lib/pages";
import { Preset, presetsFor, replacedBy } from "./presets";
import { SECTIONS } from "./schema";
import SectionIcon from "./SectionIcon";

const BTN = "rounded-lg border border-ink-200 px-3 py-1.5 text-xs font-semibold hover:bg-ink-50 disabled:cursor-not-allowed disabled:opacity-40";
const PRIMARY = "inline-flex items-center gap-2 rounded-lg bg-ink-900 px-3 py-1.5 text-xs font-bold text-white hover:bg-ink-700 disabled:opacity-40";

function Head({ icon, title, about, onClose }: { icon: string; title: string; about: string; onClose?: () => void }) {
  return (
    <div className="flex items-start justify-between gap-3 border-b border-ink-100 p-5">
      <div>
        <p className="flex items-center gap-2 font-semibold text-ink-900"><span aria-hidden>{icon}</span>{title}</p>
        <p className="mt-1 text-xs leading-relaxed text-ink-500">{about}</p>
      </div>
      {onClose && <button onClick={onClose} aria-label={`Close ${title}`} className="rounded-lg px-2 py-1 text-ink-500 hover:bg-ink-100">✕</button>}
    </div>
  );
}

/* ------------------------------------------------------------------ presets */
/** A small sketch of the page: one bar per section, tall for pictures, short for text. */
function Sketch({ sections }: { sections: { type: SectionType }[] }) {
  const h: Partial<Record<SectionType, string>> = { banner: "h-7", products: "h-9", image_text: "h-6", gallery: "h-6", video: "h-6", product_main: "h-9" };
  return (
    <div className="flex flex-col gap-1 rounded-lg bg-ink-50 p-2" aria-hidden>
      {sections.map((s, i) => (
        <div key={i} className={`flex items-center overflow-hidden rounded px-1.5 text-[9px] font-semibold ${s.type === "products" || s.type === "product_main" ? "bg-ink-300 text-ink-800" : "bg-white text-ink-500 ring-1 ring-ink-200"} ${h[s.type] ?? "h-4"}`}>
          <span className="truncate">{SECTIONS[s.type]?.label ?? s.type}</span>
        </div>
      ))}
    </div>
  );
}

export function PresetsPanel({ kind, title, doc, canEdit, onApply, onClose }: {
  kind: PageKind; title: string; doc: PageDoc; canEdit: boolean; onApply: (p: Preset) => void; onClose: () => void;
}) {
  const [asking, setAsking] = useState<string | null>(null);
  const list = presetsFor(kind);
  const replaced = replacedBy(doc);
  return (
    <div>
      <Head icon="🧩" title="Page layouts" about={`Ready-made starting points for the ${title.toLowerCase()}. Pick one, then change anything.`} onClose={onClose} />
      <ul className="space-y-3 p-4">
        {list.map((p) => (
          <li key={p.id} className="rounded-xl border border-ink-200 p-3">
            <p className="text-sm font-bold">{p.name}</p>
            <p className="mt-0.5 text-xs leading-snug text-ink-500">{p.about}</p>
            <div className="mt-2"><Sketch sections={p.sections} /></div>
            {asking === p.id ? (
              <div className="mt-3 rounded-lg bg-marigold-100 p-2.5 text-xs text-ink-800">
                {replaced > 0 ? <>This replaces {replaced} section{replaced === 1 ? "" : "s"} on this page. Your {isCustom(kind) ? "photos and text there" : "products and settings"} stay safe, and <b>Undo</b> (Ctrl+Z) brings the old layout back.</>
                  : <>This adds the sections to this page. <b>Undo</b> (Ctrl+Z) takes them away again.</>}
                <div className="mt-2 flex gap-2">
                  <button className={PRIMARY} onClick={() => { onApply(p); setAsking(null); }}>Use this layout</button>
                  <button className={BTN} onClick={() => setAsking(null)}>Cancel</button>
                </div>
              </div>
            ) : (
              <button disabled={!canEdit} onClick={() => setAsking(p.id)} className={`${BTN} mt-3`}>Use this layout</button>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}

/* ------------------------------------------------------------------ saved sections */
export type Saved = { id: string; name: string; type: SectionType; section: Section; created_at: string };

export function LibraryPanel({ items, error, canEdit, toSave, pageTitle, cannotUse, onSave, onCancelSave, onInsert, onRename, onDelete, onClose }: {
  items: Saved[] | null; error: string; canEdit: boolean; toSave: { name: string; type: SectionType } | null; pageTitle: string;
  cannotUse: (type: SectionType) => string | null;
  onSave: (name: string) => Promise<void>; onCancelSave: () => void;
  onInsert: (s: Saved) => void; onRename: (s: Saved, name: string) => Promise<void>; onDelete: (s: Saved) => Promise<void>; onClose: () => void;
}) {
  const [name, setName] = useState(toSave?.name ?? "");
  const [busy, setBusy] = useState<string | null>(null);
  const [editing, setEditing] = useState<{ id: string; name: string } | null>(null);
  const { ask: askConfirm, dialog: confirmDialog } = useConfirm();
  const [err, setErr] = useState("");
  const run = async (key: string, fn: () => Promise<void>) => { setBusy(key); setErr(""); try { await fn(); } catch (e) { setErr((e as Error).message); } finally { setBusy(null); } };
  return (
    <div>
      {confirmDialog}
      <Head icon="📚" title="Saved sections" about="Sections you built and kept. Add a copy to any page: changing the copy never changes the saved one." onClose={onClose} />
      {toSave && (
        <form onSubmit={(e) => { e.preventDefault(); if (name.trim()) run("save", () => onSave(name.trim())); }} className="border-b border-ink-100 bg-marigold-100/50 p-4">
          <label className="block">
            <span className="mb-1.5 block text-sm font-semibold">Save this {SECTIONS[toSave.type]?.label.toLowerCase()} section as</span>
            <input autoFocus value={name} maxLength={80} onChange={(e) => setName(e.target.value)} placeholder="Name it so you can find it later"
              className="w-full rounded-xl border border-ink-200 bg-white px-3 py-2.5 text-sm focus:border-ink-900 focus:outline-none" />
          </label>
          <div className="mt-3 flex gap-2">
            <button disabled={!name.trim() || busy === "save"} className={PRIMARY}>{busy === "save" && <Spinner />}Save to library</button>
            <button type="button" onClick={onCancelSave} className={BTN}>Cancel</button>
          </div>
        </form>
      )}
      {(err || error) && <p role="alert" className="px-5 pt-4 text-sm text-magenta-600">{err || error}</p>}
      {!items && !error && <div className="flex justify-center p-8"><Spinner className="h-5 w-5" /></div>}
      {items && items.length === 0 && !toSave && (
        <div className="p-5 text-sm text-ink-500">
          <p className="font-semibold text-ink-900">Nothing saved yet</p>
          <p className="mt-1">Select a section you like, then press <b>Save for reuse</b> above its settings. It will show up here.</p>
        </div>
      )}
      <ul className="divide-y divide-ink-100">
        {items?.map((s) => {
          const why = cannotUse(s.type);
          const def = SECTIONS[s.type];
          return (
            <li key={s.id} className="p-4">
              {editing?.id === s.id ? (
                <form onSubmit={(e) => { e.preventDefault(); if (editing.name.trim()) run(s.id, async () => { await onRename(s, editing.name.trim()); setEditing(null); }); }} className="flex gap-2">
                  <input autoFocus value={editing.name} maxLength={80} onChange={(e) => setEditing({ id: s.id, name: e.target.value })} aria-label="Name"
                    className="min-w-0 flex-1 rounded-lg border border-ink-200 px-2.5 py-1.5 text-sm focus:border-ink-900 focus:outline-none" />
                  <button className={PRIMARY} disabled={busy === s.id}>Save</button>
                  <button type="button" className={BTN} onClick={() => setEditing(null)}>Cancel</button>
                </form>
              ) : (
                <p className="flex items-center gap-2 text-sm font-semibold"><SectionIcon type={s.type} className="text-ink-500" /><span className="min-w-0 flex-1 truncate">{s.name}</span>
                  <span className="shrink-0 text-xs font-normal text-ink-400">{def?.label}</span></p>
              )}
              <div className="mt-2 flex flex-wrap items-center gap-1.5">
                <button disabled={!canEdit || !!why} onClick={() => onInsert(s)} className={BTN} title={why ?? undefined}>Add to {pageTitle.toLowerCase()}</button>
                <button disabled={!canEdit} onClick={() => setEditing({ id: s.id, name: s.name })} className={BTN}>Rename</button>
                <button disabled={!canEdit || busy === s.id} onClick={async () => { if (await askConfirm({ title: `Delete "${s.name}"?`, message: "It will be removed from your library. Pages that already use it keep their copy.", confirmLabel: "Delete", danger: true })) run(s.id, () => onDelete(s)); }}
                  className={`${BTN} !text-magenta-600`}>Delete</button>
              </div>
              {why && <p className="mt-1.5 text-xs text-ink-400">{why}</p>}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/* ------------------------------------------------------------------ import and export */
type Preview = { imported: string[]; skipped: { kind: string; reason: string }[]; photos_cleared: number; library_added: number };
const LABEL = (k: string, bundle: { pages: Record<string, { title?: string | null }> }) =>
  k === "layout" ? "Header and footer" : k === "home" ? "Home page" : k === "product" ? "Product page" : k === "collection" ? "Category page" : `Page: ${bundle.pages[k]?.title || k.slice(2)}`;
type Bundle = { format: string; version: number; store?: string; exported_at?: string; pages: Record<string, { title?: string | null; sections?: unknown[] }>; saved_sections?: unknown[] };

export function SharePanel({ storeId, canEdit, storeName, flush, onImported, onClose }: {
  storeId: string; canEdit: boolean; storeName: string; flush: () => Promise<void>; onImported: () => void; onClose: () => void;
}) {
  const file = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState<"" | "export" | "check" | "import">("");
  const [err, setErr] = useState("");
  const [done, setDone] = useState("");
  const [bundle, setBundle] = useState<Bundle | null>(null);
  const [preview, setPreview] = useState<Preview | null>(null);
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [drag, setDrag] = useState(false);

  async function download() {
    setBusy("export"); setErr(""); setDone("");
    try {
      await flush(); // the file holds what is saved, so save pending edits first
      const data = await call<unknown>("/store/pages/export", { storeId });
      const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }));
      const a = document.createElement("a");
      a.href = url; a.download = `${storeName.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "store"}-pages-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 2000);
      setDone("Downloaded. Keep the file as a backup, or import it into another store.");
    } catch (e) { setErr((e as Error).message); } finally { setBusy(""); }
  }

  async function read(f?: File) {
    if (!f) return;
    setErr(""); setDone(""); setPreview(null); setBundle(null);
    if (f.size > 2 * 1024 * 1024) return setErr("That file is too big to be a page export (limit 2 MB).");
    let parsed: Bundle;
    try { parsed = JSON.parse(await f.text()); } catch { return setErr("That file isn't readable. Choose a file exported from the site editor."); }
    if (!parsed || parsed.format !== "kinyo-pages" || typeof parsed.pages !== "object") return setErr("This isn't a file exported from the site editor.");
    setBusy("check");
    try {
      const r = await call<Preview>("/store/pages/import", { method: "POST", storeId, body: { bundle: parsed, dry_run: true } });
      setBundle(parsed); setPreview(r); setPicked(new Set(r.imported));
    } catch (e) { setErr((e as Error).message); } finally { setBusy(""); }
  }

  async function doImport() {
    if (!bundle) return;
    setBusy("import"); setErr("");
    try {
      await flush();
      await call("/store/pages/import", { method: "POST", storeId, body: { bundle, kinds: [...picked], dry_run: false } });
      onImported();
    } catch (e) { setErr((e as Error).message); setBusy(""); }
  }

  const toggle = (k: string) => setPicked((p) => { const n = new Set(p); if (n.has(k)) n.delete(k); else n.add(k); return n; });
  const hasLibrary = !!preview && preview.library_added > 0;
  return (
    <div>
      <Head icon="📦" title="Import and export" about="Take your pages with you: keep a backup, or copy your design into another store." onClose={onClose} />
      <div className="space-y-6 p-5">
        <section>
          <p className="text-sm font-bold">Export</p>
          <p className="mt-1 text-xs leading-relaxed text-ink-500">Saves every page (header and footer, home, product, category and your own pages) and your saved sections to one file.</p>
          <button onClick={download} disabled={busy !== ""} className={`${PRIMARY} mt-3`}>{busy === "export" && <Spinner />}Download file</button>
        </section>

        <section className="border-t border-ink-100 pt-5">
          <p className="text-sm font-bold">Import</p>
          <p className="mt-1 text-xs leading-relaxed text-ink-500">Choose a file you exported before. It goes into your <b>draft</b>, so customers see nothing until you press Publish.</p>
          {!canEdit ? <p className="mt-3 text-xs text-ink-500">Importing needs the Site editor feature and the owner or manager role.</p> : (
            <div onDragOver={(e) => { e.preventDefault(); setDrag(true); }} onDragLeave={() => setDrag(false)}
              onDrop={(e) => { e.preventDefault(); setDrag(false); read(e.dataTransfer.files?.[0]); }}
              className={`mt-3 rounded-xl border-2 border-dashed p-4 text-center transition ${drag ? "border-marigold-500 bg-marigold-100/50" : "border-ink-200"}`}>
              <button type="button" onClick={() => file.current?.click()} disabled={busy !== ""} className={BTN}>{busy === "check" ? "Checking…" : "Choose a file"}</button>
              <p className="mt-2 text-xs text-ink-400">or drop it here</p>
              <input ref={file} type="file" accept="application/json,.json" className="sr-only" tabIndex={-1} aria-hidden onChange={(e) => { read(e.target.files?.[0]); e.target.value = ""; }} />
            </div>
          )}

          {preview && bundle && (
            <div className="mt-4 rounded-xl border border-ink-200 p-3">
              <p className="text-sm font-semibold">{bundle.store ? `From “${bundle.store}”` : "Ready to import"}{bundle.exported_at ? <span className="font-normal text-ink-400"> · {new Date(bundle.exported_at).toLocaleDateString()}</span> : null}</p>
              <p className="mt-1 text-xs text-ink-500">Tick what to bring in. These pages in your draft will be replaced.</p>
              <ul className="mt-2 space-y-1.5">
                {preview.imported.map((k) => (
                  <li key={k}><label className="flex items-center gap-2 text-sm"><input type="checkbox" className="h-4 w-4 accent-ink-900" checked={picked.has(k)} onChange={() => toggle(k)} />{LABEL(k, bundle)}</label></li>
                ))}
                {hasLibrary && <li><label className="flex items-center gap-2 text-sm"><input type="checkbox" className="h-4 w-4 accent-ink-900" checked={picked.has("library")} onChange={() => toggle("library")} />{preview.library_added} saved section{preview.library_added === 1 ? "" : "s"} <span className="text-xs text-ink-400">(added to your library)</span></label></li>}
              </ul>
              {preview.skipped.length > 0 && (
                <div className="mt-3 rounded-lg bg-marigold-100 p-2.5 text-xs text-ink-800">
                  <p className="font-semibold">Left out, because the editor can&apos;t use them:</p>
                  <ul className="mt-1 list-disc pl-4">{preview.skipped.map((s) => <li key={s.kind}>{LABEL(s.kind, bundle)}: {s.reason}</li>)}</ul>
                </div>
              )}
              {preview.photos_cleared > 0 && <p className="mt-3 text-xs text-ink-500">{preview.photos_cleared} photo{preview.photos_cleared === 1 ? "" : "s"} came from another store and can&apos;t be shown here. Those spots will be empty: add your own photos.</p>}
              <div className="mt-3 flex gap-2">
                <button onClick={doImport} disabled={busy !== "" || picked.size === 0} className={PRIMARY}>{busy === "import" && <Spinner />}Import {picked.size || ""}{picked.size ? " selected" : ""}</button>
                <button onClick={() => { setPreview(null); setBundle(null); }} className={BTN}>Cancel</button>
              </div>
            </div>
          )}
        </section>
        {err && <p role="alert" className="text-sm text-magenta-600">{err}</p>}
        {done && <p role="status" className="text-sm text-leaf-600">{done}</p>}
      </div>
    </div>
  );
}
