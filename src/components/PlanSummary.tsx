"use client";
import { StorePlan, limitText, price } from "@/lib/plans";

const FEATURE_LABELS: Record<string, string> = {
  analytics_full: "Full analytics history",
  exports: "Excel exports",
  custom_design: "Advanced design",
  collections: "Categories",
  free_shipping: "Free shipping rule",
};
const LIMIT_LABELS: Record<string, string> = { products: "Products", staff: "Team members" };

/** Small marker next to a premium control the store's plan doesn't include. */
export function PremiumTag() {
  return <span className="ml-1.5 rounded-full bg-marigold-100 px-1.5 py-px text-[10px] font-bold uppercase tracking-wide text-marigold-600">Premium</span>;
}

/** The seller's view of their plan: what it includes and how close they are to each limit. */
export default function PlanSummary({ plan }: { plan: StorePlan }) {
  const expiry = plan.expires_at ? new Date(plan.expires_at) : null;
  const daysLeft = expiry ? Math.ceil((expiry.getTime() - Date.now()) / 86_400_000) : null;
  const expiryLabel = expiry?.toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });
  return (
    <div className="px-5 py-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <p className="font-display text-xl font-bold">{plan.plan.name} <span className="text-sm font-normal text-ink-500">· {price(plan.plan.price_monthly)}</span></p>
        <p className="text-xs text-ink-500">
          {plan.expired ? "Your previous plan ended." : expiryLabel ? `Plan ends ${expiryLabel}` : ""}
        </p>
      </div>
      {!plan.expired && expiryLabel && daysLeft !== null && daysLeft <= 30 && (
        <div className={`mt-3 rounded-xl px-4 py-3 text-sm ${daysLeft <= 7 ? "bg-magenta-100 text-magenta-600" : "bg-marigold-100 text-ink-800"}`} role="status">
          <p className="font-semibold">{daysLeft <= 0 ? "Your plan ends today" : `Your plan ends in ${daysLeft} ${daysLeft === 1 ? "day" : "days"}`}</p>
          <p className="mt-0.5">Renew by {expiryLabel} to keep your current plan features. Plans do not renew automatically.</p>
        </div>
      )}
      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        {Object.entries(LIMIT_LABELS).map(([k, label]) => {
          const used = plan.usage[k] ?? 0, cap = plan.limits[k];
          const pct = cap == null ? 0 : Math.min(100, (used / Math.max(cap, 1)) * 100);
          return (
            <div key={k} className="text-sm">
              <div className="flex justify-between"><span className="text-ink-500">{label}</span><span className="tnum font-semibold">{used} of {limitText(cap)}</span></div>
              {cap != null && <div className="mt-1.5 h-1.5 rounded-full bg-ink-100"><div className={`h-full rounded-full ${pct >= 100 ? "bg-magenta-600" : "bg-ink-800"}`} style={{ width: `${pct}%` }} /></div>}
            </div>
          );
        })}
      </div>
      <ul className="mt-4 flex flex-wrap gap-1.5">
        {Object.entries(FEATURE_LABELS).map(([k, label]) => (
          <li key={k} className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${plan.features[k] ? "bg-leaf-100 text-leaf-600" : "bg-ink-100 text-ink-400"}`}>
            {plan.features[k] ? "✓" : "🔒"} {label}
          </li>
        ))}
      </ul>
    </div>
  );
}
