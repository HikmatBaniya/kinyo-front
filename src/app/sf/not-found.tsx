import { BackButton, LostPath } from "@/components/Lost";
import { getStoreCtx } from "@/lib/server";

/** A missing product or page inside a store: keeps the store's header, colours and footer. */
export default async function StorePageNotFound() {
  const { prefix } = await getStoreCtx();
  const home = prefix || "/";
  return (
    <section className="lost-in mx-auto flex max-w-xl flex-col items-center py-10 text-center sm:py-16">
      <div aria-hidden className="relative h-44 w-44">
        <div className="absolute inset-0 rounded-full opacity-[0.12]" style={{ background: "var(--brand)" }} />
        <svg viewBox="0 0 160 160" className="absolute inset-0 h-full w-full">
          <g className="lost-swing" style={{ transformOrigin: "80px 34px" }}>
            <path d="M80 34c0-8 6-12 12-12s10 5 10 10c0 7-8 9-14 14L80 52" fill="none" stroke="var(--brand)" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" />
            <path d="M80 52 28 92a6 6 0 0 0 4 11h96a6 6 0 0 0 4-11z" fill="none" stroke="var(--brand)" strokeWidth="6" strokeLinejoin="round" />
          </g>
          <text x="80" y="140" textAnchor="middle" fontSize="15" fontWeight="800" fill="var(--brand)" letterSpacing="3" opacity=".6">404</text>
        </svg>
      </div>
      <h1 className="mt-6 font-display text-3xl font-extrabold tracking-tight text-ink-900 sm:text-4xl">Nothing on this hanger</h1>
      <p className="mt-3 max-w-sm text-ink-500">This item may have sold out, been taken down, or the link has a typo. Plenty more on the shelves though.</p>
      <div className="mt-3"><LostPath className="bg-ink-100 text-ink-500" /></div>
      <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
        <a href={home} className="inline-flex items-center gap-2 rounded-[var(--r)] px-6 py-3 font-semibold shadow-sm transition hover:-translate-y-0.5 hover:opacity-95" style={{ background: "var(--brand)", color: "var(--on-brand)" }}>
          Continue shopping
        </a>
        <a href={`${prefix}/track`} className="inline-flex items-center rounded-[var(--r)] border border-ink-200 bg-surface px-6 py-3 font-semibold text-ink-800 transition hover:border-ink-400">Track an order</a>
        <BackButton fallback={home} className="inline-flex items-center gap-1.5 px-3 py-3 font-semibold text-ink-500 transition hover:text-ink-900" />
      </div>
    </section>
  );
}
