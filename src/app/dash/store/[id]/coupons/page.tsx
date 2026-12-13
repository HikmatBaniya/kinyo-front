"use client";
import { useState } from "react";
import { useStoreId } from "@/components/StoreShell";
import { useToasts } from "@/components/list";
import { useConfirm } from "@/components/ConfirmDialog";
import { Button, Empty, ErrorText, PageHeader, Panel, SkelRows } from "@/components/ui";
import { Coupon, CouponStatus, MyStore, formatPrice } from "@/lib/api";
import { call, useLoad } from "@/lib/client";

const input = "h-10 w-full rounded-xl border border-ink-200 bg-white px-3 text-sm outline-none focus:border-ink-900 focus:ring-4 focus:ring-marigold-500/25 disabled:bg-ink-50 disabled:text-ink-500";
const label = "mb-1 block text-xs font-medium text-ink-600";

const STATUS: Record<CouponStatus, { text: string; cls: string }> = {
  active: { text: "Active", cls: "bg-emerald-100 text-emerald-700" },
  paused: { text: "Paused", cls: "bg-ink-100 text-ink-600" },
  scheduled: { text: "Starts soon", cls: "bg-marigold-100 text-marigold-600" },
  expired: { text: "Expired", cls: "bg-magenta-100 text-magenta-600" },
  used_up: { text: "Fully used", cls: "bg-magenta-100 text-magenta-600" },
};

type Form = { code: string; kind: "percent" | "fixed"; value: string; max: string; min: string; limit: string; from: string; to: string };
const blank: Form = { code: "", kind: "percent", value: "10", max: "", min: "", limit: "", from: "", to: "" };

const day = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString("en-CA") : ""); // yyyy-mm-dd in the browser's time zone
const shown = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }) : "");
const num = (v: string | null) => (v == null ? "" : String(Number(v)));
const toForm = (c: Coupon): Form => ({ code: c.code, kind: c.kind, value: num(c.value), max: num(c.max_discount), min: num(c.min_subtotal), limit: c.usage_limit == null ? "" : String(c.usage_limit), from: day(c.starts_at), to: day(c.expires_at) });
/** The start date opens at the first minute of that day and the end date closes at the last, in the seller's own time zone. */
const startOf = (d: string) => (d ? new Date(`${d}T00:00:00`).toISOString() : null);
const endOf = (d: string) => (d ? new Date(`${d}T23:59:59`).toISOString() : null);

function terms(c: Coupon) {
  const t: string[] = [];
  if (c.min_subtotal) t.push(`Min spend ${formatPrice(c.min_subtotal)}`);
  if (c.starts_at && c.status === "scheduled") t.push(`from ${shown(c.starts_at)}`);
  if (c.expires_at) t.push(`${c.status === "expired" ? "ended" : "until"} ${shown(c.expires_at)}`);
  return t.join(" · ");
}

function Editor({ initial, existing, storeId, onDone, toast }: {
  initial: Form; existing: Coupon | null; storeId: string; onDone: () => void; toast: (t: string, tone?: "ok" | "err") => void;
}) {
  const [f, setF] = useState(initial);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const set = (k: keyof Form) => (e: React.ChangeEvent<HTMLInputElement>) => setF({ ...f, [k]: e.target.value });
  const pct = f.kind === "percent";

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr("");
    if (!Number(f.value) || Number(f.value) <= 0) return setErr("Enter how much the coupon takes off.");
    if (pct && Number(f.value) > 100) return setErr("A percentage cannot be more than 100.");
    if (f.from && f.to && f.to < f.from) return setErr("The end date must be on or after the start date.");
    const body = {
      kind: f.kind, value: f.value, max_discount: pct && f.max ? f.max : null, min_subtotal: f.min || null,
      usage_limit: f.limit ? Number(f.limit) : null, starts_at: startOf(f.from), expires_at: endOf(f.to),
    };
    setBusy(true);
    try {
      if (existing) await call(`/store/coupons/${existing.id}`, { method: "PATCH", storeId, body });
      else await call("/store/coupons", { method: "POST", storeId, body: { ...body, code: f.code } });
      toast(existing ? `${existing.code} saved` : `${f.code.trim().toUpperCase()} created`);
      onDone();
    } catch (x) { setErr((x as Error).message); } finally { setBusy(false); }
  };

  return (
    <Panel className="mb-5 p-5">
      <form onSubmit={save} className="space-y-4">
        <h2 className="text-base font-semibold">{existing ? `Edit ${existing.code}` : "New coupon"}</h2>
        <div className="grid gap-4 sm:grid-cols-3">
          <label className="block"><span className={label}>Code customers type</span>
            <input autoFocus={!existing} required disabled={!!existing} value={f.code} onChange={set("code")} maxLength={32} placeholder="DASHAIN10" autoCapitalize="characters" className={`${input} uppercase placeholder:normal-case`} />
            <span className="mt-1 block text-xs text-ink-500">{existing ? "The code can’t change. Create a new one instead." : "Letters, numbers, dashes. Not case sensitive."}</span></label>
          <div><span className={label}>Takes off</span>
            <div className="flex h-10 overflow-hidden rounded-xl border border-ink-200" role="radiogroup" aria-label="Discount type">
              {([["percent", "Percentage"], ["fixed", "Fixed amount"]] as const).map(([k, t]) => (
                <button key={k} type="button" role="radio" aria-checked={f.kind === k} onClick={() => setF({ ...f, kind: k })}
                  className={`flex-1 text-sm font-semibold transition ${f.kind === k ? "bg-ink-900 text-white" : "bg-white text-ink-600 hover:bg-ink-50"}`}>{t}</button>
              ))}
            </div></div>
          <label className="block"><span className={label}>{pct ? "Percent off" : "Rupees off"}</span>
            <input required type="number" inputMode="decimal" min="0.01" max={pct ? 100 : undefined} step="any" value={f.value} onChange={set("value")} className={input} /></label>
        </div>
        <div className="grid gap-4 sm:grid-cols-3">
          {pct && <label className="block"><span className={label}>Most it can take off (optional)</span>
            <input type="number" inputMode="decimal" min="1" step="any" value={f.max} onChange={set("max")} placeholder="No limit" className={input} /></label>}
          <label className="block"><span className={label}>Minimum spend (optional)</span>
            <input type="number" inputMode="decimal" min="0" step="any" value={f.min} onChange={set("min")} placeholder="Any amount" className={input} /></label>
          <label className="block"><span className={label}>Times it can be used (optional)</span>
            <input type="number" inputMode="numeric" min="1" step="1" value={f.limit} onChange={set("limit")} placeholder="Unlimited" className={input} /></label>
        </div>
        <div className="grid gap-4 sm:grid-cols-3">
          <label className="block"><span className={label}>Starts (optional)</span><input type="date" value={f.from} onChange={set("from")} className={input} /></label>
          <label className="block"><span className={label}>Ends (optional)</span><input type="date" value={f.to} min={f.from || undefined} onChange={set("to")} className={input} />
            <span className="mt-1 block text-xs text-ink-500">Works until the end of this day.</span></label>
        </div>
        <ErrorText>{err}</ErrorText>
        <div className="flex gap-2"><Button type="submit" busy={busy}>{existing ? "Save changes" : "Create coupon"}</Button><Button type="button" variant="ghost" onClick={onDone}>Cancel</Button></div>
      </form>
    </Panel>
  );
}

function Row({ c, canEdit, storeId, onEdit, onChanged, toast }: {
  c: Coupon; canEdit: boolean; storeId: string; onEdit: () => void; onChanged: () => void; toast: (t: string, tone?: "ok" | "err") => void;
}) {
  const { ask, dialog } = useConfirm();
  const [busy, setBusy] = useState(false);
  const st = STATUS[c.status];
  const paused = c.status === "paused";

  const toggle = async () => {
    setBusy(true);
    try { await call(`/store/coupons/${c.id}`, { method: "PATCH", storeId, body: { active: paused } }); toast(paused ? `${c.code} is active again` : `${c.code} paused`); onChanged(); }
    catch (x) { toast((x as Error).message, "err"); } finally { setBusy(false); }
  };
  const remove = async () => {
    if (!(await ask({ title: `Delete ${c.code}?`, message: "Customers can no longer use it. Orders that already used it keep their discount.", confirmLabel: "Delete", danger: true }))) return;
    setBusy(true);
    try { await call(`/store/coupons/${c.id}`, { method: "DELETE", storeId }); toast(`${c.code} deleted`); onChanged(); }
    catch (x) { toast((x as Error).message, "err"); setBusy(false); }
  };
  const used = c.usage_limit != null ? `${c.used_count} of ${c.usage_limit} used` : `${c.used_count} used`;

  return (
    <li className="flex flex-wrap items-center gap-x-4 gap-y-2 px-5 py-4">
      {dialog}
      <span className="min-w-0 flex-1 basis-56">
        <span className="flex flex-wrap items-center gap-2"><span className="font-mono text-base font-bold tracking-wide">{c.code}</span><span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${st.cls}`}>{st.text}</span></span>
        <span className="mt-0.5 block text-sm text-ink-700">{c.summary}</span>
        {terms(c) && <span className="block text-xs text-ink-500">{terms(c)}</span>}
      </span>
      <span className="tnum text-sm text-ink-600">{used}</span>
      {canEdit && <span className="flex gap-1">
        <Button variant="ghost" disabled={busy} onClick={onEdit}>Edit</Button>
        <Button variant="ghost" busy={busy} onClick={toggle}>{paused ? "Resume" : "Pause"}</Button>
        <Button variant="ghost" disabled={busy} onClick={remove}>Delete</Button>
      </span>}
    </li>
  );
}

export default function Coupons() {
  const id = useStoreId();
  const { data, error, reload } = useLoad(() => call<Coupon[]>("/store/coupons", { storeId: id }), [id]);
  const { data: stores } = useLoad(() => call<MyStore[]>("/stores/mine"));
  const store = stores?.find((s) => s.id === id);
  const canEdit = store ? store.role !== "staff" : false;
  const { toast, toasts } = useToasts();
  const [editing, setEditing] = useState<Coupon | "new" | null>(null);
  const done = () => { setEditing(null); reload(); };

  return (
    <div className="mx-auto max-w-4xl">
      <PageHeader title="Coupons" sub="Discount codes customers type in their cart or at checkout. Delivery is never discounted.">
        {canEdit && !editing && <Button onClick={() => setEditing("new")}>New coupon</Button>}
      </PageHeader>
      <ErrorText>{error}</ErrorText>
      {editing && <Editor key={editing === "new" ? "new" : editing.id} initial={editing === "new" ? blank : toForm(editing)} existing={editing === "new" ? null : editing} storeId={id} onDone={done} toast={toast} />}
      <Panel className="overflow-hidden">
        {!data ? <SkelRows rows={3} avatar={false} label="Loading coupons" />
          : data.length === 0 ? <Empty icon="sparkle" title="No coupons yet" text={canEdit ? "Create a code like DASHAIN10 and share it with your customers." : "Owners and managers can create coupons."} />
            : <ul className="divide-y divide-ink-100">{data.map((c) => <Row key={c.id} c={c} canEdit={canEdit} storeId={id} onEdit={() => { setEditing(c); window.scrollTo({ top: 0, behavior: "smooth" }); }} onChanged={reload} toast={toast} />)}</ul>}
      </Panel>
      <p className="mt-3 text-xs text-ink-500">A cancelled order gives its use back. Pausing a coupon stops new use straight away, including carts that already have it.</p>
      {toasts}
    </div>
  );
}
