"use client";
import { useEffect, useMemo, useState } from "react";
import { useStoreId } from "@/components/StoreShell";
import PlanSummary from "@/components/PlanSummary";
import { PageHeader, Panel, Skel } from "@/components/ui";
import { call, useLoad } from "@/lib/client";
import { ApiError } from "@/lib/api";
import { Catalogue, Plan, limitText, price, useStorePlan } from "@/lib/plans";
import { useToasts } from "@/components/list";
import { useConfirm } from "@/components/ConfirmDialog";

type Available = { catalogue: Catalogue; plans: Omit<Plan, "stores" | "is_active" | "sort">[] };
type PaymentOptions = { payments_enabled: boolean; can_manage_payments: boolean; providers: { khalti: boolean; esewa: boolean }; esewa_status?: "ok" | "disabled" | "unreachable" };
type Payment = { id: string; provider: string; status: string; plan_name: string; amount: number; currency: string; provider_ref: string | null; manual_note: string | null; subscription_end: string | null; expires_at: string | null; failure_reason: string | null; created_at: string | null };

export default function Billing() {
  const id = useStoreId();
  const current = useStorePlan(id);
  const { data } = useLoad(() => call<Available>("/store/plans", { storeId: id }), [id]);
  const { data: paymentOptions } = useLoad(() => call<PaymentOptions>("/payments/options", { storeId: id }), [id]);
  const { data: history, reload: reloadHistory } = useLoad<Payment[]>(() => call<Payment[]>("/payments/history", { storeId: id }), [id]);
  const [selectedPlanId, setSelectedPlanId] = useState<string | null>(null);
  const selectedPlan = useMemo(() => data?.plans.find((plan) => plan.id === selectedPlanId) ?? null, [data, selectedPlanId]);
  const [paying, setPaying] = useState(false);
  const [verifyingId, setVerifyingId] = useState<string | null>(null);
  const { toast, toasts } = useToasts();
  useEffect(() => {
    const result = new URLSearchParams(window.location.search).get("payment");
    if (result === "paid") toast("Payment verified. Your subscription is active.");
    else if (result === "pending") toast("The payment provider has not confirmed the result yet. Check the payment status before trying again.", "err");
    else if (result) toast(`Payment ${result.replaceAll("_", " ")}. Check payment history for details.`, "err");
  }, []);
  const verifyPayment = async (paymentId: string) => {
    setVerifyingId(paymentId);
    try {
      const result = await call<Payment>(`/payments/${paymentId}/verify`, { method: "POST", storeId: id });
      reloadHistory();
      if (result.status === "paid") { window.history.replaceState(null, "", window.location.pathname); window.location.reload(); }
      else if (result.status === "pending" || result.status === "verification_error") toast(result.failure_reason || "The provider has not confirmed this payment yet. Check again shortly.", "err");
      else if (result.status === "cancelled" || result.status === "failed") toast("No completed payment was found. You can safely start a new checkout.");
      else toast(`Payment ${result.status.replaceAll("_", " ")}.`, "err");
    } catch (e) { toast((e as Error).message, "err"); }
    finally { setVerifyingId(null); }
  };
  const { ask, dialog: confirmDialog } = useConfirm();
  const cancelPayment = async (paymentId: string) => {
    if (!(await ask({ title: "Cancel this payment attempt?", message: "Only do this if you did not complete payment on the provider's page.", confirmLabel: "Cancel payment", cancelLabel: "Keep it", danger: true }))) return;
    setVerifyingId(paymentId);
    try {
      const result = await call<Payment>(`/payments/${paymentId}/cancel`, { method: "POST", storeId: id });
      reloadHistory();
      if (result.status === "paid") { window.location.reload(); return; }
      toast("Payment attempt cancelled. You can start a new checkout.");
    } catch (e) { toast((e as Error).message, "err"); }
    finally { setVerifyingId(null); }
  };
  // Browsers restore this page from cache when the user comes back from a provider page that failed to load.
  useEffect(() => {
    const reset = () => { setPaying(false); reloadHistory(); };
    window.addEventListener("pageshow", reset);
    return () => window.removeEventListener("pageshow", reset);
  }, []);
  const beginPayment = async (provider: "khalti" | "esewa") => {
    if (!selectedPlan) return;
    setPaying(true);
    try {
      const payment = await call<{ checkout_url: string | null; provider_ref: string | null; status: string; form?: Record<string, string> }>("/payments/checkout", { method: "POST", storeId: id, body: { plan_id: selectedPlan.id, provider } });
      if (payment.status === "paid") { window.location.reload(); return; }
      if (provider === "khalti" && payment.checkout_url) { window.location.assign(payment.checkout_url); return; }
      if (provider === "esewa" && payment.checkout_url && payment.form) {
        const form = document.createElement("form"); form.method = "POST"; form.action = payment.checkout_url;
        Object.entries(payment.form).forEach(([name, value]) => { const input = document.createElement("input"); input.type = "hidden"; input.name = name; input.value = value; form.appendChild(input); });
        document.body.appendChild(form);
        // If the provider page never loads, don't leave the buttons disabled forever.
        window.setTimeout(() => { setPaying(false); reloadHistory(); }, 20000);
        try { form.submit(); }
        catch {
          document.body.removeChild(form);
          setPaying(false);
          toast("eSewa could not be opened. Check its status in payment history before retrying.", "err");
          window.setTimeout(() => reloadHistory(), 1500);
        }
        return;
      }
      reloadHistory();
      throw new Error(payment.status === "failed" ? "The provider could not start checkout. Please retry shortly." : "The payment provider did not return checkout details.");
    } catch (e) {
      const err = e as ApiError;
      if (err.status === 409) {
        toast(err.message || "A previous payment attempt is still being checked. Use Check status in payment history before starting another checkout.", "err");
        reloadHistory();
      } else toast(err.message, "err");
      setPaying(false);
    }
  };
  return (
    <div className="mx-auto max-w-5xl">
      {confirmDialog}
      <PageHeader title="Billing" sub="Manage your subscription, compare plans, and choose how you want to upgrade." />

      <Panel className="mb-8 overflow-hidden">
        <h2 className="border-b border-ink-100 bg-ink-50/60 px-5 py-3 text-xs font-bold uppercase tracking-[0.14em] text-ink-500">Current plan</h2>
        {current ? <PlanSummary plan={current} /> : <div className="p-5"><Skel className="h-6 w-40" /><Skel className="mt-4 h-16 !rounded-xl" /></div>}
      </Panel>

      <div className="mb-4 flex flex-wrap items-end justify-between gap-2">
        <div>
          <h2 className="font-display text-lg font-bold">Choose a plan</h2>
          <p className="mt-1 text-sm text-ink-500">Select a plan to see upgrade options. Your current plan stays active until a change is confirmed.</p>
        </div>
        {paymentOptions?.payments_enabled && (paymentOptions.providers.khalti || paymentOptions.providers.esewa) && <span className="rounded-full bg-leaf-100 px-3 py-1 text-xs font-semibold text-leaf-600">Secure online payments</span>}
      </div>


      <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
        {!data ? [0, 1, 2].map((i) => <Skel key={i} className="h-80 !rounded-2xl" />) : data.plans.map((p) => {
          const mine = current?.plan.id === p.id;
          const chosen = selectedPlanId === p.id;
          return (
            <Panel key={p.id} className={`flex flex-col p-5 transition-all ${mine ? "ring-2 ring-marigold-500" : chosen ? "ring-2 ring-ink-900" : ""}`}>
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
              <button type="button" disabled={mine || p.is_default} onClick={() => setSelectedPlanId(chosen ? null : p.id)} aria-pressed={chosen}
                className={`mt-5 w-full rounded-xl px-4 py-2.5 text-sm font-semibold transition-colors disabled:cursor-default ${mine ? "border border-ink-200 bg-ink-50 text-ink-500" : chosen ? "bg-ink-900 text-white" : "border border-ink-200 bg-white text-ink-900 hover:border-ink-400 hover:bg-ink-50"}`}>
                {mine ? "Current plan" : p.is_default ? "Default plan" : chosen ? "Selected for upgrade" : "Choose this plan"}
              </button>
            </Panel>
          );
        })}
      </div>

      {selectedPlan && paymentOptions?.payments_enabled && (
        <Panel className="mt-8 overflow-hidden">
          <div className="border-b border-ink-100 bg-ink-50/60 px-5 py-4">
            <p className="text-xs font-bold uppercase tracking-[0.14em] text-ink-500">Upgrade selection</p>
            <div className="mt-1 flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="font-display text-xl font-bold">{selectedPlan.name}</h2>
              <span className="tnum font-display text-lg font-extrabold">{price(selectedPlan.price_monthly)}</span>
            </div>
          </div>
          <div className="grid gap-5 p-5 md:grid-cols-[1fr_auto] md:items-center">
            <div>
              <p className="font-semibold">Choose a payment method</p>
              <p className="mt-1 text-sm text-ink-500">Checkout is processed securely by the selected provider. Your plan changes only after the server verifies payment. If eSewa does not open, check its status in Payment history before retrying.</p>
              {paymentOptions?.can_manage_payments ? <div className="mt-4 flex flex-wrap gap-3">
                <button type="button" disabled={paying || !paymentOptions?.providers.khalti} onClick={() => beginPayment("khalti")} aria-label="Pay with Khalti" className="inline-flex min-w-36 items-center justify-center gap-2 rounded-xl border border-ink-200 bg-white px-4 py-3 text-sm font-bold text-ink-900 hover:bg-ink-50 disabled:cursor-not-allowed disabled:opacity-50">
                  <span className="grid h-6 w-6 place-items-center rounded-md bg-[#5c2d91] text-xs font-extrabold text-white">K</span> Khalti
                </button>
                <button type="button" disabled={paying || !paymentOptions?.providers.esewa} onClick={() => beginPayment("esewa")} aria-label="Pay with eSewa" className="inline-flex min-w-36 items-center justify-center gap-2 rounded-xl border border-ink-200 bg-white px-4 py-3 text-sm font-bold text-ink-900 hover:bg-ink-50 disabled:cursor-not-allowed disabled:opacity-50">
                  <span className="grid h-6 w-6 place-items-center rounded-md bg-[#60bb46] text-xs font-extrabold text-white">e</span> eSewa
                </button>
              </div> : null}
              {paymentOptions?.can_manage_payments && paymentOptions.payments_enabled && !paymentOptions.providers.esewa && (paymentOptions.esewa_status === "unreachable"
                ? <p role="status" className="mt-2 rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-800">eSewa&apos;s payment server isn&apos;t responding right now, so we can&apos;t open eSewa checkout. This is on eSewa&apos;s side and usually clears within a few minutes. Refresh to try again, or pay with Khalti now.</p>
                : <p className="mt-2 text-xs text-ink-500">eSewa payments aren&apos;t available for this plan right now. Please pay with Khalti.</p>)}
              {paymentOptions && !paymentOptions.can_manage_payments && <p className="mt-3 text-sm text-ink-500">Only the store owner can start or manage subscription payments.</p>}
            </div>
            <div className="rounded-xl bg-marigold-100/70 p-4 text-sm md:max-w-xs">
              <p className="font-semibold text-ink-900">Want to upgrade now?</p>
              <p className="mt-1 text-ink-600">The Kinyo team can still help with this plan while online payments are being set up.</p>
              <p className="mt-3 font-semibold text-ink-900">Contact the Kinyo team and mention this plan.</p>
            </div>
          </div>
        </Panel>
      )}

      <Panel className="mt-8 p-5 text-sm">
        <h2 className="font-display text-base font-bold">Prefer to request a plan change?</h2>
        <p className="mt-1 text-ink-600">You can continue to contact the Kinyo team to request an upgrade. We&apos;ll keep this option available alongside self-service payments.</p>
        <p className="mt-2 font-semibold text-ink-900">Contact the Kinyo team to request a plan change.</p>
        <p className="mt-3 text-ink-500">If you move to a smaller plan, you keep everything you already have, but can&apos;t add more past the new limits.</p>
      </Panel>

      <Panel className="mt-8 overflow-hidden">
        <div className="border-b border-ink-100 bg-ink-50/60 px-5 py-3"><h2 className="text-xs font-bold uppercase tracking-[0.14em] text-ink-500">Payment history</h2></div>
        {!history ? <div className="p-5"><Skel className="h-12" /></div> : history.length === 0 ? <p className="p-5 text-sm text-ink-500">No subscription payments yet.</p> : <div className="divide-y divide-ink-100">{history.map((payment) => <div key={payment.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 text-sm"><div><p className="font-semibold">{payment.plan_name} <span className="font-normal capitalize text-ink-500">· {payment.provider === "manual" ? "Manual" : payment.provider}</span></p><p className="mt-1 text-xs text-ink-500">{payment.created_at ? new Date(payment.created_at).toLocaleString() : ""}{payment.provider_ref ? ` · ${payment.provider_ref}` : ""}</p>{payment.manual_note && <p className="mt-1 text-xs text-ink-500">{payment.manual_note}</p>}{payment.failure_reason && <p className="mt-1 text-xs text-magenta-600">{payment.failure_reason}</p>}</div><div className="flex items-center gap-3"><div className="text-right"><p className="font-bold">Rs. {payment.amount.toLocaleString("en-IN")}</p><p className={`text-xs font-semibold ${payment.status === "paid" ? "text-leaf-600" : payment.status === "failed" || payment.status === "cancelled" ? "text-magenta-600" : "text-marigold-600"}`}>{payment.status.replaceAll("_", " ")}</p></div>{payment.provider !== "manual" && ["pending", "verification_error"].includes(payment.status) && <><button type="button" disabled={verifyingId === payment.id} onClick={() => verifyPayment(payment.id)} className="rounded-lg border border-ink-200 px-3 py-2 text-xs font-semibold hover:bg-ink-50 disabled:opacity-50">{verifyingId === payment.id ? "Checking…" : "Check status"}</button><button type="button" disabled={verifyingId === payment.id} onClick={() => cancelPayment(payment.id)} className="rounded-lg border border-magenta-200 px-3 py-2 text-xs font-semibold text-magenta-600 hover:bg-magenta-50 disabled:opacity-50">Cancel</button></>}</div></div>)}</div>}
      </Panel>
      {toasts}
    </div>
  );
}
