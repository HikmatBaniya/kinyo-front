"use client";
import { useRef, useState } from "react";
import { mediaUrl } from "@/lib/api";
import { uploadImage } from "@/lib/client";
import { ErrorText } from "./ui";

/** Controlled list of image paths with upload, remove and "make main". */
export default function PhotoManager({ storeId, value, onChange }: { storeId: string; value: string[]; onChange: (v: string[]) => void }) {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(0);
  const [err, setErr] = useState("");

  async function add(files: FileList | null) {
    if (!files?.length) return;
    setErr("");
    const added: string[] = [];
    for (const f of Array.from(files)) {
      setBusy((b) => b + 1);
      try { added.push(await uploadImage(f, storeId)); }
      catch (e) { setErr(`${f.name}: ${(e as Error).message}`); }
      setBusy((b) => b - 1);
    }
    if (added.length) onChange([...value, ...added]);
    if (input.current) input.current.value = "";
  }

  return (
    <div>
      <ul className="flex flex-wrap gap-3">
        {value.map((src, i) => (
          <li key={src} className="group relative h-24 w-24 overflow-hidden rounded-xl border border-ink-200 bg-ink-100">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={mediaUrl(src)} alt={`Photo ${i + 1}`} className="h-full w-full object-cover" />
            {i === 0 && <span className="absolute left-1 top-1 rounded bg-ink-900/85 px-1.5 py-0.5 text-[11px] font-semibold text-white">Main</span>}
            <div className="absolute inset-x-0 bottom-0 flex justify-between bg-ink-900/80 px-1.5 py-1 text-[11px] text-white opacity-0 transition-opacity group-hover:opacity-100 group-focus-within:opacity-100">
              {i > 0 ? <button type="button" onClick={() => onChange([src, ...value.filter((x) => x !== src)])} className="underline">Make main</button> : <span />}
              <button type="button" aria-label="Remove photo" onClick={() => onChange(value.filter((x) => x !== src))} className="underline">Remove</button>
            </div>
          </li>
        ))}
        <li>
          <label className="flex h-24 w-24 cursor-pointer flex-col items-center justify-center gap-1 rounded-xl border-2 border-dashed border-ink-300 text-xs font-medium text-ink-600 hover:border-ink-600 hover:bg-ink-50 focus-within:outline focus-within:outline-2 focus-within:outline-marigold-500">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden><path d="M12 5v14M5 12h14" /></svg>
            {busy ? "Uploading…" : "Add photos"}
            <input ref={input} type="file" accept="image/jpeg,image/png,image/webp" multiple className="sr-only" onChange={(e) => add(e.target.files)} />
          </label>
        </li>
      </ul>
      <p className="mt-2 text-xs text-ink-500">JPEG, PNG or WebP, up to 5 MB each. The first photo is the main one.</p>
      <div className="mt-2"><ErrorText>{err}</ErrorText></div>
    </div>
  );
}
