"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { mediaUrl } from "@/lib/api";

const ZOOM = 2.5;

/** Full-screen photo viewer: arrows / swipe to move, click or Z to zoom (the zoomed photo follows the pointer), Esc to close. */
export default function Lightbox({ images, start = 0, title, onClose }: { images: string[]; start?: number; title: string; onClose: () => void }) {
  const [i, setI] = useState(Math.min(start, images.length - 1));
  const [zoom, setZoom] = useState(false);
  const [origin, setOrigin] = useState("50% 50%");
  const [loaded, setLoaded] = useState<Record<string, boolean>>({});
  const touch = useRef<number | null>(null);
  const closeBtn = useRef<HTMLButtonElement>(null);
  const n = images.length;

  const zoomRef = useRef(zoom);
  useEffect(() => { zoomRef.current = zoom; }, [zoom]);

  const go = useCallback((d: number) => { setZoom(false); setI((x) => (x + d + n) % n); }, [n]);

  useEffect(() => {
    const prev = document.activeElement as HTMLElement | null;
    closeBtn.current?.focus();
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") { e.stopPropagation(); if (zoomRef.current) setZoom(false); else onClose(); }
      else if (e.key === "ArrowRight") go(1);
      else if (e.key === "ArrowLeft") go(-1);
      else if (e.key.toLowerCase() === "z") setZoom((z) => !z);
    };
    window.addEventListener("keydown", key, true);
    return () => { window.removeEventListener("keydown", key, true); document.body.style.overflow = overflow; prev?.focus(); };
  }, [go, onClose]);

  // Preload neighbours so next/previous feel instant.
  useEffect(() => {
    for (const d of [1, -1]) { const img = new Image(); img.src = mediaUrl(images[(i + d + n) % n]); }
  }, [i, images, n]);

  function point(e: React.PointerEvent<HTMLDivElement>) {
    const r = e.currentTarget.getBoundingClientRect();
    setOrigin(`${((e.clientX - r.left) / r.width) * 100}% ${((e.clientY - r.top) / r.height) * 100}%`);
  }

  if (typeof document === "undefined" || !n) return null;
  const src = images[i];

  return createPortal(
    <div role="dialog" aria-modal="true" aria-label={`${title}: photo ${i + 1} of ${n}`} className="dialog-fade fixed inset-0 z-[120] flex flex-col bg-ink-950/95 text-white backdrop-blur-sm">
      <div className="flex items-center justify-between gap-4 px-4 py-3 sm:px-6">
        <div className="min-w-0">
          <p className="truncate font-semibold">{title}</p>
          <p className="text-xs text-white/50 tnum">{i + 1} / {n}{i === 0 ? " · Main photo" : ""}</p>
        </div>
        <div className="flex items-center gap-1">
          <button type="button" onClick={() => setZoom((z) => !z)} aria-pressed={zoom} title="Zoom (Z)"
            className="grid h-10 w-10 place-items-center rounded-full text-white/80 transition hover:bg-white/10 hover:text-white">
            <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden><circle cx="11" cy="11" r="7" /><path d="M21 21l-5-5" />{!zoom && <path d="M11 8v6" />}<path d="M8 11h6" /></svg>
            <span className="sr-only">{zoom ? "Zoom out" : "Zoom in"}</span>
          </button>
          <a href={mediaUrl(src)} target="_blank" rel="noreferrer" title="Open original"
            className="grid h-10 w-10 place-items-center rounded-full text-white/80 transition hover:bg-white/10 hover:text-white">
            <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M14 4h6v6M20 4l-8 8M18 14v5a1 1 0 01-1 1H5a1 1 0 01-1-1V7a1 1 0 011-1h5" /></svg>
            <span className="sr-only">Open original in a new tab</span>
          </a>
          <button ref={closeBtn} type="button" onClick={onClose} title="Close (Esc)"
            className="grid h-10 w-10 place-items-center rounded-full text-white/80 transition hover:bg-white/10 hover:text-white">
            <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden><path d="M6 6l12 12M18 6L6 18" /></svg>
            <span className="sr-only">Close</span>
          </button>
        </div>
      </div>

      <div className="relative flex min-h-0 flex-1 items-center justify-center px-3 sm:px-16"
        onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
        onTouchStart={(e) => { touch.current = e.touches[0].clientX; }}
        onTouchEnd={(e) => { if (touch.current == null || zoom) return; const dx = e.changedTouches[0].clientX - touch.current; if (Math.abs(dx) > 50) go(dx < 0 ? 1 : -1); touch.current = null; }}>
        <div className={`relative max-h-full max-w-full overflow-hidden rounded-xl ${zoom ? "cursor-zoom-out" : "cursor-zoom-in"}`}
          onPointerMove={zoom ? point : undefined}
          onClick={(e) => { point(e as unknown as React.PointerEvent<HTMLDivElement>); setZoom((z) => !z); }}>
          {!loaded[src] && <div className="absolute inset-0 grid place-items-center"><span className="h-8 w-8 animate-spin rounded-full border-2 border-white/20 border-t-white" /></div>}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img key={src} src={mediaUrl(src)} alt={`${title}, photo ${i + 1}`} draggable={false}
            onLoad={() => setLoaded((l) => ({ ...l, [src]: true }))}
            style={{ transform: zoom ? `scale(${ZOOM})` : undefined, transformOrigin: origin }}
            className={`block max-h-[calc(100svh-180px)] max-w-full select-none object-contain transition-[transform,opacity] duration-200 ${loaded[src] ? "opacity-100" : "opacity-0"}`} />
        </div>
        {n > 1 && (<>
          <button type="button" onClick={() => go(-1)} className="absolute left-2 top-1/2 grid h-12 w-12 -translate-y-1/2 place-items-center rounded-full bg-white/10 text-white backdrop-blur transition hover:bg-white/20 sm:left-4" aria-label="Previous photo">
            <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M15 5l-7 7 7 7" /></svg>
          </button>
          <button type="button" onClick={() => go(1)} className="absolute right-2 top-1/2 grid h-12 w-12 -translate-y-1/2 place-items-center rounded-full bg-white/10 text-white backdrop-blur transition hover:bg-white/20 sm:right-4" aria-label="Next photo">
            <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M9 5l7 7-7 7" /></svg>
          </button>
        </>)}
      </div>

      {n > 1 && (
        <ul className="flex justify-center gap-2 overflow-x-auto px-4 py-4">
          {images.map((s, k) => (
            <li key={s}>
              <button type="button" onClick={() => { setZoom(false); setI(k); }} aria-label={`Photo ${k + 1}`} aria-current={k === i}
                className={`block h-14 w-14 overflow-hidden rounded-lg ring-2 transition ${k === i ? "ring-marigold-400" : "opacity-50 ring-transparent hover:opacity-100"}`}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={mediaUrl(s)} alt="" className="h-full w-full object-cover" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>,
    document.body,
  );
}
