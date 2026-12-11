import type { Metadata } from "next";
import { headers } from "next/headers";
import { BackButton, LostPath } from "@/components/Lost";
import { PATH_MODE, appUrl, marketingUrl } from "@/lib/routes";

export const metadata: Metadata = { title: "Page not found · Kinyo", robots: { index: false } };

const arrow = <svg viewBox="0 0 20 20" className="h-4 w-4 transition-transform group-hover:translate-x-0.5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M4 10h12M11 5l5 5-5 5" /></svg>;

/** Kinyo-wide 404: marketing site and dashboard. Store pages have their own. */
export default async function NotFound() {
  const host = (await headers()).get("x-store-host") ?? "";
  const inApp = PATH_MODE ? false : host.startsWith("app.");
  const primary = inApp ? { href: appUrl("/"), label: "Back to my stores" } : { href: marketingUrl(), label: "Take me home" };
  const secondary = inApp ? { href: marketingUrl(), label: "Kinyo home" } : { href: appUrl("/"), label: "Open dashboard" };

  const links = [
    { href: appUrl("/register"), t: "Start a store", d: "Free, live in a minute" },
    { href: appUrl("/login"), t: "Log in", d: "Orders, stock, customers" },
    { href: `${marketingUrl()}#faq`, t: "Questions", d: "Delivery, payments, fees" },
  ];

  return (
    <main className="relative isolate flex min-h-[100svh] flex-col overflow-hidden bg-ink-950 text-white">
      <div aria-hidden className="bg-grid-dark pointer-events-none absolute inset-0 [mask-image:radial-gradient(ellipse_70%_60%_at_50%_30%,#000_30%,transparent_100%)]" />
      <div aria-hidden className="pointer-events-none absolute -top-40 left-1/2 h-[520px] w-[820px] -translate-x-1/2 rounded-full bg-marigold-500/20 blur-[120px]" />
      <div aria-hidden className="pointer-events-none absolute -bottom-48 -right-24 h-[420px] w-[420px] rounded-full bg-magenta-600/25 blur-[110px]" />

      <header className="relative z-10 mx-auto flex w-full max-w-6xl items-center justify-between px-6 py-5">
        <a href={marketingUrl()} className="flex items-center gap-2.5 font-display text-lg font-extrabold tracking-tight">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/icon.svg" alt="" className="h-8 w-8" /> kinyo
        </a>
        <a href={appUrl("/login")} className="rounded-full border border-white/15 px-4 py-2 text-sm font-semibold text-white/80 transition hover:border-white/40 hover:text-white">Log in</a>
      </header>

      <section className="relative z-10 mx-auto grid w-full max-w-6xl flex-1 items-center gap-6 px-6 pb-12 pt-0 lg:gap-12 lg:pb-16 lg:grid-cols-[1.05fr_1fr]">
        <div className="lost-in order-2 lg:order-1">
          <p className="inline-flex items-center gap-2 rounded-full bg-white/[0.07] px-3 py-1.5 text-xs font-semibold uppercase tracking-[0.16em] text-marigold-400 ring-1 ring-white/10">
            <span className="h-1.5 w-1.5 rounded-full bg-marigold-400" /> Error 404
          </p>
          <h1 className="mt-5 font-display text-[clamp(2.4rem,6vw,4.4rem)] font-extrabold leading-[0.98] tracking-tight">
            This page is <span className="font-serif font-medium italic text-marigold-400">out of stock.</span>
          </h1>
          <p className="mt-5 max-w-md text-lg leading-relaxed text-white/65">
            The link may be old, mistyped, or the page has moved. Nothing is broken on your side.
          </p>
          <div className="mt-4"><LostPath className="bg-white/[0.07] text-white/60 ring-1 ring-white/10" /></div>

          <div className="mt-8 flex flex-wrap items-center gap-3">
            <a href={primary.href} className="group inline-flex items-center gap-2 rounded-full bg-marigold-500 px-6 py-3.5 font-semibold text-ink-950 shadow-[0_10px_30px_-8px] shadow-marigold-500/60 transition hover:-translate-y-0.5 hover:bg-marigold-400">
              {primary.label} {arrow}
            </a>
            <a href={secondary.href} className="inline-flex items-center rounded-full bg-white/10 px-6 py-3.5 font-semibold ring-1 ring-white/15 transition hover:bg-white/15">{secondary.label}</a>
            <BackButton fallback={primary.href} className="inline-flex items-center gap-1.5 px-3 py-3.5 font-semibold text-white/60 transition hover:text-white" />
          </div>

          <div className="mt-10 hidden gap-3 sm:grid sm:grid-cols-3">
            {links.map((l) => (
              <a key={l.t} href={l.href} className="group rounded-2xl bg-white/[0.04] p-4 ring-1 ring-white/10 transition hover:-translate-y-0.5 hover:bg-white/[0.08] hover:ring-white/20">
                <span className="flex items-center justify-between font-semibold">{l.t}<span className="text-white/40 group-hover:text-marigold-400">{arrow}</span></span>
                <span className="mt-1 block text-sm text-white/50">{l.d}</span>
              </a>
            ))}
          </div>
        </div>

        {/* The empty shelf: a price tag that reads 404 and a bag with nothing in it. */}
        <div aria-hidden className="lost-in relative order-1 mx-auto w-full max-w-[200px] sm:max-w-[320px] lg:max-w-[440px] [animation-delay:.08s] lg:order-2">
          <div className="relative aspect-square">
            <div className="absolute inset-[8%] rounded-[2.5rem] bg-gradient-to-br from-white/[0.09] to-white/[0.02] ring-1 ring-white/10" />
            <svg viewBox="0 0 400 400" className="absolute inset-0 h-full w-full">
              <defs>
                <linearGradient id="bag" x1="0" x2="1" y1="0" y2="1"><stop offset="0" stopColor="#F2A900" /><stop offset="1" stopColor="#e07b00" /></linearGradient>
              </defs>
              <ellipse cx="200" cy="318" rx="96" ry="12" fill="#000" opacity=".35" className="lost-shadow" />
              <g className="lost-bob">
                <path d="M160 150c0-32 18-52 40-52s40 20 40 52" fill="none" stroke="#F2A900" strokeWidth="11" strokeLinecap="round" />
                <path d="M118 140h164l14 160a14 14 0 0 1-14 15H118a14 14 0 0 1-14-15z" fill="url(#bag)" />
                <path d="M118 140h164l3 34H115z" fill="#000" opacity=".12" />
                <circle cx="168" cy="214" r="7" fill="#14183a" /><circle cx="232" cy="214" r="7" fill="#14183a" />
                <path d="M176 258q24-16 48 0" fill="none" stroke="#14183a" strokeWidth="7" strokeLinecap="round" />
              </g>
              <g className="lost-swing" style={{ transformOrigin: "300px 120px" }}>
                <line x1="300" y1="120" x2="300" y2="150" stroke="#fff" strokeOpacity=".5" strokeWidth="2" />
                <g transform="translate(252 148)">
                  <path d="M10 0h76a10 10 0 0 1 10 10v44a10 10 0 0 1-10 10H10L0 32z" fill="#fff" />
                  <circle cx="14" cy="32" r="4" fill="#14183a" />
                  <text x="56" y="28" textAnchor="middle" fontSize="11" fontWeight="700" fill="#b8145a" letterSpacing="1.5">ERROR</text>
                  <text x="56" y="51" textAnchor="middle" fontSize="22" fontWeight="800" fill="#14183a">404</text>
                </g>
              </g>
              <g fill="#F2A900"><circle cx="86" cy="110" r="4" className="lost-twinkle" /><circle cx="330" cy="280" r="3" className="lost-twinkle [animation-delay:1s]" /><circle cx="70" cy="262" r="2.5" className="lost-twinkle [animation-delay:.5s]" /></g>
            </svg>
          </div>
        </div>
      </section>

      <footer className="relative z-10 border-t border-white/10 py-5 text-center text-sm text-white/40">
        Lost a store link? Ask the seller for their address, it looks like <span className="text-white/70">yourstore.kinyo.com</span>
      </footer>
    </main>
  );
}
