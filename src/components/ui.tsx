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
  primary: "bg-ink-900 text-white shadow-[0_8px_20px_-10px_rgba(20,24,58,0.7)] hover:bg-ink-700",
  accent: "bg-marigold-500 text-ink-950 shadow-[0_8px_20px_-10px_rgba(242,169,0,0.9)] hover:bg-marigold-400",
  ghost: "border border-ink-200 bg-white text-ink-900 hover:border-ink-300 hover:bg-ink-50",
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
      className={`inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition-all active:scale-[.98] disabled:cursor-not-allowed disabled:opacity-60 ${variants[variant]} ${className}`}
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
      <input {...p} className={`w-full rounded-xl border border-ink-200 bg-white px-3.5 py-2.5 text-ink-900 transition-colors placeholder:text-ink-300 hover:border-ink-300 focus:border-ink-900 focus:outline-none focus:ring-4 focus:ring-marigold-500/25 ${className}`} />
      {hint && <span className="mt-1 block text-xs text-ink-500">{hint}</span>}
    </label>
  );
}

export const Panel = ({ children, className = "" }: { children: React.ReactNode; className?: string }) => (
  <section className={`rounded-2xl border border-ink-200/80 bg-white shadow-[0_1px_2px_rgba(20,24,58,0.04),0_8px_24px_-16px_rgba(20,24,58,0.12)] ${className}`}>{children}</section>
);
export const Card = ({ children, className = "" }: { children: React.ReactNode; className?: string }) => (
  <Panel className={`p-5 ${className}`}>{children}</Panel>
);

export const ErrorText = ({ children }: { children?: string }) =>
  children ? <p role="alert" className="rounded-xl bg-magenta-100 px-3 py-2 text-sm text-magenta-600">{children}</p> : null;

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

export function PageHeader({ title, children, sub, eyebrow }: { title: string; sub?: string; eyebrow?: string; children?: React.ReactNode }) {
  return (
    <div className="mb-7 flex flex-wrap items-end justify-between gap-4">
      <div>
        {eyebrow && <p className="mb-1.5 text-xs font-bold uppercase tracking-[0.14em] text-marigold-600">{eyebrow}</p>}
        <h1 className="text-3xl font-extrabold leading-tight sm:text-[34px]">{title}</h1>
        {sub && <p className="mt-1.5 text-[15px] text-ink-500">{sub}</p>}
      </div>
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

/* ---------- shared dashboard pieces ---------- */
export const icons = {
  bag: "M6 7h12l1 13H5L6 7zM9 7a3 3 0 016 0",
  truck: "M3 6h11v10H3zM14 10h4l3 3v3h-7M7 19a2 2 0 100-4 2 2 0 000 4zM17 19a2 2 0 100-4 2 2 0 000 4z",
  cash: "M2 6h20v12H2zM12 15a3 3 0 100-6 3 3 0 000 6zM6 9v.01M18 15v.01",
  alert: "M12 3l10 18H2L12 3zM12 10v4M12 17v.01",
  box: "M3 7l9-4 9 4-9 4-9-4zM3 7v10l9 4 9-4V7M12 11v10",
  eye: "M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12zM12 15a3 3 0 100-6 3 3 0 000 6z",
  draft: "M4 20h4L19 9l-4-4L4 16v4zM13 7l4 4",
  users: "M16 19v-1a4 4 0 00-4-4H7a4 4 0 00-4 4v1M9.5 10a3 3 0 100-6 3 3 0 000 6zM21 19v-1a4 4 0 00-3-3.9M16 4.1a3 3 0 010 5.8",
  chart: "M4 20V10M10 20V4M16 20v-7M22 20H2",
  receipt: "M6 3h12v18l-3-2-3 2-3-2-3 2V3zM9 8h6M9 12h6",
  percent: "M19 5L5 19M7 9a2 2 0 100-4 2 2 0 000 4zM17 19a2 2 0 100-4 2 2 0 000 4z",
  store: "M3 9l1.5-5h15L21 9M4 9v11h16V9M9 20v-6h6v6",
  link: "M10 14a5 5 0 007 0l3-3a5 5 0 00-7-7l-1 1M14 10a5 5 0 00-7 0l-3 3a5 5 0 007 7l1-1",
  check: "M5 12l5 5 9-10",
  plus: "M12 5v14M5 12h14",
  search: "M11 18a7 7 0 100-14 7 7 0 000 14zM21 21l-5-5",
  sparkle: "M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z",
};
export function Ico({ d, s = 18, className = "" }: { d: string; s?: number; className?: string }) {
  return <svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden className={className}><path d={d} /></svg>;
}

const tones = {
  ink: "bg-ink-100 text-ink-700",
  marigold: "bg-marigold-100 text-marigold-600",
  magenta: "bg-magenta-100 text-magenta-600",
  leaf: "bg-leaf-100 text-leaf-600",
};
export type Tone = keyof typeof tones;
export type Stat = { label: string; value: React.ReactNode; icon: keyof typeof icons; tone?: Tone; note?: React.ReactNode; href?: string; alert?: boolean };

/** Row of KPI tiles with an icon chip. */
export function StatTiles({ stats, cols = 4 }: { stats: Stat[]; cols?: 3 | 4 | 5 }) {
  const grid = { 3: "lg:grid-cols-3", 4: "lg:grid-cols-4", 5: "lg:grid-cols-5" }[cols];
  return (
    <dl className={`grid grid-cols-2 gap-3 sm:gap-4 ${grid}`}>
      {stats.map((s, i) => {
        const inner = (
          <>
            <div className="flex items-start justify-between gap-2">
              <dt className="text-[13px] font-medium text-ink-500">{s.label}</dt>
              <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-xl ${tones[s.tone ?? "ink"]}`}><Ico d={icons[s.icon]} s={17} /></span>
            </div>
            {s.value == null
              ? <dd className="mt-3"><Skel className="h-7 w-20" /><Skel className="mt-2.5 h-2.5 w-28" /></dd>
              : <><dd className={`tnum mt-2 truncate font-display text-2xl font-extrabold sm:text-[28px] ${s.alert ? "text-magenta-600" : ""}`}>{s.value}</dd>
                {s.note && <div className="mt-1 text-xs text-ink-400">{s.note}</div>}</>}
          </>
        );
        const cls = "dash-in block rounded-2xl border border-ink-200/80 bg-white p-4 shadow-[0_1px_2px_rgba(20,24,58,0.04)] transition-all sm:p-5";
        return s.href
          ? <a key={`${i}-${s.label}`} href={s.href} className={`${cls} hover:-translate-y-0.5 hover:border-ink-300 hover:shadow-[0_14px_30px_-18px_rgba(20,24,58,0.35)]`}>{inner}</a>
          : <div key={`${i}-${s.label}`} className={cls}>{inner}</div>;
      })}
    </dl>
  );
}

/** Friendly empty state with an icon and optional action. */
export function Empty({ icon = "sparkle", title, text, children }: { icon?: keyof typeof icons; title: string; text?: string; children?: React.ReactNode }) {
  return (
    <div className="px-6 py-14 text-center">
      <span className="relative mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-marigold-100 text-marigold-600">
        <Ico d={icons[icon]} s={24} />
        <span className="absolute -right-1 -top-1 h-3 w-3 rounded-full bg-marigold-500 ring-4 ring-white" />
      </span>
      <p className="mt-4 font-display text-xl font-bold">{title}</p>
      {text && <p className="mx-auto mt-1 max-w-sm text-sm text-ink-500">{text}</p>}
      {children && <div className="mt-5 flex justify-center gap-2">{children}</div>}
    </div>
  );
}

/** Pill tabs used for filters and ranges. */
export function Pills<T extends string | number>({ value, onChange, options, label }: { value: T; onChange: (v: T) => void; options: { v: T; label: React.ReactNode }[]; label: string }) {
  return (
    <div role="tablist" aria-label={label} className="inline-flex flex-wrap gap-1 rounded-2xl border border-ink-200 bg-white p-1">
      {options.map((o) => (
        <button key={String(o.v)} role="tab" aria-selected={value === o.v} onClick={() => onChange(o.v)}
          className={`rounded-xl px-3.5 py-1.5 text-sm font-semibold transition-colors ${value === o.v ? "bg-ink-900 text-white shadow-sm" : "text-ink-600 hover:bg-ink-50 hover:text-ink-900"}`}>
          {o.label}
        </button>
      ))}
    </div>
  );
}

/** Coloured initial avatar, stable per name. */
export function Avatar({ name, size = 36 }: { name: string; size?: number }) {
  const h = [...name].reduce((a, c) => (a * 31 + c.charCodeAt(0)) % 360, 11);
  return (
    <span className="grid shrink-0 place-items-center rounded-full font-display font-bold" style={{ width: size, height: size, fontSize: size * 0.38, background: `hsl(${h} 60% 92%)`, color: `hsl(${h} 45% 32%)` }}>
      {name.trim().split(/\s+/).map((w) => w[0]).slice(0, 2).join("").toUpperCase()}
    </span>
  );
}

/* ---------- skeletons ---------- */
/** One shimmering placeholder block. Size it with className. */
export const Skel = ({ className = "", dark = false, style }: { className?: string; dark?: boolean; style?: React.CSSProperties }) => <span aria-hidden style={style} className={`${dark ? "skel-dark" : "skel"} ${className}`} />;

/** Announces loading to screen readers while skeletons are on screen. */
const Busy = ({ label, children, className = "" }: { label: string; children: React.ReactNode; className?: string }) => (
  <div role="status" aria-label={label} aria-busy="true" className={className}>{children}<span className="sr-only">{label}</span></div>
);

/** List rows: avatar, two lines, trailing value. Matches orders, customers, members. */
export function SkelRows({ rows = 5, avatar = true, label = "Loading" }: { rows?: number; avatar?: boolean; label?: string }) {
  return (
    <Busy label={label} className="divide-y divide-ink-100">
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="flex items-center gap-4 px-5 py-4" style={{ opacity: 1 - i * 0.12 }}>
          {avatar && <Skel className="h-10 w-10 shrink-0 !rounded-full" />}
          <div className="min-w-0 flex-1"><Skel className="h-3.5" /><Skel className="mt-2 h-2.5 w-1/2 max-w-48" /></div>
          <Skel className="hidden h-5 w-16 !rounded-full sm:block" />
          <Skel className="h-4 w-20" />
        </div>
      ))}
    </Busy>
  );
}

/** Product table rows: thumbnail, title, badge, price, stock box. */
export function SkelTable({ rows = 5 }: { rows?: number }) {
  return (
    <Busy label="Loading products">
      <div className="flex gap-6 border-b border-ink-100 bg-ink-50/80 px-5 py-3.5">{["w-20", "w-12", "w-10", "w-14"].map((w, i) => <Skel key={i} className={`h-2.5 ${w}`} />)}</div>
      <div className="divide-y divide-ink-100">
        {Array.from({ length: rows }, (_, i) => (
          <div key={i} className="flex items-center gap-5 px-5 py-3.5" style={{ opacity: 1 - i * 0.12 }}>
            <Skel className="h-12 w-12 shrink-0 !rounded-xl" />
            <div className="min-w-0 flex-1"><Skel className="h-3.5 max-w-56" /><Skel className="mt-2 h-2.5 w-24" /></div>
            <Skel className="hidden h-5 w-20 !rounded-full sm:block" />
            <Skel className="hidden h-3.5 w-20 md:block" />
            <Skel className="h-8 w-20 !rounded-xl" />
          </div>
        ))}
      </div>
    </Busy>
  );
}

/** Tile row placeholder for pages that build their stats only after loading. */
export function SkelTiles({ n = 4 }: { n?: 3 | 4 | 5 }) {
  return <StatTiles cols={n} stats={Array.from({ length: n }, (_, i) => ({ label: "\u00a0", value: null, icon: (["bag", "truck", "cash", "alert", "users"] as const)[i] }))} />;
}

/** A panel with a title line and a chart-shaped body. */
export function SkelChart({ height = "h-52" }: { height?: string }) {
  return (
    <Busy label="Loading chart" className={`flex ${height} items-end gap-2`}>
      {[40, 62, 48, 75, 58, 88, 66, 95, 72, 84, 60, 92].map((h, i) => <Skel key={i} className="flex-1 !rounded-b-none !rounded-t-md" style={{ height: `${h}%` }} />)}
    </Busy>
  );
}
