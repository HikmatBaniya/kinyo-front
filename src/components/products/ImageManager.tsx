"use client";
import { useEffect, useRef, useState } from "react";
import { mediaUrl } from "@/lib/api";
import { uploadImageWithProgress } from "@/lib/client";
import Lightbox from "./Lightbox";

export const MAX_IMAGES = 12;
const MAX_MB = 5;
const TYPES = ["image/jpeg", "image/png", "image/webp"];

type Upload = { key: string; name: string; preview: string; progress: number; error?: string; replaces?: string };

/** Problems the browser can catch before uploading; the API checks again by decoding the file. */
function validate(f: File): string | null {
  if (!TYPES.includes(f.type)) return `${f.name} is not a JPEG, PNG or WebP photo`;
  if (f.size > MAX_MB * 1024 * 1024) return `${f.name} is ${(f.size / 1024 / 1024).toFixed(1)} MB. The limit is ${MAX_MB} MB.`;
  return null;
}

/**
 * The product gallery. `value` holds uploaded photo paths in display order; the first one is the main photo.
 * Drop files anywhere on it, drag tiles to reorder, and use each tile's buttons to make main, replace or remove.
 */
export default function ImageManager({ storeId, value, onChange, onBusy, title }: {
  storeId: string; value: string[]; onChange: (v: string[]) => void; onBusy?: (busy: boolean) => void; title: string;
}) {
  const [uploads, setUploads] = useState<Upload[]>([]);
  const [notes, setNotes] = useState<string[]>([]);
  const [dragOver, setDragOver] = useState(false);
  const [dragging, setDragging] = useState<number | null>(null);
  const [target, setTarget] = useState<number | null>(null);
  const [viewing, setViewing] = useState<number | null>(null);
  const picker = useRef<HTMLInputElement>(null);
  const replacer = useRef<HTMLInputElement>(null);
  const replacing = useRef<string | null>(null);
  // Uploads finish out of order and after re-renders, so always merge into the latest list.
  const latest = useRef(value);
  useEffect(() => { latest.current = value; }, [value]);

  const active = uploads.filter((u) => !u.error).length;
  useEffect(() => { onBusy?.(active > 0); }, [active, onBusy]);
  useEffect(() => () => uploads.forEach((u) => URL.revokeObjectURL(u.preview)), []); // eslint-disable-line react-hooks/exhaustive-deps

  function start(files: File[], replaces?: string) {
    const problems: string[] = [];
    const room = MAX_IMAGES - value.length - active + (replaces ? 1 : 0);
    const ok: File[] = [];
    for (const f of files) {
      const p = validate(f);
      if (p) problems.push(p);
      else if (ok.length >= room) { problems.push(`Only ${MAX_IMAGES} photos per product, so ${f.name} was skipped`); }
      else ok.push(f);
    }
    setNotes(problems);
    for (const f of ok) {
      const u: Upload = { key: `${Date.now()}-${Math.random()}`, name: f.name, preview: URL.createObjectURL(f), progress: 0, replaces };
      setUploads((list) => [...list, u]);
      const patch = (x: Partial<Upload>) => setUploads((list) => list.map((y) => (y.key === u.key ? { ...y, ...x } : y)));
      uploadImageWithProgress(f, storeId, (progress) => patch({ progress }))
        .then((url) => {
          const cur = latest.current;
          const next = replaces && cur.includes(replaces) ? cur.map((x) => (x === replaces ? url : x)) : [...cur, url];
          latest.current = next;
          onChange(next);
          setUploads((list) => list.filter((y) => y.key !== u.key));
          URL.revokeObjectURL(u.preview);
        })
        .catch((e: Error) => patch({ error: e.message || "Upload failed" }));
    }
  }

  function move(from: number, to: number) {
    if (from === to || to < 0 || to >= value.length) return;
    const next = [...value];
    const [x] = next.splice(from, 1);
    next.splice(to, 0, x);
    onChange(next);
  }

  const fileDrag = (e: React.DragEvent) => e.dataTransfer.types.includes("Files");
  const full = value.length + active >= MAX_IMAGES;

  return (
    <div
      onDragOver={(e) => { if (fileDrag(e)) { e.preventDefault(); setDragOver(true); } }}
      onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node)) setDragOver(false); }}
      onDrop={(e) => { if (fileDrag(e)) { e.preventDefault(); setDragOver(false); start(Array.from(e.dataTransfer.files)); } }}
      className={`relative rounded-2xl transition ${dragOver ? "ring-2 ring-marigold-500 ring-offset-4" : ""}`}
    >
      {value.length === 0 && uploads.length === 0 ? (
        <button type="button" onClick={() => picker.current?.click()}
          className={`flex w-full flex-col items-center justify-center rounded-2xl border-2 border-dashed px-6 py-10 text-center transition ${dragOver ? "border-marigold-500 bg-marigold-100/50" : "border-ink-200 bg-ink-50/50 hover:border-ink-400 hover:bg-ink-50"}`}>
          <span className="grid h-14 w-14 place-items-center rounded-2xl bg-white text-ink-700 shadow-sm ring-1 ring-ink-200">
            <svg viewBox="0 0 24 24" className="h-7 w-7" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden><rect x="3" y="4" width="18" height="16" rx="3" /><circle cx="9" cy="10" r="2" /><path d="M21 16l-5-5-9 9" /></svg>
          </span>
          <span className="mt-4 font-semibold text-ink-900">Drop photos here, or <span className="text-marigold-600 underline underline-offset-2">browse</span></span>
          <span className="mt-1 text-sm text-ink-500">Add up to {MAX_IMAGES}. Products with 3 or more photos sell better.</span>
          <span className="mt-3 text-xs text-ink-400">JPEG, PNG or WebP · up to {MAX_MB} MB each · square photos look best</span>
        </button>
      ) : (
        <>
          <ul className="grid grid-cols-3 gap-3 sm:grid-cols-4">
            {value.map((src, i) => (
              <li key={src}
                draggable
                onDragStart={(e) => { setDragging(i); e.dataTransfer.effectAllowed = "move"; e.dataTransfer.setData("text/plain", String(i)); }}
                onDragOver={(e) => { if (dragging !== null) { e.preventDefault(); setTarget(i); } }}
                onDrop={(e) => { if (dragging !== null) { e.preventDefault(); e.stopPropagation(); move(dragging, i); } setDragging(null); setTarget(null); }}
                onDragEnd={() => { setDragging(null); setTarget(null); }}
                className={`group relative aspect-square cursor-grab overflow-hidden rounded-xl bg-ink-100 ring-1 transition active:cursor-grabbing ${i === 0 ? "col-span-2 row-span-2 ring-ink-900/10" : "ring-ink-200"} ${dragging === i ? "scale-95 opacity-40" : ""} ${target === i && dragging !== i ? "ring-2 ring-marigold-500" : ""}`}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={mediaUrl(src)} alt={`Photo ${i + 1}`} draggable={false} className="h-full w-full object-cover" />
                {i === 0 && <span className="absolute left-2 top-2 rounded-full bg-ink-900/85 px-2.5 py-1 text-[11px] font-bold uppercase tracking-wide text-white backdrop-blur">Main photo</span>}
                <button type="button" onClick={() => setViewing(i)} className="absolute inset-0" aria-label={`View photo ${i + 1}`} />
                <div className="pointer-events-none absolute inset-x-0 bottom-0 flex flex-wrap items-center justify-end gap-1 bg-gradient-to-t from-ink-950/80 to-transparent p-1.5 pt-6 opacity-0 transition group-hover:opacity-100 group-focus-within:opacity-100 [@media(hover:none)]:opacity-100">
                  {i > 0 && <Tool label="Make main photo" onClick={() => move(i, 0)} d="M12 3l2.6 5.6 6.1.7-4.5 4.2 1.2 6L12 16.6 6.6 19.5l1.2-6L3.3 9.3l6.1-.7z" />}
                  <Tool label="Move earlier" onClick={() => move(i, i - 1)} d="M15 5l-7 7 7 7" disabled={i === 0} className="hidden sm:grid" />
                  <Tool label="Move later" onClick={() => move(i, i + 1)} d="M9 5l7 7-7 7" disabled={i === value.length - 1} className="hidden sm:grid" />
                  <Tool label="Replace photo" onClick={() => { replacing.current = src; replacer.current?.click(); }} d="M4 4v6h6M20 20v-6h-6M5.5 15a7 7 0 0011.9 2.5L20 14M4 10l2.6-3.5A7 7 0 0118.5 9" />
                  <Tool label="Remove photo" onClick={() => onChange(value.filter((x) => x !== src))} d="M5 7h14M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3" danger />
                </div>
              </li>
            ))}
            {uploads.map((u) => (
              <li key={u.key} className="relative aspect-square overflow-hidden rounded-xl bg-ink-100 ring-1 ring-ink-200">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={u.preview} alt="" className={`h-full w-full object-cover ${u.error ? "opacity-30 grayscale" : "opacity-60"}`} />
                {u.error ? (
                  <div className="absolute inset-0 flex flex-col items-center justify-center gap-1.5 bg-magenta-100/80 p-2 text-center">
                    <p className="line-clamp-3 text-[11px] font-semibold leading-tight text-magenta-600">{u.error}</p>
                    <button type="button" onClick={() => setUploads((l) => l.filter((y) => y.key !== u.key))} className="rounded-full bg-white px-2.5 py-1 text-[11px] font-bold text-ink-800 shadow-sm">Dismiss</button>
                  </div>
                ) : (
                  <div className="absolute inset-x-2 bottom-2">
                    <p className="mb-1 truncate text-[11px] font-semibold text-ink-900">{u.progress >= 1 ? "Processing…" : `${Math.round(u.progress * 100)}%`}</p>
                    <div className="h-1.5 overflow-hidden rounded-full bg-white/80"><div className="h-full rounded-full bg-marigold-500 transition-[width]" style={{ width: `${Math.max(6, u.progress * 100)}%` }} /></div>
                  </div>
                )}
              </li>
            ))}
            {!full && (
              <li>
                <button type="button" onClick={() => picker.current?.click()}
                  className={`flex aspect-square w-full flex-col items-center justify-center gap-1.5 rounded-xl border-2 border-dashed text-xs font-semibold transition ${dragOver ? "border-marigold-500 bg-marigold-100/50 text-ink-900" : "border-ink-200 text-ink-500 hover:border-ink-400 hover:text-ink-900"}`}>
                  <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden><path d="M12 5v14M5 12h14" /></svg>
                  Add photos
                </button>
              </li>
            )}
          </ul>
          <p className="mt-3 text-xs text-ink-500">
            {value.length} of {MAX_IMAGES} · Drag photos to change the order. The main photo shows in your shop and in search.
          </p>
        </>
      )}

      {notes.length > 0 && (
        <div role="alert" className="mt-3 rounded-xl bg-magenta-100 px-3.5 py-2.5 text-sm text-magenta-600">
          <div className="flex items-start justify-between gap-3">
            <ul className="space-y-0.5">{notes.map((n) => <li key={n}>{n}</li>)}</ul>
            <button type="button" onClick={() => setNotes([])} className="text-xs font-bold underline">Dismiss</button>
          </div>
        </div>
      )}

      {dragOver && <div className="pointer-events-none absolute inset-0 grid place-items-center rounded-2xl bg-marigold-100/70 text-sm font-bold text-ink-900 backdrop-blur-[1px]">Drop to upload</div>}

      <input ref={picker} type="file" accept={TYPES.join(",")} multiple className="sr-only" tabIndex={-1} aria-hidden
        onChange={(e) => { start(Array.from(e.target.files ?? [])); e.target.value = ""; }} />
      <input ref={replacer} type="file" accept={TYPES.join(",")} className="sr-only" tabIndex={-1} aria-hidden
        onChange={(e) => { const f = e.target.files?.[0]; if (f && replacing.current) start([f], replacing.current); e.target.value = ""; replacing.current = null; }} />

      {viewing !== null && value.length > 0 && <Lightbox images={value} start={viewing} title={title || "Product"} onClose={() => setViewing(null)} />}
    </div>
  );
}

function Tool({ label, onClick, d, danger, disabled, className = "grid" }: { label: string; onClick: () => void; d: string; danger?: boolean; disabled?: boolean; className?: string }) {
  return (
    <button type="button" title={label} aria-label={label} disabled={disabled} onClick={(e) => { e.stopPropagation(); onClick(); }}
      className={`pointer-events-auto relative z-10 h-8 w-8 place-items-center rounded-full bg-white/95 text-ink-800 shadow transition hover:scale-105 disabled:opacity-30 ${danger ? "hover:bg-magenta-600 hover:text-white" : "hover:bg-white"} ${className}`}>
      <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d={d} /></svg>
    </button>
  );
}
