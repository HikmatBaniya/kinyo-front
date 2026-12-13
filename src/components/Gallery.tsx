"use client";
import { useState } from "react";
import { mediaUrl, optimizedMediaSrcSet } from "@/lib/api";
import { Placeholder } from "./ui";

export default function Gallery({ images, title }: { images: string[]; title: string }) {
  const [i, setI] = useState(0);
  return (
    <div>
      <div className="aspect-[4/5] overflow-hidden bg-ink-100" style={{ borderRadius: "calc(var(--r, 12px) * 4 / 3)" }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {images.length ? <img src={mediaUrl(images[i])} srcSet={optimizedMediaSrcSet(images[i])} sizes="(max-width: 768px) 100vw, 50vw" alt={title} loading="eager" fetchPriority="high" decoding="async" className="h-full w-full object-cover" /> : <Placeholder text={title} />}
      </div>
      {images.length > 1 && (
        <ul className="mt-3 flex gap-2">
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
  );
}
