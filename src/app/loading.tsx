/** App-wide route loader. Fades in after a short delay, so fast navigations never flash it. */
export default function Loading() {
  return (
    <div role="status" aria-live="polite" className="k-loader fixed inset-0 z-[100] grid place-items-center bg-white/85 backdrop-blur-sm">
      <div aria-hidden className="k-bar fixed inset-x-0 top-0 h-[3px] overflow-hidden bg-marigold-100"><span /></div>
      <div className="flex flex-col items-center">
        <div className="relative h-16 w-16">
          <span aria-hidden className="k-ring absolute -inset-3 rounded-[1.6rem] border-2 border-marigold-300" />
          <svg viewBox="0 0 26 26" className="relative h-16 w-16 drop-shadow-[0_10px_24px_rgba(242,169,0,.45)]" aria-hidden>
            <rect width="26" height="26" rx="7" fill="#F2A900" />
            <path className="k-draw" pathLength={1} d="M8 6v14M8 13l7-7M10.5 11.5L17 20" stroke="#14183A" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" fill="none" />
          </svg>
        </div>
        <p className="mt-6 flex items-center gap-1 text-sm font-semibold text-ink-500">
          Loading<span className="k-dots"><i>.</i><i>.</i><i>.</i></span>
        </p>
      </div>
    </div>
  );
}
