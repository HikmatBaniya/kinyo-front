"use client";
import { useState } from "react";
import { Button, ErrorText, Panel } from "@/components/ui";
import { call, useLoad } from "@/lib/client";
import { AdminPlans, StorePlan, limitText } from "@/lib/plans";

type Override = "plan" | "on" | "off";

/** The store's plan, usage against its limits, and the superadmin's controls to change them. */
export default function StorePlanPanel({ storeId, plan, onSaved }: { storeId: string; plan: StorePlan; onSaved: () => void }) {
  const { data } = useLoad(() => call<AdminPlans>("/admin/plans"));
  const [editing, setEditing] = useState(false);
  const [planId, setPlanId] = useState(plan.plan.id);
  const [until, setUntil] = useState(plan.expires_at?.slice(0, 10) ?? "");
  const [ov, setOv] = useState<Record<string, Override>>(
    Object.fromEntries(Object.entries(plan.overrides).map(([k, v]) => [k, v ? "on" : "off"])));
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const cat = data?.catalogue;

  const save = async () => {
    setBusy(true); setErr("");
    const def = data?.plans.find((p) => p.is_default);
    try {
      await call(`/admin/stores/${storeId}/plan`, {
        method: "PUT",
        body: {
          plan_id: planId === def?.id ? null : planId,
          // end of the chosen day, Nepal time
          expires_at: until ? new Date(`${until}T23:59:59+05:45`).toISOString() : null,
          feature_overrides: Object.fromEntries(Object.entries(ov).filter(([, v]) => v !== "plan").map(([k, v]) => [k, v === "on"])),
        },
      });
      setEditing(false); onSaved();
    } catch (e) { setErr((e as Error).message); } finally { setBusy(false); }
  };

  return (
    <Panel className="p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h3 className="font-display text-lg font-bold">Plan: {plan.plan.name}</h3>
          <p className="text-sm text-ink-500">
            {plan.expired ? "The assigned plan expired, so the store is back on the default plan."
              : plan.expires_at ? `Until ${new Date(plan.expires_at).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" })}` : "No end date"}
          </p>
        </div>
        {!editing && <Button variant="ghost" onClick={() => setEditing(true)}>Change</Button>}
      </div>

      {cat && <div className="mt-4 space-y-3">
        {Object.entries(cat.limits).map(([k, d]) => {
          const used = plan.usage[k] ?? 0, cap = plan.limits[k];
          const pct = cap == null ? 0 : Math.min(100, (used / Math.max(cap, 1)) * 100);
          return (
            <div key={k} className="text-sm">
              <div className="flex justify-between"><span className="text-ink-500">{d.label}</span><span className="tnum font-semibold">{used} / {limitText(cap)}</span></div>
              {cap != null && <div className="mt-1 h-1.5 rounded-full bg-ink-100"><div className={`h-full rounded-full ${pct >= 100 ? "bg-magenta-500" : "bg-ink-800"}`} style={{ width: `${pct}%` }} /></div>}
            </div>
          );
        })}
        {!editing && <ul className="flex flex-wrap gap-1.5 pt-1">
          {Object.entries(cat.features).map(([k, d]) => (
            <li key={k} title={plan.overrides[k] != null ? "Set for this store only" : undefined}
              className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${plan.features[k] ? "bg-leaf-100 text-leaf-600" : "bg-ink-100 text-ink-400 line-through"}`}>
              {d.label}{plan.overrides[k] != null && " *"}
            </li>
          ))}
        </ul>}
      </div>}

      {editing && cat && data && (
        <div className="mt-5 space-y-4 border-t border-ink-100 pt-5 text-sm">
          <label className="block"><span className="mb-1.5 block font-medium">Plan</span>
            <select value={planId} onChange={(e) => setPlanId(e.target.value)} className="h-10 w-full rounded-xl border border-ink-200 bg-white px-3">
              {data.plans.filter((p) => p.is_active || p.id === planId).map((p) => <option key={p.id} value={p.id}>{p.name}{p.is_default ? " (default)" : ""}</option>)}
            </select>
          </label>
          <label className="block"><span className="mb-1.5 block font-medium">Ends on <span className="font-normal text-ink-500">· empty for no end date</span></span>
            <input type="date" value={until} onChange={(e) => setUntil(e.target.value)} className="h-10 w-full rounded-xl border border-ink-200 bg-white px-3" />
            <span className="mt-1 block text-xs text-ink-500">After this day the store goes back to the default plan.</span>
          </label>
          <fieldset>
            <legend className="mb-1.5 font-medium">Exceptions for this store</legend>
            <div className="space-y-1.5">
              {Object.entries(cat.features).map(([k, d]) => (
                <div key={k} className="flex items-center justify-between gap-3">
                  <span>{d.label}</span>
                  <select value={ov[k] ?? "plan"} onChange={(e) => setOv({ ...ov, [k]: e.target.value as Override })} className="h-8 rounded-lg border border-ink-200 bg-white px-2 text-xs">
                    <option value="plan">As the plan says</option><option value="on">Always on</option><option value="off">Always off</option>
                  </select>
                </div>
              ))}
            </div>
          </fieldset>
          <ErrorText>{err}</ErrorText>
          <div className="flex gap-2"><Button busy={busy} onClick={save}>Save</Button><Button variant="ghost" onClick={() => setEditing(false)}>Cancel</Button></div>
        </div>
      )}
    </Panel>
  );
}
