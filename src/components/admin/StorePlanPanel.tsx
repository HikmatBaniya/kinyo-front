"use client";
import { useState } from "react";
import { Button, ErrorText, Panel } from "@/components/ui";
import { call, useLoad } from "@/lib/client";
import { AdminPlans, StorePlan, limitText, price } from "@/lib/plans";

type Override = "plan" | "on" | "off";
type Ends = "none" | "1m" | "3m" | "1y" | "custom";

const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const addMonths = (n: number) => { const d = new Date(); d.setMonth(d.getMonth() + n); return iso(d); };
const ENDS: { v: Ends; label: string; date?: () => string }[] = [
  { v: "none", label: "No end date" }, { v: "1m", label: "1 month", date: () => addMonths(1) },
  { v: "3m", label: "3 months", date: () => addMonths(3) }, { v: "1y", label: "1 year", date: () => addMonths(12) },
  { v: "custom", label: "Pick a date" },
];
const longDate = (s: string) => new Date(s.length === 10 ? `${s}T00:00` : s).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });

const Check = () => <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M5 12l5 5 9-10" /></svg>;
const Lock = () => <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M6 11h12v9H6zM8.5 11V8a3.5 3.5 0 017 0v3" /></svg>;

/** Three-way switch: follow the plan, or force a feature on or off for this store. */
function Segmented({ value, onChange, label }: { value: Override; onChange: (v: Override) => void; label: string }) {
  const opts: [Override, string][] = [["plan", "Plan"], ["on", "On"], ["off", "Off"]];
  return (
    <div role="radiogroup" aria-label={label} className="inline-flex shrink-0 rounded-lg bg-ink-100 p-0.5 text-xs font-semibold">
      {opts.map(([v, t]) => (
        <button key={v} type="button" role="radio" aria-checked={value === v} onClick={() => onChange(v)}
          className={`rounded-md px-2.5 py-1 transition-colors ${value === v
            ? v === "on" ? "bg-leaf-600 text-white shadow-sm" : v === "off" ? "bg-magenta-600 text-white shadow-sm" : "bg-white text-ink-900 shadow-sm"
            : "text-ink-500 hover:text-ink-900"}`}>{t}</button>
      ))}
    </div>
  );
}

/** The store's plan, usage against its limits, and the superadmin's controls to change them. */
export default function StorePlanPanel({ storeId, plan, onSaved }: { storeId: string; plan: StorePlan; onSaved: () => void }) {
  const { data } = useLoad(() => call<AdminPlans>("/admin/plans"));
  const [editing, setEditing] = useState(false);
  const [planId, setPlanId] = useState(plan.plan.id);
  const [ends, setEnds] = useState<Ends>(plan.expires_at ? "custom" : "none");
  const [until, setUntil] = useState(plan.expires_at?.slice(0, 10) ?? "");
  const [ov, setOv] = useState<Record<string, Override>>(
    Object.fromEntries(Object.entries(plan.overrides).map(([k, v]) => [k, v ? "on" : "off"])));
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const cat = data?.catalogue;
  const chosen = data?.plans.find((p) => p.id === planId);

  const pickEnds = (e: (typeof ENDS)[number]) => { setEnds(e.v); if (e.v === "none") setUntil(""); else if (e.date) setUntil(e.date()); };
  const cancel = () => {
    setPlanId(plan.plan.id); setEnds(plan.expires_at ? "custom" : "none"); setUntil(plan.expires_at?.slice(0, 10) ?? "");
    setOv(Object.fromEntries(Object.entries(plan.overrides).map(([k, v]) => [k, v ? "on" : "off"]))); setErr(""); setEditing(false);
  };
  const save = async () => {
    if (ends !== "none" && !until) { setErr("Pick an end date, or choose No end date."); return; }
    setBusy(true); setErr("");
    const def = data?.plans.find((p) => p.is_default);
    try {
      await call(`/admin/stores/${storeId}/plan`, {
        method: "PUT",
        body: {
          plan_id: planId === def?.id ? null : planId,
          // end of the chosen day, Nepal time
          expires_at: ends !== "none" && until ? new Date(`${until}T23:59:59+05:45`).toISOString() : null,
          feature_overrides: Object.fromEntries(Object.entries(ov).filter(([, v]) => v !== "plan").map(([k, v]) => [k, v === "on"])),
        },
      });
      setEditing(false); onSaved();
    } catch (e) { setErr((e as Error).message); } finally { setBusy(false); }
  };

  const status = plan.expired
    ? { text: "Expired, now on the default plan", cls: "bg-magenta-100 text-magenta-600" }
    : plan.expires_at ? { text: `Ends ${longDate(plan.expires_at)}`, cls: "bg-marigold-100 text-marigold-600" }
      : { text: "No end date", cls: "bg-ink-100 text-ink-600" };

  return (
    <Panel className="overflow-hidden">
      {/* header */}
      <div className="flex items-start justify-between gap-3 border-b border-ink-100 bg-gradient-to-br from-ink-900 to-ink-800 px-5 py-4 text-white">
        <div className="min-w-0">
          <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-ink-300">Plan</p>
          <p className="mt-0.5 flex flex-wrap items-baseline gap-x-2 font-display text-2xl font-extrabold">
            {plan.plan.name}<span className="text-sm font-semibold text-marigold-400">{price(plan.plan.price_monthly)}</span>
          </p>
          <span className={`mt-2 inline-block rounded-full px-2.5 py-0.5 text-xs font-semibold ${status.cls}`}>{status.text}</span>
        </div>
        {!editing && <button type="button" onClick={() => setEditing(true)} className="shrink-0 rounded-xl bg-white/10 px-3.5 py-2 text-sm font-semibold hover:bg-white/20">Change</button>}
      </div>

      {!editing ? (
        <div className="space-y-5 p-5">
          {/* usage */}
          {cat && <div className="grid grid-cols-2 gap-3">
            {Object.entries(cat.limits).map(([k, d]) => {
              const used = plan.usage[k] ?? 0, cap = plan.limits[k];
              const pct = cap == null ? 0 : Math.min(100, (used / Math.max(cap, 1)) * 100);
              const full = cap != null && used >= cap;
              return (
                <div key={k} className="rounded-xl border border-ink-100 bg-ink-50/50 p-3">
                  <p className="text-xs font-medium text-ink-500">{d.label}</p>
                  <p className="tnum mt-1 font-display text-xl font-extrabold">{used}<span className="text-sm font-semibold text-ink-400"> / {limitText(cap)}</span></p>
                  {cap == null ? <p className="mt-2 text-[11px] font-semibold text-leaf-600">No limit</p>
                    : <div className="mt-2 h-1.5 rounded-full bg-ink-200/70"><div className={`h-full rounded-full ${full ? "bg-magenta-600" : pct > 80 ? "bg-marigold-500" : "bg-ink-800"}`} style={{ width: `${Math.max(pct, 3)}%` }} /></div>}
                  {full && <p className="mt-1 text-[11px] font-semibold text-magenta-600">At the limit</p>}
                </div>
              );
            })}
          </div>}

          {/* features */}
          {cat && <div>
            <p className="mb-2 text-xs font-bold uppercase tracking-wider text-ink-500">Features</p>
            <ul className="space-y-1.5">
              {Object.entries(cat.features).map(([k, d]) => {
                const on = plan.features[k], forced = plan.overrides[k] != null;
                return (
                  <li key={k} className="flex items-center gap-2.5 text-sm">
                    <span className={`grid h-5 w-5 shrink-0 place-items-center rounded-full ${on ? "bg-leaf-100 text-leaf-600" : "bg-ink-100 text-ink-400"}`}>{on ? <Check /> : <Lock />}</span>
                    <span className={on ? "text-ink-900" : "text-ink-400"}>{d.label}</span>
                    {forced && <span className="ml-auto rounded-full bg-marigold-100 px-2 py-px text-[10px] font-bold uppercase tracking-wide text-marigold-600">This store only</span>}
                  </li>
                );
              })}
            </ul>
          </div>}
        </div>
      ) : cat && data && (
        <div className="space-y-6 p-5">
          {/* plan picker */}
          <fieldset>
            <legend className="mb-2 text-sm font-semibold">Plan</legend>
            <div className="grid gap-2">
              {data.plans.filter((p) => p.is_active || p.id === planId).map((p) => {
                const sel = p.id === planId;
                return (
                  <label key={p.id} className={`flex cursor-pointer items-center gap-3 rounded-xl border-2 px-3.5 py-2.5 transition-colors ${sel ? "border-marigold-500 bg-marigold-100/40" : "border-ink-100 hover:border-ink-200"}`}>
                    <input type="radio" name="plan" checked={sel} onChange={() => setPlanId(p.id)} className="sr-only" />
                    <span className={`grid h-4 w-4 shrink-0 place-items-center rounded-full border-2 ${sel ? "border-marigold-500" : "border-ink-300"}`}>{sel && <span className="h-2 w-2 rounded-full bg-marigold-500" />}</span>
                    <span className="min-w-0 flex-1">
                      <span className="block font-semibold">{p.name}
                        {p.is_default && <span className="ml-1.5 text-xs font-normal text-ink-500">default</span>}
                        {p.id === plan.plan.id && <span className="ml-1.5 text-xs font-normal text-ink-500">· current</span>}
                      </span>
                      <span className="text-xs text-ink-500">{Object.entries(cat.limits).map(([k, d]) => `${limitText(p.limits[k])} ${d.label.toLowerCase()}`).join(" · ")}</span>
                    </span>
                    <span className="tnum shrink-0 text-sm font-bold">{price(p.price_monthly)}</span>
                  </label>
                );
              })}
            </div>
          </fieldset>

          {/* end date */}
          <fieldset>
            <legend className="mb-2 text-sm font-semibold">How long</legend>
            <div className="flex flex-wrap gap-1.5">
              {ENDS.map((e) => (
                <button key={e.v} type="button" onClick={() => pickEnds(e)}
                  className={`rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors ${ends === e.v ? "border-ink-900 bg-ink-900 text-white" : "border-ink-200 text-ink-600 hover:border-ink-400"}`}>{e.label}</button>
              ))}
            </div>
            {ends !== "none" && (
              <div className="mt-3 flex flex-wrap items-center gap-3">
                <input type="date" value={until} min={iso(new Date())} onChange={(e) => { setUntil(e.target.value); setEnds("custom"); }} aria-label="End date"
                  className="h-10 rounded-xl border border-ink-200 bg-white px-3 text-sm outline-none focus:border-ink-900" />
                {until && <span className="text-xs text-ink-500">Back to the default plan after {longDate(until)}</span>}
              </div>
            )}
          </fieldset>

          {/* per-store exceptions */}
          <fieldset>
            <legend className="mb-1 text-sm font-semibold">Exceptions for this store</legend>
            <p className="mb-3 text-xs text-ink-500">Leave on Plan to follow {chosen?.name ?? "the plan"}, or force a feature on or off for this store only.</p>
            <ul className="divide-y divide-ink-100 rounded-xl border border-ink-100">
              {Object.entries(cat.features).map(([k, d]) => {
                const inPlan = !!chosen?.features[k];
                return (
                  <li key={k} className="flex items-center gap-3 px-3.5 py-2.5">
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-medium">{d.label}</span>
                      <span className={`text-[11px] ${inPlan ? "text-leaf-600" : "text-ink-400"}`}>{inPlan ? `Included in ${chosen?.name}` : `Not in ${chosen?.name ?? "this plan"}`}</span>
                    </span>
                    <Segmented label={d.label} value={ov[k] ?? "plan"} onChange={(v) => setOv({ ...ov, [k]: v })} />
                  </li>
                );
              })}
            </ul>
          </fieldset>

          <ErrorText>{err}</ErrorText>
          <div className="flex items-center justify-end gap-2 border-t border-ink-100 pt-4">
            <Button variant="ghost" onClick={cancel}>Cancel</Button>
            <Button busy={busy} onClick={save}>Save plan</Button>
          </div>
        </div>
      )}
    </Panel>
  );
}
