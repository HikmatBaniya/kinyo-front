"use client";
import Shell from "@/components/Shell";
import { ErrorText, PageHeader, Panel, Skel } from "@/components/ui";
import { call, useLoad } from "@/lib/client";
import { dash } from "@/lib/routes";
import { FormEvent, useMemo, useState } from "react";
import Select from "@/components/Select";

type Payment = { id: string; tenant_id: string; provider: string; status: string; plan_name: string; amount: number; currency: string; provider_ref: string | null; transaction_uuid: string; failure_reason: string | null; manual_note: string | null; subscription_end: string | null; created_at: string | null };
type Store = { id: string; name: string };
type Plan = { id: string; name: string; price_monthly: number; is_active: boolean; is_default: boolean };

export default function AdminPaymentsPage() {
  const { data, error, reload } = useLoad<Payment[]>(() => call<Payment[]>("/admin/payments"));
  const { data: stores } = useLoad<Store[]>(() => call<Store[]>("/admin/stores"));
  const { data: plansData } = useLoad<{ plans: Plan[] }>(() => call<{ plans: Plan[] }>("/admin/plans"));
  const plans = useMemo(() => plansData?.plans.filter((p) => p.is_active && !p.is_default) ?? [], [plansData]);
  const [tenantId, setTenantId] = useState("");
  const [planId, setPlanId] = useState("");
  const [amount, setAmount] = useState("");
  const [termMonths, setTermMonths] = useState("1");
  const [reference, setReference] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [formError, setFormError] = useState("");
  const [success, setSuccess] = useState("");
  const chosenPlan = plans.find((p) => p.id === planId);
  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault(); setBusy(true); setFormError(""); setSuccess("");
    try {
      await call("/admin/payments/manual", { method: "POST", body: { tenant_id: tenantId, plan_id: planId, amount: Number(amount), term_months: Number(termMonths), reference: reference.trim(), note: note.trim() } });
      setSuccess("Manual payment recorded and subscription updated."); setReference(""); setNote(""); setTenantId(""); setPlanId(""); setAmount(""); setTermMonths("1"); setDialogOpen(false); reload();
    } catch (err) { setFormError((err as Error).message); }
    finally { setBusy(false); }
  };
  return (
    <Shell path="/admin/payments">
      <PageHeader title="Subscription payments" sub="Review online checkouts and record subscription payments completed outside the app." />
      <ErrorText>{error}</ErrorText>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>{success && <p role="status" className="text-sm font-medium text-leaf-600">{success}</p>}{formError && <p role="alert" className="text-sm text-magenta-600">{formError}</p>}</div>
        <button type="button" onClick={() => { setFormError(""); setDialogOpen(true); }} disabled={!stores?.length || !plans.length} className="rounded-xl bg-ink-900 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-ink-800 disabled:cursor-not-allowed disabled:opacity-50">Record manual payment</button>
      </div>
      {dialogOpen && <div className="fixed inset-0 z-[100] flex items-end justify-center sm:items-center sm:p-4" role="dialog" aria-modal="true" aria-labelledby="manual-payment-title">
        <button type="button" aria-label="Close dialog" onClick={() => !busy && setDialogOpen(false)} className="dialog-fade absolute inset-0 cursor-default bg-ink-950/55 backdrop-blur-sm" />
        <div className="dialog-pop relative max-h-[92svh] w-full max-w-2xl overflow-y-auto rounded-t-3xl bg-white shadow-2xl sm:rounded-3xl">
          <div className="flex items-start justify-between gap-4 bg-ink-900 px-6 py-5 text-white">
            <div><p className="text-xs font-bold uppercase tracking-[0.14em] text-marigold-400">Subscription ledger</p><h2 id="manual-payment-title" className="mt-1 font-display text-xl font-bold">Record a manual payment</h2><p className="mt-1 text-sm text-ink-300">For a payment confirmed outside Kinyo. The store plan updates when this is saved.</p></div>
            <button type="button" onClick={() => !busy && setDialogOpen(false)} aria-label="Close dialog" className="rounded-lg p-1.5 text-ink-300 hover:bg-white/10 hover:text-white">✕</button>
          </div>
          <form onSubmit={submit} className="grid gap-4 p-5 sm:grid-cols-2">
            <div className="sm:col-span-2"><Select<string> label="Store" value={tenantId} onChange={setTenantId} placeholder="Choose a store" options={(stores ?? []).map((s) => ({ value: s.id, label: s.name }))} /></div>
            <div><Select<string> label="Plan" value={planId} onChange={(value) => { setPlanId(value); const p = plans.find((item) => item.id === value); if (p) setAmount(String(p.price_monthly)); }} placeholder="Choose a paid plan" options={plans.map((p) => ({ value: p.id, label: p.name, hint: `Rs. ${p.price_monthly.toLocaleString("en-IN")} / month` }))} /></div>
            <label className="text-sm font-semibold">Amount (NPR)<input required min="0.01" step="0.01" type="number" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder={chosenPlan ? String(chosenPlan.price_monthly) : "0.00"} className="mt-1.5 block h-10 w-full rounded-xl border border-ink-200 px-3.5 text-sm font-normal focus:border-ink-900 focus:outline-none focus:ring-4 focus:ring-marigold-500/20" /></label>
            <label className="text-sm font-semibold">Term (months)<input required min="1" max="24" step="1" type="number" value={termMonths} onChange={(e) => setTermMonths(e.target.value)} className="mt-1.5 block h-10 w-full rounded-xl border border-ink-200 px-3.5 text-sm font-normal focus:border-ink-900 focus:outline-none focus:ring-4 focus:ring-marigold-500/20" /></label>
            <label className="text-sm font-semibold">Payment reference<input required minLength={3} maxLength={160} pattern="[A-Za-z0-9][A-Za-z0-9._/-]{2,159}" value={reference} onChange={(e) => setReference(e.target.value)} placeholder="Receipt or bank reference" className="mt-1.5 block h-10 w-full rounded-xl border border-ink-200 px-3.5 text-sm font-normal focus:border-ink-900 focus:outline-none focus:ring-4 focus:ring-marigold-500/20" /></label>
            <label className="text-sm font-semibold">Note (optional)<input maxLength={300} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Payment details" className="mt-1.5 block h-10 w-full rounded-xl border border-ink-200 px-3.5 text-sm font-normal focus:border-ink-900 focus:outline-none focus:ring-4 focus:ring-marigold-500/20" /></label>
            {formError && <p role="alert" className="sm:col-span-2 text-sm text-magenta-600">{formError}</p>}
            <div className="flex justify-end gap-2 border-t border-ink-100 pt-4 sm:col-span-2"><button type="button" disabled={busy} onClick={() => setDialogOpen(false)} className="rounded-xl border border-ink-200 px-4 py-2.5 text-sm font-semibold text-ink-700 hover:bg-ink-50 disabled:opacity-50">Cancel</button><button type="submit" disabled={busy || !tenantId || !planId} className="rounded-xl bg-ink-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-ink-800 disabled:opacity-50">{busy ? "Recording…" : "Record payment"}</button></div>
          </form>
        </div>
      </div>}
      <Panel className="overflow-hidden">
        <div className="grid grid-cols-[1fr_auto] gap-3 border-b border-ink-100 bg-ink-50/60 px-5 py-3 text-xs font-bold uppercase tracking-[0.14em] text-ink-500 sm:grid-cols-[1fr_auto_auto]"><span>Payment / store</span><span className="text-right">Amount</span><span className="hidden text-right sm:block">Status</span></div>
        {!data ? <div className="space-y-3 p-5"><Skel className="h-12" /><Skel className="h-12" /></div> : data.length === 0 ? <p className="p-6 text-center text-sm text-ink-500">No subscription payments have been started.</p> : (
          <div className="divide-y divide-ink-100">{data.map((p) => (
            <div key={p.id} className="grid grid-cols-[1fr_auto] items-center gap-3 px-5 py-4 text-sm sm:grid-cols-[1fr_auto_auto]">
              <div className="min-w-0"><p className="font-semibold">{p.plan_name} <span className="font-normal capitalize text-ink-500">· {p.provider === "manual" ? "Manual" : p.provider}</span></p><a href={dash(`/admin/stores/${p.tenant_id}`)} className="mt-0.5 block truncate text-xs text-ink-500 underline">Store {p.tenant_id}</a><p className="mt-1 break-all font-mono text-[11px] text-ink-400">{p.provider_ref || p.transaction_uuid}</p><p className="mt-1 text-xs text-ink-400">{p.created_at ? new Date(p.created_at).toLocaleString() : ""}</p>{p.manual_note && <p className="mt-1 text-xs text-ink-500">{p.manual_note}</p>}{p.failure_reason && <p className="mt-1 text-xs text-magenta-600">{p.failure_reason}</p>}</div>
              <p className="text-right font-bold">Rs. {p.amount.toLocaleString("en-IN")}</p><p className={`col-span-2 text-right text-xs font-semibold capitalize sm:col-span-1 ${p.status === "paid" ? "text-leaf-600" : p.status === "failed" || p.status === "verification_error" ? "text-magenta-600" : "text-marigold-600"}`}>{p.status.replaceAll("_", " ")}</p>
            </div>
          ))}</div>
        )}
      </Panel>
      <p className="mt-3 text-xs text-ink-500">Online payments are marked paid only after provider verification. Manual entries are recorded by the superadmin with a unique reference.</p>
    </Shell>
  );
}
