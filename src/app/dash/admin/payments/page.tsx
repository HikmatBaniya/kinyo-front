"use client";
import { useDebounce } from "@/lib/useDebounce";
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
  const [q, setQ] = useState("");
  const [statusF, setStatusF] = useState("");
  const [providerF, setProviderF] = useState("");
  const [sort, setSort] = useState("new");
  const [page, setPage] = useState(1);
  const [size, setSize] = useState(10);
  const storeMap = useMemo(() => new Map((stores ?? []).map((s) => [s.id, s.name])), [stores]);
  const storeName = (id: string) => storeMap.get(id) ?? `Store ${id.slice(0, 8)}…`;
  const statuses = useMemo(() => [...new Set((data ?? []).map((p) => p.status))], [data]);
  const providers = useMemo(() => [...new Set((data ?? []).map((p) => p.provider))], [data]);
  const dq = useDebounce(q);
  const filtered = useMemo(() => {
    const t = dq.trim().toLowerCase();
    const rows = (data ?? []).filter((p) => (!statusF || p.status === statusF) && (!providerF || p.provider === providerF) && (!t || [p.plan_name, storeMap.get(p.tenant_id), p.tenant_id, p.provider_ref, p.transaction_uuid, p.manual_note].some((v) => v?.toLowerCase().includes(t))));
    const ts = (p: Payment) => (p.created_at ? Date.parse(p.created_at) : 0);
    return rows.sort((x, y) => sort === "old" ? ts(x) - ts(y) : sort === "high" ? y.amount - x.amount : sort === "low" ? x.amount - y.amount : ts(y) - ts(x));
  }, [data, dq, statusF, providerF, sort, storeMap]);
  const pages = Math.max(1, Math.ceil(filtered.length / size));
  const pageRows = filtered.slice((Math.min(page, pages) - 1) * size, Math.min(page, pages) * size);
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
        <div className="grid gap-3 border-b border-ink-100 p-4 sm:grid-cols-2 lg:grid-cols-[2fr_1fr_1fr_1fr]">
          <input value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} placeholder="Search store, plan, reference…" className="h-10 rounded-xl border border-ink-200 px-3.5 text-sm focus:border-ink-900 focus:outline-none focus:ring-4 focus:ring-marigold-500/20" />
          <select value={statusF} onChange={(e) => { setStatusF(e.target.value); setPage(1); }} className="h-10 rounded-xl border border-ink-200 bg-white px-3 text-sm capitalize"><option value="">All statuses</option>{statuses.map((s) => <option key={s} value={s}>{s.replaceAll("_", " ")}</option>)}</select>
          <select value={providerF} onChange={(e) => { setProviderF(e.target.value); setPage(1); }} className="h-10 rounded-xl border border-ink-200 bg-white px-3 text-sm capitalize"><option value="">All providers</option>{providers.map((s) => <option key={s} value={s}>{s}</option>)}</select>
          <select value={sort} onChange={(e) => { setSort(e.target.value); setPage(1); }} className="h-10 rounded-xl border border-ink-200 bg-white px-3 text-sm"><option value="new">Newest first</option><option value="old">Oldest first</option><option value="high">Amount: high → low</option><option value="low">Amount: low → high</option></select>
        </div>
        <div className="hidden grid-cols-[2fr_1fr_1fr_auto] gap-4 border-b border-ink-100 bg-ink-50/60 px-5 py-3 text-xs font-bold uppercase tracking-[0.14em] text-ink-500 md:grid"><span>Payment / store</span><span>Date</span><span className="text-right">Amount</span><span className="w-28 text-right">Status</span></div>
        {!data ? <div className="space-y-3 p-5"><Skel className="h-12" /><Skel className="h-12" /></div> : filtered.length === 0 ? <p className="p-10 text-center text-sm text-ink-500">{data.length ? "No payments match these filters." : "No subscription payments have been started."}</p> : (
          <div className="divide-y divide-ink-100">{pageRows.map((p) => (
            <div key={p.id} className="grid grid-cols-[1fr_auto] items-start gap-x-4 gap-y-1 px-5 py-4 text-sm transition hover:bg-ink-50/50 md:grid-cols-[2fr_1fr_1fr_auto] md:items-center">
              <div className="min-w-0">
                <p className="font-semibold">{p.plan_name} <span className="ml-1 rounded-md bg-ink-100 px-1.5 py-0.5 text-[11px] font-medium capitalize text-ink-600">{p.provider}</span></p>
                <a href={dash(`/admin/stores/${p.tenant_id}`)} className="mt-0.5 block truncate text-xs text-ink-600 hover:underline">{storeName(p.tenant_id)}</a>
                <p className="mt-1 truncate font-mono text-[11px] text-ink-400" title={p.provider_ref || p.transaction_uuid}>{p.provider_ref || p.transaction_uuid}</p>
                {p.manual_note && <p className="mt-1 text-xs text-ink-500">{p.manual_note}</p>}
                {p.failure_reason && <p className="mt-1 text-xs text-magenta-600">{p.failure_reason}</p>}
              </div>
              <p className="order-last col-span-2 text-xs text-ink-500 md:order-none md:col-span-1">{p.created_at ? new Date(p.created_at).toLocaleString() : "—"}</p>
              <p className="text-right font-bold tabular-nums">Rs. {p.amount.toLocaleString("en-IN")}</p>
              <span className={`col-span-2 justify-self-end rounded-full px-2.5 py-1 text-xs font-semibold capitalize md:col-span-1 md:w-28 md:text-center ${p.status === "paid" ? "bg-leaf-600/10 text-leaf-600" : p.status === "failed" || p.status === "verification_error" ? "bg-magenta-600/10 text-magenta-600" : "bg-marigold-500/15 text-marigold-600"}`}>{p.status.replaceAll("_", " ")}</span>
            </div>
          ))}</div>
        )}
        {filtered.length > 0 && <div className="flex flex-wrap items-center justify-between gap-3 border-t border-ink-100 px-5 py-3 text-sm text-ink-600">
          <div className="flex items-center gap-2"><span>Showing {(page - 1) * size + 1}–{Math.min(page * size, filtered.length)} of {filtered.length}</span><select value={size} onChange={(e) => { setSize(Number(e.target.value)); setPage(1); }} className="h-8 rounded-lg border border-ink-200 bg-white px-2 text-xs">{[10, 25, 50, 100].map((n) => <option key={n} value={n}>{n} / page</option>)}</select></div>
          <div className="flex items-center gap-1">
            <button type="button" disabled={page <= 1} onClick={() => setPage(page - 1)} className="rounded-lg border border-ink-200 px-3 py-1.5 font-medium hover:bg-ink-50 disabled:opacity-40">Prev</button>
            <span className="px-2 tabular-nums">{page} / {pages}</span>
            <button type="button" disabled={page >= pages} onClick={() => setPage(page + 1)} className="rounded-lg border border-ink-200 px-3 py-1.5 font-medium hover:bg-ink-50 disabled:opacity-40">Next</button>
          </div>
        </div>}
      </Panel>
      <p className="mt-3 text-xs text-ink-500">Online payments are marked paid only after provider verification. Manual entries are recorded by the superadmin with a unique reference.</p>
    </Shell>
  );
}
