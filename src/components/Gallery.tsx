"use client";
import { useRef, useState } from "react";
import { mediaUrl, optimizedMediaSrcSet } from "@/lib/api";
import { Placeholder } from "./ui";

/** Phones: edge-to-edge photos you swipe through, with dots. Larger screens: one photo and thumbnails. */
export default function Gallery({ images, title }: { images: string[]; title: string }) {
  const [i, setI] = useState(0);
  const strip = useRef<HTMLUListElement>(null);
  const onScroll = () => {
    const el = strip.current;
    if (el) setI(Math.round(el.scrollLeft / el.clientWidth));
  };
  const go = (n: number) => {
    setI(n);
    const el = strip.current;
    if (el && el.offsetParent) el.scrollTo({ left: n * el.clientWidth, behavior: "smooth" });
  };
  const big = (src: string, n: number) => (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={mediaUrl(src)} srcSet={optimizedMediaSrcSet(src)} sizes="(max-width: 768px) 100vw, 50vw" alt={n === 0 ? title : `${title}, photo ${n + 1}`} loading={n === 0 ? "eager" : "lazy"} fetchPriority={n === 0 ? "high" : "auto"} decoding="async" className="h-full w-full object-cover" />
  );
  return (
    <div>
      {/* phone */}
      <div className="relative -mx-4 md:hidden">
        {images.length ? (
          <ul ref={strip} onScroll={onScroll} className="sf-snap flex aspect-[4/5] overflow-x-auto bg-ink-100" aria-label="Product photos">
            {images.map((src, n) => <li key={src} className="h-full w-full shrink-0">{big(src, n)}</li>)}
          </ul>
        ) : <div className="aspect-[4/5] bg-ink-100"><Placeholder text={title} /></div>}
        {images.length > 1 && (
          <>
            <div className="absolute inset-x-0 bottom-3 flex justify-center gap-1.5">
              {images.map((src, n) => (
                <button key={src} type="button" onClick={() => go(n)} aria-label={`Show photo ${n + 1}`} aria-current={n === i}
                  className={`h-1.5 rounded-full transition-all ${n === i ? "w-5 bg-white" : "w-1.5 bg-white/60"}`} style={{ boxShadow: "0 0 4px rgba(0,0,0,.35)" }} />
              ))}
            </div>
            <span className="tnum absolute right-3 top-3 rounded-full bg-black/45 px-2.5 py-1 text-xs font-semibold text-white backdrop-blur">{i + 1}/{images.length}</span>
          </>
        )}
      </div>
      {/* tablet and desktop */}
      <div className="hidden md:block">
        <div className="aspect-[4/5] overflow-hidden bg-ink-100" style={{ borderRadius: "calc(var(--r, 12px) * 4 / 3)" }}>
          {images.length ? big(images[i], i) : <Placeholder text={title} />}
        </div>
        {images.length > 1 && (
          <ul className="mt-3 flex flex-wrap gap-2">
            {images.map((src, n) => (
              <li key={src}>
                <button type="button" onClick={() => setI(n)} aria-label={`Show photo ${n + 1}`} aria-current={n === i}
                  style={{ borderRadius: "calc(var(--r, 12px) * 2 / 3)" }} className={`h-16 w-16 overflow-hidden border-2 ${n === i ? "border-[var(--brand)]" : "border-transparent opacity-70 hover:opacity-100"}`}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={mediaUrl(src)} srcSet={optimizedMediaSrcSet(src)} sizes="64px" alt="" loading="lazy" decoding="async" className="h-full w-full object-cover" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
