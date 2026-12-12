"use client";
import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";

export type Option<T extends string | number> = { value: T; label: string; hint?: string; count?: number; disabled?: boolean };

/**
 * Accessible custom select (button + listbox). Keyboard: Enter/Space/↓ opens, ↑↓ Home End move,
 * typing jumps to a matching option, Enter selects, Esc/Tab closes. Opens upward when there's no room below.
 */
export default function Select<T extends string | number>({
  value, onChange, options, label, hideLabel, placeholder = "Select", prefix, size = "md", className = "", align = "left", highlight,
}: {
  value: T; onChange: (v: T) => void; options: Option<T>[]; label: string; hideLabel?: boolean; placeholder?: string;
  /** Shown before the value inside the button, e.g. "Sort:" */
  prefix?: string; size?: "sm" | "md"; className?: string; align?: "left" | "right";
  /** Style the trigger as "set" (e.g. an active filter). Defaults to: value differs from the first option. */
  highlight?: boolean;
}) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const [up, setUp] = useState(false);
  const btn = useRef<HTMLButtonElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const typed = useRef({ text: "", t: 0 });
  const index = Math.max(0, options.findIndex((o) => o.value === value));
  const current = options.find((o) => o.value === value);
  const isSet = highlight ?? (options.length > 0 && value !== options[0].value);

  useLayoutEffect(() => {
    if (!open || !btn.current) return;
    const r = btn.current.getBoundingClientRect();
    setUp(window.innerHeight - r.bottom < Math.min(320, options.length * 40 + 16) && r.top > window.innerHeight - r.bottom);
  }, [open, options.length]);

  useEffect(() => {
    if (!open) return;
    list.current?.querySelector<HTMLElement>(`[data-i="${active}"]`)?.scrollIntoView({ block: "nearest" });
  }, [open, active]);

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => { if (!btn.current?.contains(e.target as Node) && !list.current?.contains(e.target as Node)) setOpen(false); };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, [open]);

  function openAt(i = index) { setActive(i); setOpen(true); }
  function pick(i: number) { const o = options[i]; if (o?.disabled) return; if (o) onChange(o.value); setOpen(false); btn.current?.focus(); }

  function key(e: React.KeyboardEvent) {
    if (!open) {
      if (["ArrowDown", "ArrowUp", "Enter", " "].includes(e.key)) { e.preventDefault(); openAt(); }
      return;
    }
    if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); setOpen(false); }
    else if (e.key === "Tab") setOpen(false);
    else if (e.key === "ArrowDown") { e.preventDefault(); setActive((a) => Math.min(options.length - 1, a + 1)); }
    else if (e.key === "ArrowUp") { e.preventDefault(); setActive((a) => Math.max(0, a - 1)); }
    else if (e.key === "Home") { e.preventDefault(); setActive(0); }
    else if (e.key === "End") { e.preventDefault(); setActive(options.length - 1); }
    else if (e.key === "Enter" || e.key === " ") { e.preventDefault(); pick(active); }
    else if (e.key.length === 1) {
      const now = Date.now();
      typed.current = { text: (now - typed.current.t < 600 ? typed.current.text : "") + e.key.toLowerCase(), t: now };
      const i = options.findIndex((o) => o.label.toLowerCase().startsWith(typed.current.text));
      if (i >= 0) setActive(i);
    }
  }

  const h = size === "sm" ? "h-9 text-[13px]" : "h-10 text-sm";
  return (
    <div className={`relative ${className}`}>
      {!hideLabel && <span id={`${id}-l`} className="mb-1.5 block text-xs font-semibold text-ink-600">{label}</span>}
      <button ref={btn} type="button" onClick={() => (open ? setOpen(false) : openAt())} onKeyDown={key}
        aria-haspopup="listbox" aria-expanded={open} aria-controls={`${id}-list`}
        aria-labelledby={hideLabel ? undefined : `${id}-l ${id}-v`} aria-label={hideLabel ? `${label}: ${current?.label ?? placeholder}` : undefined}
        className={`group flex w-full items-center gap-2 rounded-xl border bg-white px-3.5 font-semibold shadow-[0_1px_2px_rgba(20,24,58,0.05)] transition focus:outline-none focus-visible:ring-4 focus-visible:ring-marigold-500/25 ${h}
          ${open ? "border-ink-900 ring-4 ring-marigold-500/20" : isSet ? "border-ink-900/70 hover:border-ink-900" : "border-ink-200 hover:border-ink-300"}`}>
        {prefix && <span className="shrink-0 font-medium text-ink-400">{prefix}</span>}
        <span id={`${id}-v`} className={`min-w-0 flex-1 truncate text-left ${current ? "text-ink-900" : "font-medium text-ink-400"}`}>{current?.label ?? placeholder}</span>
        <svg viewBox="0 0 20 20" className={`h-4 w-4 shrink-0 text-ink-400 transition-transform group-hover:text-ink-700 ${open ? "rotate-180 text-ink-700" : ""}`} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M5.5 8l4.5 4.5L14.5 8" /></svg>
      </button>

      {open && (
        <ul ref={list} id={`${id}-list`} role="listbox" tabIndex={-1} aria-label={label} aria-activedescendant={`${id}-o${active}`}
          className={`select-pop absolute z-50 max-h-80 min-w-full overflow-y-auto rounded-2xl border border-ink-200/80 bg-white p-1.5 shadow-[0_18px_40px_-12px_rgba(20,24,58,0.28)]
            ${up ? "bottom-full mb-2 origin-bottom" : "top-full mt-2 origin-top"} ${align === "right" ? "right-0" : "left-0"}`}>
          {options.map((o, i) => {
            const sel = o.value === value;
            return (
              <li key={String(o.value)} id={`${id}-o${i}`} data-i={i} role="option" aria-selected={sel} aria-disabled={o.disabled || undefined}
                onMouseEnter={() => setActive(i)} onMouseDown={(e) => e.preventDefault()} onClick={() => pick(i)}
                className={`flex items-center gap-3 whitespace-nowrap rounded-xl px-3 py-2 text-sm transition-colors ${o.disabled ? "cursor-not-allowed text-ink-300" : `cursor-pointer ${sel ? "font-semibold text-ink-900" : "text-ink-700"}`} ${i === active && !o.disabled ? "bg-ink-50" : ""}`}>
                <span className="min-w-0 flex-1">
                  <span className="block truncate">{o.label}</span>
                  {o.hint && <span className="block text-xs font-normal text-ink-400">{o.hint}</span>}
                </span>
                {o.count != null && <span className="tnum rounded-full bg-ink-100 px-2 py-0.5 text-xs font-semibold text-ink-500">{o.count}</span>}
                <svg viewBox="0 0 20 20" className={`h-4 w-4 shrink-0 text-marigold-600 ${sel ? "" : "invisible"}`} fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M4.5 10.5l3.5 3.5 7.5-8" /></svg>
              </li>
            );
          })}
          {options.length === 0 && <li className="px-3 py-2 text-sm text-ink-400">Nothing to choose yet</li>}
        </ul>
      )}
    </div>
  );
}
