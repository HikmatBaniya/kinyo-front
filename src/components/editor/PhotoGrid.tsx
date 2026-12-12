"use client";
import { useEffect, useRef, useState } from "react";
import { mediaUrl } from "@/lib/api";
import { uploadImageWithProgress } from "@/lib/client";

const MAX_MB = 5;
const TYPES = ["image/jpeg", "image/png", "image/webp"];
type Upload = { key: string; name: string; preview: string; progress: number; error?: string };
export type Photo = { id: string; url: string | null; caption: string | null };

/** Problems the browser can catch before uploading; the server checks again by decoding the file. */
function check(f: File): string | null {
  if (!TYPES.includes(f.type)) return `${f.name} is not a JPEG, PNG or WebP photo`;
  if (f.size > MAX_MB * 1024 * 1024) return `${f.name} is ${(f.size / 1024 / 1024).toFixed(1)} MB. The limit is ${MAX_MB} MB.`;
  return null;
}

/**
 * Photos of a gallery: pick or drop many at once, watch each one upload, drag tiles to reorder, and click one
 * to give it a caption or link. Uploaded photos are added in the order they were chosen.
 */
export default function PhotoGrid({ photos, max, storeId, disabled, selected, onSelect, onAdd, onMove, onRemove, onReplace, detail }: {
  photos: Photo[]; max: number; storeId: string; disabled: boolean;
  selected: string | null; onSelect: (id: string | null) => void;
  onAdd: (urls: string[]) => void; onMove: (from: number, to: number) => void; onRemove: (id: string) => void; onReplace: (id: string, url: string) => void;
  detail: (id: string) => React.ReactNode;
}) {
  const [uploads, setUploads] = useState<Upload[]>([]);
  const [notes, setNotes] = useState<string[]>([]);
  const [over, setOver] = useState(false);
  const [dragging, setDragging] = useState<number | null>(null);
  const [target, setTarget] = useState<number | null>(null);
  const [replacing, setReplacing] = useState(false);
  const picker = useRef<HTMLInputElement>(null);
  const replacer = useRef<HTMLInputElement>(null);
  const live = useRef(true);
  useEffect(() => { live.current = true; return () => { live.current = false; }; }, []); // set again on mount: strict mode mounts twice

  const active = uploads.filter((u) => !u.error).length;
  const room = max - photos.length - active;
  const full = room <= 0;

  function start(files: File[]) {
    if (disabled) return;
    const problems: string[] = [];
    const ok: File[] = [];
    for (const f of files) {
      const p = check(f);
      if (p) problems.push(p);
      else if (ok.length >= room) problems.push(`A gallery holds ${max} photos, so ${f.name} was skipped`);
      else ok.push(f);
    }
    setNotes(problems);
    if (!ok.length) return;
    // Photos are added in the order they were chosen, even when a small one finishes before a big one.
    const results: ({ url: string } | { failed: true } | undefined)[] = ok.map(() => undefined);
    let next = 0;
    const flush = () => {
      const urls: string[] = [];
      while (next < results.length && results[next]) { const r = results[next]!; if ("url" in r) urls.push(r.url); next++; }
      if (urls.length) onAdd(urls);
    };
    ok.forEach((f, i) => {
      const u: Upload = { key: `${Date.now()}-${i}-${Math.random()}`, name: f.name, preview: URL.createObjectURL(f), progress: 0 };
      setUploads((l) => [...l, u]);
      const patch = (x: Partial<Upload>) => live.current && setUploads((l) => l.map((y) => (y.key === u.key ? { ...y, ...x } : y)));
      uploadImageWithProgress(f, storeId, (progress) => patch({ progress }))
        .then((url) => { results[i] = { url }; flush(); if (live.current) setUploads((l) => l.filter((y) => y.key !== u.key)); URL.revokeObjectURL(u.preview); })
        .catch((e: Error) => { results[i] = { failed: true }; flush(); patch({ error: e.message || "Upload failed" }); });
    });
  }

  async function replace(f?: File) {
    if (!f || !selected) return;
    const p = check(f);
    if (p) return setNotes([p]);
    setReplacing(true); setNotes([]);
    try { onReplace(selected, await uploadImageWithProgress(f, storeId, () => {})); } catch (e) { setNotes([(e as Error).message]); } finally { setReplacing(false); }
  }

  const fileDrag = (e: React.DragEvent) => e.dataTransfer.types.includes("Files");
  const sel = photos.findIndex((p) => p.id === selected);
  const tile = "relative aspect-square overflow-hidden rounded-lg bg-ink-100 ring-1 ring-ink-200";

  return (
    <div
      onDragOver={(e) => { if (!disabled && fileDrag(e)) { e.preventDefault(); setOver(true); } }}
      onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node)) setOver(false); }}
      onDrop={(e) => { if (!disabled && fileDrag(e)) { e.preventDefault(); setOver(false); start(Array.from(e.dataTransfer.files)); } }}
      className={`relative rounded-xl transition ${over ? "ring-2 ring-marigold-500 ring-offset-4" : ""}`}>
      {photos.length === 0 && uploads.length === 0 ? (
        <button type="button" disabled={disabled} onClick={() => picker.current?.click()}
          className={`flex w-full flex-col items-center rounded-xl border-2 border-dashed px-4 py-8 text-center transition disabled:opacity-50 ${over ? "border-marigold-500 bg-marigold-100/50" : "border-ink-200 bg-ink-50/50 hover:border-ink-400 hover:bg-ink-50"}`}>
          <svg viewBox="0 0 24 24" className="h-8 w-8 text-ink-500" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden><rect x="3" y="4" width="18" height="16" rx="3" /><circle cx="9" cy="10" r="2" /><path d="M21 16l-5-5-9 9" /></svg>
          <span className="mt-3 text-sm font-semibold">Add photos</span>
          <span className="mt-1 text-xs text-ink-500">Choose as many as you like, or drop them here</span>
          <span className="mt-2 text-[11px] text-ink-400">JPEG, PNG or WebP · up to {MAX_MB} MB each · {max} photos at most</span>
        </button>
      ) : (
        <>
          <ul className="grid grid-cols-3 gap-2">
            {photos.map((p, i) => (
              <li key={p.id} draggable={!disabled}
                onDragStart={(e) => { setDragging(i); e.dataTransfer.effectAllowed = "move"; e.dataTransfer.setData("text/plain", p.id); }}
                onDragOver={(e) => { if (dragging !== null) { e.preventDefault(); setTarget(i); } }}
                onDrop={(e) => { if (dragging !== null) { e.preventDefault(); e.stopPropagation(); if (dragging !== i) onMove(dragging, i); } setDragging(null); setTarget(null); }}
                onDragEnd={() => { setDragging(null); setTarget(null); }}
                className={`${tile} cursor-grab transition active:cursor-grabbing ${dragging === i ? "scale-95 opacity-40" : ""} ${target === i && dragging !== i ? "!ring-2 ring-marigold-500" : ""} ${selected === p.id ? "!ring-2 !ring-ink-900" : ""}`}>
                {p.url
                  // eslint-disable-next-line @next/next/no-img-element
                  ? <img src={mediaUrl(p.url)} alt={p.caption ?? `Photo ${i + 1}`} draggable={false} className="h-full w-full object-cover" />
                  : <span className="grid h-full place-items-center text-[11px] text-ink-400">No photo</span>}
                <button type="button" onClick={() => onSelect(selected === p.id ? null : p.id)} aria-label={`Photo ${i + 1}${p.caption ? `: ${p.caption}` : ""}`} aria-pressed={selected === p.id} className="absolute inset-0" />
                <span className="pointer-events-none absolute left-1 top-1 grid h-5 min-w-5 place-items-center rounded-full bg-ink-900/80 px-1 text-[10px] font-bold text-white">{i + 1}</span>
              </li>
            ))}
            {uploads.map((u) => (
              <li key={u.key} className={tile}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={u.preview} alt="" className={`h-full w-full object-cover ${u.error ? "opacity-30 grayscale" : "opacity-60"}`} />
                {u.error ? (
                  <div className="absolute inset-0 flex flex-col items-center justify-center gap-1 bg-magenta-100/85 p-1.5 text-center">
                    <p className="line-clamp-3 text-[10px] font-semibold leading-tight text-magenta-600">{u.error}</p>
                    <button type="button" onClick={() => setUploads((l) => l.filter((y) => y.key !== u.key))} className="rounded-full bg-white px-2 py-0.5 text-[10px] font-bold shadow-sm">Dismiss</button>
                  </div>
                ) : (
                  <div className="absolute inset-x-1.5 bottom-1.5">
                    <p className="mb-0.5 text-[10px] font-semibold">{u.progress >= 1 ? "Processing…" : `${Math.round(u.progress * 100)}%`}</p>
                    <div className="h-1 overflow-hidden rounded-full bg-white/80"><div className="h-full rounded-full bg-marigold-500 transition-[width]" style={{ width: `${Math.max(8, u.progress * 100)}%` }} /></div>
                  </div>
                )}
              </li>
            ))}
            {!full && !disabled && (
              <li>
                <button type="button" onClick={() => picker.current?.click()}
                  className={`flex aspect-square w-full flex-col items-center justify-center gap-1 rounded-lg border-2 border-dashed text-[11px] font-semibold transition ${over ? "border-marigold-500 bg-marigold-100/50 text-ink-900" : "border-ink-200 text-ink-500 hover:border-ink-400 hover:text-ink-900"}`}>
                  <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden><path d="M12 5v14M5 12h14" /></svg>
                  Add photos
                </button>
              </li>
            )}
          </ul>
          <p className="mt-2 flex items-baseline justify-between text-xs text-ink-500">
            <span>{photos.length} of {max}{active > 0 ? ` · uploading ${active}` : ""}</span>
            {photos.length > 1 && <span className="text-ink-400">Drag to reorder</span>}
          </p>
        </>
      )}

      {notes.length > 0 && (
        <div role="alert" className="mt-2 rounded-lg bg-magenta-100 px-3 py-2 text-xs text-magenta-600">
          <div className="flex items-start justify-between gap-3">
            <ul className="space-y-0.5">{notes.map((n, i) => <li key={`${i}-${n}`}>{n}</li>)}</ul>
            <button type="button" onClick={() => setNotes([])} className="font-bold underline">Dismiss</button>
          </div>
        </div>
      )}

      {sel >= 0 && (
        <div className="mt-3 rounded-xl border border-ink-200 bg-ink-50/60 p-3">
          <div className="flex items-center justify-between gap-2">
            <p className="text-sm font-bold">Photo {sel + 1}</p>
            <button type="button" onClick={() => onSelect(null)} aria-label="Close photo details" className="rounded px-1.5 text-ink-500 hover:bg-ink-100">✕</button>
          </div>
          {photos[sel].url && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={mediaUrl(photos[sel].url!)} alt="" className="mt-2 max-h-40 w-full rounded-lg object-contain bg-white ring-1 ring-ink-200" />
          )}
          <div className="mt-3 space-y-4">{detail(photos[sel].id)}</div>
          <fieldset disabled={disabled} className="mt-3 flex flex-wrap gap-1.5 disabled:opacity-60">
            <button type="button" disabled={sel === 0} onClick={() => onMove(sel, sel - 1)} className="rounded-lg border border-ink-200 bg-white px-2.5 py-1.5 text-xs font-semibold hover:bg-ink-50 disabled:opacity-35">← Earlier</button>
            <button type="button" disabled={sel === photos.length - 1} onClick={() => onMove(sel, sel + 1)} className="rounded-lg border border-ink-200 bg-white px-2.5 py-1.5 text-xs font-semibold hover:bg-ink-50 disabled:opacity-35">Later →</button>
            <button type="button" disabled={replacing} onClick={() => replacer.current?.click()} className="rounded-lg border border-ink-200 bg-white px-2.5 py-1.5 text-xs font-semibold hover:bg-ink-50">{replacing ? "Uploading…" : "Replace"}</button>
            <button type="button" onClick={() => { onRemove(photos[sel].id); onSelect(null); }} className="ml-auto rounded-lg px-2.5 py-1.5 text-xs font-semibold text-magenta-600 hover:bg-magenta-600/10">Remove</button>
          </fieldset>
        </div>
      )}

      {over && <div className="pointer-events-none absolute inset-0 grid place-items-center rounded-xl bg-marigold-100/70 text-sm font-bold backdrop-blur-[1px]">Drop to upload</div>}
      <input ref={picker} type="file" accept={TYPES.join(",")} multiple className="sr-only" tabIndex={-1} aria-hidden onChange={(e) => { start(Array.from(e.target.files ?? [])); e.target.value = ""; }} />
      <input ref={replacer} type="file" accept={TYPES.join(",")} className="sr-only" tabIndex={-1} aria-hidden onChange={(e) => { replace(e.target.files?.[0]); e.target.value = ""; }} />
    </div>
  );
}
