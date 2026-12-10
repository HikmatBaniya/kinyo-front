import type { Metadata } from "next";
import { BackButton } from "@/components/Lost";
import { appUrl, marketingUrl } from "@/lib/routes";
import { getStoreCtx } from "@/lib/server";

export const metadata: Metadata = { title: "Store not found · Kinyo", robots: { index: false } };

/** No store at this address: unknown subdomain, unapproved or suspended store. */
export default async function StoreNotFound() {
  const { host, slug } = await getStoreCtx();
  const name = slug ?? host.split(".")[0]?.split(":")[0] ?? "";
  const shown = /^[a-z0-9-]{1,40}$/.test(name) && !["localhost", "app", "www"].includes(name) ? name : null;

  return (
    <main className="relative isolate grid min-h-[100svh] place-items-center overflow-hidden bg-ink-950 px-6 py-16 text-white">
      <div aria-hidden className="bg-grid-dark pointer-events-none absolute inset-0 [mask-image:radial-gradient(ellipse_70%_60%_at_50%_30%,#000_30%,transparent_100%)]" />
      <div aria-hidden className="pointer-events-none absolute -top-48 left-1/2 h-[480px] w-[760px] -translate-x-1/2 rounded-full bg-magenta-600/25 blur-[120px]" />

      <div className="lost-in relative w-full max-w-lg text-center">
        {/* A shopfront with the shutter down. */}
        <svg aria-hidden viewBox="0 0 220 150" className="mx-auto w-56">
          <path d="M30 50h160v88H30z" fill="#1e2352" />
          <path d="M20 26h180l-10 24H30z" fill="#F2A900" />
          <path d="M20 26h30l-6 24H30zM80 26h30l-4 24H84zM140 26h30l-2 24h-24z" fill="#b8145a" />
          <g className="lost-shutter">
            <rect x="46" y="62" width="128" height="76" rx="3" fill="#2d3370" />
            {[72, 84, 96, 108, 120].map((y) => <line key={y} x1="50" x2="170" y1={y} y2={y} stroke="#14183a" strokeWidth="3" />)}
          </g>
          <g className="lost-swing" style={{ transformOrigin: "110px 58px" }}>
            <line x1="96" y1="58" x2="110" y2="70" stroke="#fff" strokeOpacity=".6" strokeWidth="1.5" /><line x1="124" y1="58" x2="110" y2="70" stroke="#fff" strokeOpacity=".6" strokeWidth="1.5" />
            <rect x="82" y="70" width="56" height="22" rx="4" fill="#fff" />
            <text x="110" y="85" textAnchor="middle" fontSize="11" fontWeight="800" fill="#14183a" letterSpacing="1">CLOSED</text>
          </g>
          <line x1="8" x2="212" y1="139" y2="139" stroke="#fff" strokeOpacity=".15" strokeWidth="2" />
        </svg>

        <h1 className="mt-8 font-display text-[clamp(2rem,5vw,3rem)] font-extrabold leading-tight tracking-tight">
          No store lives here <span className="font-serif font-medium italic text-marigold-400">yet.</span>
        </h1>
        {shown && <p className="mt-4"><code className="rounded-lg bg-white/[0.07] px-2.5 py-1 font-mono text-sm text-white/70 ring-1 ring-white/10">{shown}</code></p>}
        <p className="mx-auto mt-4 max-w-sm leading-relaxed text-white/60">
          The address may be mistyped, or the store is waiting for approval or has been paused by its owner.
        </p>

        <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
          <a href={appUrl("/register")} className="inline-flex items-center gap-2 rounded-full bg-marigold-500 px-6 py-3.5 font-semibold text-ink-950 shadow-[0_10px_30px_-8px] shadow-marigold-500/60 transition hover:-translate-y-0.5 hover:bg-marigold-400">
            {shown ? `Claim ${shown} for your store` : "Start your own store"}
          </a>
          <a href={marketingUrl()} className="inline-flex items-center rounded-full bg-white/10 px-6 py-3.5 font-semibold ring-1 ring-white/15 transition hover:bg-white/15">Go to Kinyo</a>
        </div>
        <BackButton fallback={marketingUrl()} className="mx-auto mt-4 inline-flex items-center gap-1.5 px-3 py-2 text-sm font-semibold text-white/50 transition hover:text-white" />
      </div>
    </main>
  );
}
