"use client";
/** Shared pieces for the dashboard's list pages (orders, customers): search, range inputs, chips, pager, toasts. */
import { forwardRef, useCallback, useEffect, useState } from "react";
import { Spinner, icons } from "@/components/ui";
import type { OrderStatus } from "@/lib/api";

const X = ({ s = "h-3.5 w-3.5" }: { s?: string }) => (
  <svg viewBox="0 0 20 20" className={s} fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden><path d="M6 6l8 8M14 6l-8 8" /></svg>
);

/** Search box: shows a spinner while the debounce is pending, × to clear, and a "/" hint. */
export const SearchBox = forwardRef<HTMLInputElement, { value: string; applied: string; onChange: (v: string) => void; onClear: () => void; placeholder: string; label: string }>(
  function SearchBox({ value, applied, onChange, onClear, placeholder, label }, ref) {
    return (
      <div className="relative min-w-[220px] flex-1">
        <svg viewBox="0 0 24 24" className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-400" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden><path d={icons.search} /></svg>
        <input ref={ref} type="search" value={value} onChange={(e) => onChange(e.target.value)} onKeyDown={(e) => { if (e.key === "Escape" && value) { e.stopPropagation(); onClear(); } }}
          placeholder={placeholder} aria-label={label}
          className="h-10 w-full rounded-xl border border-ink-200 bg-white pl-10 pr-16 text-sm shadow-[0_1px_2px_rgba(20,24,58,0.05)] transition placeholder:text-ink-400 hover:border-ink-300 focus:border-ink-900 focus:outline-none focus:ring-4 focus:ring-marigold-500/25 [&::-webkit-search-cancel-button]:hidden" />
        <span className="absolute right-3 top-1/2 flex -translate-y-1/2 items-center gap-1.5">
          {value !== applied ? <Spinner className="h-3.5 w-3.5 text-ink-400" /> : value ? (
            <button type="button" onClick={onClear} aria-label="Clear search" className="grid h-6 w-6 place-items-center rounded-md text-ink-400 hover:bg-ink-100 hover:text-ink-900"><X /></button>
          ) : <kbd className="hidden rounded-md border border-ink-200 px-1.5 text-[11px] font-semibold text-ink-400 sm:block">/</kbd>}
        </span>
      </div>
    );
  },
);

/** "/" focuses the given input unless typing somewhere already. */
export function useSlashFocus(ref: React.RefObject<HTMLInputElement | null>, disabled = false) {
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (e.key === "/" && !disabled && !["INPUT", "TEXTAREA"].includes(t.tagName) && !t.isContentEditable) { e.preventDefault(); ref.current?.focus(); }
    };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [ref, disabled]);
}

export function FiltersButton({ open, count, onClick }: { open: boolean; count: number; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} aria-expanded={open}
      className={`inline-flex h-10 items-center gap-2 rounded-xl border px-3.5 text-sm font-semibold shadow-[0_1px_2px_rgba(20,24,58,0.05)] transition focus:outline-none focus-visible:ring-4 focus-visible:ring-marigold-500/25 ${open || count ? "border-ink-900 bg-ink-900 text-white" : "border-ink-200 bg-white text-ink-800 hover:border-ink-300"}`}>
      <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden><path d="M4 6h16M7 12h10M10 18h4" /></svg>
      Filters{count > 0 && <span className="tnum rounded-full bg-marigold-500 px-1.5 text-xs text-ink-950">{count}</span>}
    </button>
  );
}

export type Chip = { k: string; label: string; clear: () => void };
export function Chips({ chips, onClearAll }: { chips: Chip[]; onClearAll: () => void }) {
  if (!chips.length) return null;
  return (
    <div className="mb-3 flex flex-wrap items-center gap-2" aria-label="Active filters">
      {chips.map((c) => (
        <span key={c.k} className="inline-flex items-center gap-1 rounded-full bg-marigold-100 py-1 pl-3 pr-1 text-xs font-semibold text-ink-900">
          {c.label}
          <button type="button" onClick={c.clear} aria-label={`Remove filter ${c.label}`} className="grid h-5 w-5 place-items-center rounded-full hover:bg-marigold-500/30"><X s="h-3 w-3" /></button>
        </span>
      ))}
      <button type="button" onClick={onClearAll} className="px-1 text-xs font-semibold text-ink-500 underline-offset-2 hover:text-ink-900 hover:underline">Clear all</button>
    </div>
  );
}

/** Two inputs applied together on blur or Enter (amount or date range). */
export function Range({ a, b, type, onApply, labels, placeholders = ["", ""] }: { a: string; b: string; type: "number" | "date"; onApply: (a: string, b: string) => void; labels: [string, string]; placeholders?: [string, string] }) {
  const [x, setX] = useState(a);
  const [y, setY] = useState(b);
  useEffect(() => { setX(a); setY(b); }, [a, b]);
  const apply = () => { if (x !== a || y !== b) onApply(x, y); };
  const cls = "tnum h-10 w-full min-w-0 rounded-xl border bg-white px-3.5 text-sm font-semibold shadow-[0_1px_2px_rgba(20,24,58,0.05)] transition placeholder:font-medium placeholder:text-ink-400 hover:border-ink-300 focus:border-ink-900 focus:outline-none focus:ring-4 focus:ring-marigold-500/25";
  const num = { min: 0, inputMode: "decimal" as const };
  return (
    <div className="flex items-center gap-2">
      <input type={type} value={x} onChange={(e) => setX(e.target.value)} onBlur={apply} onKeyDown={(e) => e.key === "Enter" && apply()} placeholder={placeholders[0]} aria-label={labels[0]}
        {...(type === "number" ? num : { max: y || undefined })} className={`${cls} ${a ? "border-ink-900/70" : "border-ink-200"}`} />
      <span className="text-ink-300">–</span>
      <input type={type} value={y} onChange={(e) => setY(e.target.value)} onBlur={apply} onKeyDown={(e) => e.key === "Enter" && apply()} placeholder={placeholders[1]} aria-label={labels[1]}
        {...(type === "number" ? num : { min: x || undefined })} className={`${cls} ${b ? "border-ink-900/70" : "border-ink-200"}`} />
    </div>
  );
}

export function Pager({ page, pages, go }: { page: number; pages: number; go: (p: number) => void }) {
  const nums = Array.from(new Set([1, page - 1, page, page + 1, pages])).filter((n) => n >= 1 && n <= pages).sort((x, y) => x - y);
  const btn = "grid h-8 min-w-8 place-items-center rounded-lg px-2 text-sm font-semibold tnum transition";
  return (
    <nav className="flex items-center gap-1" aria-label="Pages">
      <button type="button" className={`${btn} text-ink-600 hover:bg-ink-100 disabled:opacity-30`} disabled={page <= 1} onClick={() => go(page - 1)} aria-label="Previous page">‹</button>
      {nums.map((n, i) => (
        <span key={n} className="flex items-center gap-1">
          {i > 0 && n - nums[i - 1] > 1 && <span className="px-1 text-ink-400">…</span>}
          <button type="button" onClick={() => go(n)} aria-current={n === page ? "page" : undefined} className={`${btn} ${n === page ? "bg-ink-900 text-white" : "text-ink-600 hover:bg-ink-100"}`}>{n}</button>
        </span>
      ))}
      <button type="button" className={`${btn} text-ink-600 hover:bg-ink-100 disabled:opacity-30`} disabled={page >= pages} onClick={() => go(page + 1)} aria-label="Next page">›</button>
    </nav>
  );
}

type Toast = { id: number; text: string; tone: "ok" | "err" };
export function useToasts() {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const toast = useCallback((text: string, tone: Toast["tone"] = "ok") => {
    const t = { id: Date.now() + Math.random(), text, tone };
    setToasts((l) => [...l, t]);
    setTimeout(() => setToasts((l) => l.filter((x) => x.id !== t.id)), 4200);
  }, []);
  const node = (
    <div className="pointer-events-none fixed bottom-5 left-1/2 z-[120] flex -translate-x-1/2 flex-col items-center gap-2" aria-live="polite">
      {toasts.map((t) => (
        <div key={t.id} className={`toast-in pointer-events-auto max-w-md rounded-xl px-4 py-2.5 text-sm font-semibold shadow-lg ${t.tone === "ok" ? "bg-ink-900 text-white" : "bg-magenta-600 text-white"}`}>{t.text}</div>
      ))}
    </div>
  );
  return { toast, toasts: node };
}

export const DownloadIcon = () => (
  <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M12 4v11M7 10l5 5 5-5M5 20h14" /></svg>
);

/** Relative time for list rows: "Just now", "12 min ago", "Today, 3:10 PM", "Yesterday, …", then a date. */
export function when(s: string) {
  const d = new Date(s), now = new Date();
  const mins = Math.round((now.getTime() - d.getTime()) / 60000);
  const time = () => d.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
  if (mins < 1) return "Just now";
  if (mins < 60) return `${mins} min ago`;
  if (d.toDateString() === now.toDateString()) return `Today, ${time()}`;
  const y = new Date(now); y.setDate(now.getDate() - 1);
  if (d.toDateString() === y.toDateString()) return `Yesterday, ${time()}`;
  return d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: d.getFullYear() === now.getFullYear() ? undefined : "numeric" });
}

export const waLink = (phone: string) => { const d = phone.replace(/\D/g, ""); return `https://wa.me/${d.length === 10 ? `977${d}` : d}`; };

export const STATUS: Record<OrderStatus, { label: string; cls: string; dot: string }> = {
  pending: { label: "New", cls: "bg-marigold-100 text-ink-900", dot: "bg-marigold-500" },
  confirmed: { label: "Confirmed", cls: "bg-sky-50 text-sky-800", dot: "bg-sky-500" },
  out_for_delivery: { label: "Out for delivery", cls: "bg-violet-50 text-violet-800", dot: "bg-violet-500" },
  delivered: { label: "Delivered", cls: "bg-leaf-100 text-leaf-600", dot: "bg-leaf-600" },
  cancelled: { label: "Cancelled", cls: "bg-ink-100 text-ink-500", dot: "bg-ink-400" },
};

export function StatusPill({ s }: { s: OrderStatus }) {
  const st = STATUS[s];
  return <span className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold ${st.cls}`}><span className={`h-1.5 w-1.5 rounded-full ${st.dot}`} />{st.label}</span>;
}
