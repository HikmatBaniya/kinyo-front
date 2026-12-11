"use client";

import { useEffect, useState } from "react";
import Logo from "@/components/Logo";

const links = [
  ["Features", "#features"],
  ["How it works", "#how"],
  ["Orders", "#orders"],
  ["Compare", "#compare"],
  ["FAQ", "#faq"],
];

export default function Nav({ base }: { base: string }) {
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 12);
    on();
    window.addEventListener("scroll", on, { passive: true });
    return () => window.removeEventListener("scroll", on);
  }, []);

  return (
    <header className="sticky top-0 z-50 px-3 pt-3 sm:px-6">
      <div
        className={`mx-auto flex max-w-6xl items-center justify-between rounded-2xl border px-4 py-3 transition-all duration-300 sm:px-5 ${
          scrolled || open ? "border-ink-200/80 bg-white/85 shadow-[0_8px_30px_-12px_rgba(20,24,58,0.18)] backdrop-blur-xl" : "border-transparent bg-transparent"
        }`}
      >
        <a href="#top" aria-label="Kinyo home"><Logo /></a>

        <nav className="hidden items-center gap-1 text-sm font-medium text-ink-600 md:flex">
          {links.map(([label, href]) => (
            <a key={href} href={href} className="rounded-lg px-3 py-2 transition-colors hover:bg-ink-100 hover:text-ink-900">{label}</a>
          ))}
        </nav>

        <div className="hidden items-center gap-2 md:flex">
          <a href={`${base}/login`} className="rounded-lg px-3 py-2 text-sm font-semibold text-ink-700 hover:text-ink-900">Log in</a>
          <a href={`${base}/register`} className="group inline-flex items-center gap-1.5 rounded-xl bg-ink-900 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-ink-700">
            Open a store
            <Arrow className="transition-transform group-hover:translate-x-0.5" />
          </a>
        </div>

        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          className="grid h-10 w-10 place-items-center rounded-xl border border-ink-200 bg-white md:hidden"
          aria-expanded={open}
          aria-label={open ? "Close menu" : "Open menu"}
        >
          <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
            {open ? <path d="M4 4l10 10M14 4L4 14" /> : <path d="M2 5h14M2 9h14M2 13h14" />}
          </svg>
        </button>
      </div>

      {open && (
        <div className="mx-auto mt-2 max-w-6xl rounded-2xl border border-ink-200 bg-white p-3 shadow-xl md:hidden">
          {links.map(([label, href]) => (
            <a key={href} href={href} onClick={() => setOpen(false)} className="block rounded-lg px-3 py-3 font-medium text-ink-700 hover:bg-ink-50">{label}</a>
          ))}
          <div className="mt-2 grid grid-cols-2 gap-2 border-t border-ink-100 pt-3">
            <a href={`${base}/login`} className="rounded-xl border border-ink-200 py-3 text-center font-semibold">Log in</a>
            <a href={`${base}/register`} className="rounded-xl bg-ink-900 py-3 text-center font-semibold text-white">Open a store</a>
          </div>
        </div>
      )}
    </header>
  );
}

export function Arrow({ className = "" }: { className?: string }) {
  return (
    <svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden className={className}>
      <path d="M2 7h10M8 3l4 4-4 4" />
    </svg>
  );
}
