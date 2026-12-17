"use client";
import { Suspense, useEffect, useRef } from "react";
import { useSearchParams } from "next/navigation";
import { usePrefix } from "./StorePrefix";

function Box({ className = "" }: { className?: string }) {
  const params = useSearchParams();
  const q = params.get("q") ?? "";
  const prefix = usePrefix();
  const ref = useRef<HTMLInputElement>(null);
  // the phone tab bar's Search tab lands here with ?focus=search
  useEffect(() => { if (params.get("focus") === "search" && ref.current?.offsetParent) ref.current.focus(); }, [params]);
  return (
    <form action={`${prefix}/`} role="search" className={`relative ${className}`}>
      <svg className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-ink-400" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden><circle cx="11" cy="11" r="7" /><path d="M20 20l-3.5-3.5" /></svg>
      <input ref={ref} key={q} name="q" enterKeyHint="search" type="search" defaultValue={q} aria-label="Search products" placeholder="Search products" autoComplete="off"
        className="w-full rounded-full border border-ink-200 bg-surface h-10 pl-10 pr-4 text-sm md:h-auto md:py-2 text-ink-900 placeholder:text-ink-400 focus:border-ink-700 focus:outline-none focus:ring-2 focus:ring-marigold-500/50" />
    </form>
  );
}

export default function Search({ className }: { className?: string }) {
  return <Suspense fallback={<div className={`h-9 rounded-full bg-ink-100 ${className ?? ""}`} />}><Box className={className} /></Suspense>;
}
