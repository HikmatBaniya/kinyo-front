"use client";
import { ButtonHTMLAttributes, InputHTMLAttributes, MouseEvent, useRef, useState } from "react";

export function Spinner({ className = "h-4 w-4" }: { className?: string }) {
  return (
    <svg className={`animate-spin motion-reduce:animate-none ${className}`} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle cx="12" cy="12" r="9" stroke="currentColor" strokeOpacity=".25" strokeWidth="3" />
      <path d="M21 12a9 9 0 0 0-9-9" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}

export function PageLoading({ label = "Loading…" }: { label?: string }) {
  return <div role="status" className="flex items-center justify-center gap-3 py-24 text-ink-500"><Spinner className="h-5 w-5" />{label}</div>;
}

type BtnProps = Omit<ButtonHTMLAttributes<HTMLButtonElement>, "onClick"> & {
  variant?: "primary" | "accent" | "ghost" | "danger";
  /** Show the spinner and block clicks (for form submit buttons). */
  busy?: boolean;
  /** If this returns a promise the button locks itself, with a spinner, until it settles. */
  onClick?: (e: MouseEvent<HTMLButtonElement>) => void | Promise<unknown>;
};

const variants = {
  primary: "bg-ink-900 text-white hover:bg-ink-700",
  accent: "bg-marigold-500 text-ink-950 hover:bg-marigold-400",
  ghost: "border border-ink-200 bg-white text-ink-900 hover:bg-ink-100",
  danger: "bg-magenta-600 text-white hover:bg-magenta-600/90",
};

export function Button({ variant = "primary", className = "", busy, onClick, disabled, children, ...p }: BtnProps) {
  const [pending, setPending] = useState(false);
  const lock = useRef(false);
  const working = !!busy || pending;
  async function click(e: MouseEvent<HTMLButtonElement>) {
    if (lock.current) return; // a second click before the first request settles is ignored
    const r = onClick?.(e);
    if (r instanceof Promise) {
      lock.current = true; setPending(true);
      try { await r; } finally { lock.current = false; setPending(false); }
    }
  }
  return (
    <button
      {...p}
      onClick={onClick ? click : undefined}
      disabled={disabled || working}
      aria-busy={working || undefined}
      className={`inline-flex items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-sm font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-60 ${variants[variant]} ${className}`}
    >
      {working && <Spinner />}
      {children}
    </button>
  );
}

export function Input({ label, hint, className = "", ...p }: InputHTMLAttributes<HTMLInputElement> & { label: string; hint?: string }) {
  return (
    <label className="block text-sm">
      <span className="mb-1.5 block font-medium text-ink-800">{label}</span>
      <input {...p} className={`w-full rounded-lg border border-ink-200 bg-white px-3 py-2.5 text-ink-900 placeholder:text-ink-300 focus:border-ink-700 focus:outline-none focus:ring-2 focus:ring-marigold-500/40 ${className}`} />
      {hint && <span className="mt-1 block text-xs text-ink-500">{hint}</span>}
    </label>
  );
}

export const Panel = ({ children, className = "" }: { children: React.ReactNode; className?: string }) => (
  <section className={`rounded-xl border border-ink-200 bg-white shadow-[0_1px_2px_rgba(20,24,58,0.05)] ${className}`}>{children}</section>
);
export const Card = ({ children, className = "" }: { children: React.ReactNode; className?: string }) => (
  <Panel className={`p-5 ${className}`}>{children}</Panel>
);

export const ErrorText = ({ children }: { children?: string }) =>
  children ? <p role="alert" className="rounded-lg bg-magenta-100 px-3 py-2 text-sm text-magenta-600">{children}</p> : null;

const badge: Record<string, string> = {
  pending: "bg-marigold-100 text-marigold-600", active: "bg-leaf-100 text-leaf-600", suspended: "bg-magenta-100 text-magenta-600",
  draft: "bg-ink-100 text-ink-600", published: "bg-leaf-100 text-leaf-600", archived: "bg-ink-200 text-ink-600",
  confirmed: "bg-ink-100 text-ink-700", out_for_delivery: "bg-marigold-100 text-marigold-600", delivered: "bg-leaf-100 text-leaf-600", cancelled: "bg-magenta-100 text-magenta-600", paid: "bg-leaf-100 text-leaf-600", unpaid: "bg-ink-100 text-ink-600",
};
export const Badge = ({ v, children }: { v: string; children?: React.ReactNode }) => (
  <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold ${badge[v] ?? "bg-ink-100"}`}>
    <span className="h-1.5 w-1.5 rounded-full bg-current" />{children ?? v.replace(/_/g, " ")}
  </span>
);

export function PageHeader({ title, children, sub }: { title: string; sub?: string; children?: React.ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
      <div><h1 className="text-[28px] font-bold leading-tight">{title}</h1>{sub && <p className="mt-1 text-[15px] text-ink-500">{sub}</p>}</div>
      {children}
    </div>
  );
}

/** Deterministic tinted tile for products without a photo. */
export function Placeholder({ text, className = "" }: { text: string; className?: string }) {
  const h = [...text].reduce((a, c) => (a * 31 + c.charCodeAt(0)) % 360, 7);
  return (
    <div className={`flex h-full w-full items-center justify-center font-display text-4xl font-bold ${className}`}
      style={{ background: `hsl(${h} 45% 90%)`, color: `hsl(${h} 40% 35%)` }}>
      {text.trim().slice(0, 2).toUpperCase()}
    </div>
  );
}
