export default function Logo({ light = false, className = "" }: { light?: boolean; className?: string }) {
  return (
    <span className={`inline-flex items-center gap-2 font-display text-xl font-extrabold ${light ? "text-white" : "text-ink-900"} ${className}`}>
      <svg width="26" height="26" viewBox="0 0 26 26" aria-hidden>
        <rect width="26" height="26" rx="7" fill="#F2A900" />
        <path d="M8 6v14M8 13l7-7M10.5 11.5L17 20" stroke="#14183A" strokeWidth="2.6" strokeLinecap="round" fill="none" />
      </svg>
      kinyo
    </span>
  );
}
