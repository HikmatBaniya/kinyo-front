"use client";
import { useStoreId } from "@/components/StoreShell";
import PlanSummary from "@/components/PlanSummary";
import { PageHeader, Panel, Skel } from "@/components/ui";
import { call, useLoad } from "@/lib/client";
import { Catalogue, Plan, limitText, price, useStorePlan } from "@/lib/plans";

type Available = { catalogue: Catalogue; plans: Omit<Plan, "stores" | "is_active" | "sort">[] };

export default function Billing() {
  const id = useStoreId();
  const current = useStorePlan(id);
  const { data } = useLoad(() => call<Available>("/store/plans", { storeId: id }), [id]);

  return (
    <div className="mx-auto max-w-5xl">
      <PageHeader title="Billing" sub="Your plan, what it includes, and the other plans you can move to." />

      <Panel className="mb-8 overflow-hidden">
        <h2 className="border-b border-ink-100 bg-ink-50/60 px-5 py-3 text-xs font-bold uppercase tracking-[0.14em] text-ink-500">Current plan</h2>
        {current ? <PlanSummary plan={current} /> : <div className="p-5"><Skel className="h-6 w-40" /><Skel className="mt-4 h-16 !rounded-xl" /></div>}
      </Panel>

      <h2 className="mb-4 font-display text-lg font-bold">Compare plans</h2>
      <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
        {!data ? [0, 1, 2].map((i) => <Skel key={i} className="h-80 !rounded-2xl" />) : data.plans.map((p) => {
          const mine = current?.plan.id === p.id;
          return (
            <Panel key={p.id} className={`flex flex-col p-5 ${mine ? "ring-2 ring-marigold-500" : ""}`}>
              <div className="flex items-start justify-between gap-2">
                <h3 className="font-display text-xl font-bold">{p.name}</h3>
                {mine && <span className="rounded-full bg-marigold-100 px-2.5 py-0.5 text-xs font-bold text-marigold-600">Your plan</span>}
              </div>
              <p className="text-sm text-ink-500">{p.description || " "}</p>
              <p className="tnum mt-3 font-display text-2xl font-extrabold">{price(p.price_monthly)}</p>
              <ul className="mt-4 space-y-1.5 text-sm">
                {Object.entries(data.catalogue.limits).map(([k, d]) => (
                  <li key={k} className="flex justify-between"><span className="text-ink-500">{d.label}</span><span className="tnum font-semibold">{limitText(p.limits[k])}</span></li>
                ))}
              </ul>
              <ul className="mt-4 flex-1 space-y-1.5 border-t border-ink-100 pt-4 text-sm">
                {Object.entries(data.catalogue.features).map(([k, d]) => (
                  <li key={k} title={d.description} className={p.features[k] ? "" : "text-ink-400"}>{p.features[k] ? "✓" : "–"} {d.label}</li>
                ))}
              </ul>
            </Panel>
          );
        })}
      </div>

      <Panel className="mt-8 p-5 text-sm">
        <h2 className="font-display text-base font-bold">Changing your plan</h2>
        <p className="mt-1 text-ink-600">Plans are changed by the Kinyo team for now. Get in touch with the plan you want and we&apos;ll move your store over. Online payment is coming later.</p>
        <p className="mt-2 text-ink-500">If you move to a smaller plan, you keep everything you already have, but can&apos;t add more past the new limits.</p>
      </Panel>
    </div>
  );
}
