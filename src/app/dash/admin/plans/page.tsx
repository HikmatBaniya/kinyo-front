"use client";
import { useState } from "react";
import Shell from "@/components/Shell";
import { Badge, Button, ErrorText, Input, PageHeader, Panel, Skel } from "@/components/ui";
import { call, useLoad } from "@/lib/client";
import { AdminPlans, Catalogue, Plan, limitText, price } from "@/lib/plans";

type Draft = Omit<Plan, "id" | "stores"> & { id?: string };
const blank = (cat: Catalogue, sort: number): Draft => ({
  code: "", name: "", description: "", price_monthly: 0, sort, is_default: false, is_active: true,
  limits: Object.fromEntries(Object.keys(cat.limits).map((k) => [k, null])), features: {},
});

function PlanForm({ cat, init, onDone, onCancel }: { cat: Catalogue; init: Draft; onDone: () => void; onCancel: () => void }) {
  const [f, setF] = useState<Draft>(init);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => setF((x) => ({ ...x, [k]: v }));

  const save = async () => {
    setBusy(true); setErr("");
    const body = { name: f.name, description: f.description, price_monthly: f.price_monthly, limits: f.limits, features: f.features, is_default: f.is_default, is_active: f.is_active, sort: f.sort };
    try {
      if (f.id) await call(`/admin/plans/${f.id}`, { method: "PATCH", body });
      else await call("/admin/plans", { method: "POST", body: { ...body, code: f.code } });
      onDone();
    } catch (e) { setErr((e as Error).message); } finally { setBusy(false); }
  };

  return (
    <div className="space-y-5">
      <div className="grid gap-4 sm:grid-cols-2">
        <Input label="Name" value={f.name} onChange={(e) => set("name", e.target.value)} placeholder="Pro" />
        {f.id ? <Input label="Code" value={f.code} disabled hint="The code can't change after the plan is created." />
          : <Input label="Code" value={f.code} onChange={(e) => set("code", e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ""))} placeholder="pro" hint="Lowercase letters, numbers and hyphens." />}
        <Input label="Price per month (Rs.)" type="number" min={0} value={f.price_monthly} onChange={(e) => set("price_monthly", Number(e.target.value))} />
        <Input label="Order on the page" type="number" value={f.sort} onChange={(e) => set("sort", Number(e.target.value))} hint="Lower numbers show first." />
      </div>
      <Input label="Description" value={f.description} onChange={(e) => set("description", e.target.value)} placeholder="For growing shops." />

      <fieldset>
        <legend className="mb-2 text-sm font-medium text-ink-800">Limits <span className="font-normal text-ink-500">· leave empty for unlimited</span></legend>
        <div className="grid gap-4 sm:grid-cols-2">
          {Object.entries(cat.limits).map(([k, d]) => (
            <Input key={k} label={d.label} hint={d.description} type="number" min={0} placeholder="Unlimited"
              value={f.limits[k] ?? ""} onChange={(e) => set("limits", { ...f.limits, [k]: e.target.value === "" ? null : Number(e.target.value) })} />
          ))}
        </div>
      </fieldset>

      <fieldset>
        <legend className="mb-2 text-sm font-medium text-ink-800">Premium features</legend>
        <div className="grid gap-2 sm:grid-cols-2">
          {Object.entries(cat.features).map(([k, d]) => (
            <label key={k} className="flex cursor-pointer items-start gap-3 rounded-xl border border-ink-200 p-3 text-sm hover:border-ink-300">
              <input type="checkbox" checked={!!f.features[k]} onChange={(e) => set("features", { ...f.features, [k]: e.target.checked })} className="mt-0.5 h-4 w-4 accent-ink-900" />
              <span><span className="block font-semibold">{d.label}</span><span className="text-xs text-ink-500">{d.description}</span></span>
            </label>
          ))}
        </div>
      </fieldset>

      <div className="flex flex-wrap gap-5 text-sm">
        <label className="flex items-center gap-2"><input type="checkbox" checked={f.is_default} disabled={init.is_default} onChange={(e) => set("is_default", e.target.checked)} className="h-4 w-4 accent-ink-900" />Default plan for new stores</label>
        <label className="flex items-center gap-2"><input type="checkbox" checked={f.is_active} disabled={f.is_default} onChange={(e) => set("is_active", e.target.checked)} className="h-4 w-4 accent-ink-900" />Available to assign</label>
      </div>
      <ErrorText>{err}</ErrorText>
      <div className="flex gap-2">
        <Button busy={busy} onClick={save} disabled={!f.name || (!f.id && f.code.length < 2)}>{f.id ? "Save plan" : "Create plan"}</Button>
        <Button variant="ghost" onClick={onCancel}>Cancel</Button>
      </div>
    </div>
  );
}

function PlanCard({ p, cat, onEdit }: { p: Plan; cat: Catalogue; onEdit: () => void }) {
  return (
    <Panel className={`flex flex-col p-5 ${p.is_active ? "" : "opacity-60"}`}>
      <div className="flex items-start justify-between gap-2">
        <div>
          <h2 className="font-display text-xl font-bold">{p.name}</h2>
          <p className="text-sm text-ink-500">{p.description || " "}</p>
        </div>
        <div className="flex flex-col items-end gap-1">
          {p.is_default && <Badge v="active">default</Badge>}
          {!p.is_active && <Badge v="draft">hidden</Badge>}
        </div>
      </div>
      <p className="tnum mt-3 font-display text-2xl font-extrabold">{price(p.price_monthly)}</p>
      <p className="text-xs text-ink-500">{p.stores} store{p.stores === 1 ? "" : "s"} on this plan</p>
      <ul className="mt-4 space-y-1.5 text-sm">
        {Object.entries(cat.limits).map(([k, d]) => <li key={k} className="flex justify-between"><span className="text-ink-500">{d.label}</span><span className="tnum font-semibold">{limitText(p.limits[k])}</span></li>)}
      </ul>
      <ul className="mt-4 flex-1 space-y-1.5 border-t border-ink-100 pt-4 text-sm">
        {Object.entries(cat.features).map(([k, d]) => (
          <li key={k} className={p.features[k] ? "" : "text-ink-400 line-through"}>{p.features[k] ? "✓" : "✕"} {d.label}</li>
        ))}
      </ul>
      <Button variant="ghost" className="mt-5" onClick={onEdit}>Edit plan</Button>
    </Panel>
  );
}

export default function AdminPlansPage() {
  const { data, error, reload } = useLoad(() => call<AdminPlans>("/admin/plans"));
  const [editing, setEditing] = useState<Draft | null>(null);
  const done = () => { setEditing(null); reload(); };

  return (
    <Shell path="/admin/plans">
      <PageHeader title="Plans" sub="What each plan costs, how far a store can grow, and which features are premium.">
        {data && !editing && <Button variant="accent" onClick={() => setEditing(blank(data.catalogue, data.plans.length))}>New plan</Button>}
      </PageHeader>
      <ErrorText>{error}</ErrorText>
      {editing && data ? (
        <Panel className="mb-6 p-6">
          <h2 className="mb-5 font-display text-lg font-bold">{editing.id ? `Edit ${editing.name}` : "New plan"}</h2>
          <PlanForm cat={data.catalogue} init={editing} onDone={done} onCancel={() => setEditing(null)} />
        </Panel>
      ) : (
        <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
          {!data ? [0, 1, 2].map((i) => <Skel key={i} className="h-96 !rounded-2xl" />)
            : data.plans.map((p) => <PlanCard key={p.id} p={p} cat={data.catalogue} onEdit={() => setEditing({ ...p })} />)}
        </div>
      )}
      <p className="mt-6 text-sm text-ink-500">Changes apply to every store on the plan straight away. Stores already over a new limit keep what they have but can&apos;t add more. Set a single store&apos;s plan, expiry date or one-off features from its page under Stores.</p>
    </Shell>
  );
}
