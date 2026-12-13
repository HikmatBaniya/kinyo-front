"use client";

import { useEffect, useState } from "react";
import { useStoreId } from "@/components/StoreShell";
import { Panel } from "@/components/ui";
import { dash } from "@/lib/routes";

type Result = "paid" | "pending" | "failed" | "cancelled" | "verification_error";

const copy: Record<Result, { eyebrow: string; title: string; body: string }> = {
  paid: {
    eyebrow: "Payment confirmed",
    title: "Your subscription is active",
    body: "Your payment was verified successfully. Your selected plan is now active for this store.",
  },
  pending: {
    eyebrow: "Payment processing",
    title: "We’re waiting for provider confirmation",
    body: "Your plan will update after the provider confirms payment. Check Billing history before starting another checkout.",
  },
  failed: {
    eyebrow: "Payment not completed",
    title: "No successful payment was confirmed",
    body: "You can return to Billing and try again. If your wallet was charged, contact support before making another payment.",
  },
  cancelled: {
    eyebrow: "Payment cancelled",
    title: "The checkout was cancelled",
    body: "No subscription change was made. You can return to Billing to try again.",
  },
  verification_error: {
    eyebrow: "Payment needs review",
    title: "We couldn’t verify this payment yet",
    body: "Your subscription has not been changed. Check the payment status in Billing history or contact support before retrying.",
  },
};

export default function BillingResultPage() {
  const id = useStoreId();
  const [status, setStatus] = useState<Result>("pending");

  useEffect(() => {
    const value = new URLSearchParams(window.location.search).get("payment");
    if (value && value in copy) setStatus(value as Result);
  }, []);

  const result = copy[status];
  const success = status === "paid";

  return (
    <div className="mx-auto grid min-h-[65vh] max-w-3xl place-items-center py-10">
      <Panel className="w-full overflow-hidden">
        <div className={`px-6 py-8 text-center sm:px-10 ${success ? "bg-leaf-100/70" : status === "pending" ? "bg-marigold-100/70" : "bg-ink-50"}`}>
          <div className={`mx-auto grid h-16 w-16 place-items-center rounded-full text-3xl font-bold ${success ? "bg-leaf-600 text-white" : status === "pending" ? "bg-marigold-500 text-white" : "bg-ink-200 text-ink-700"}`} aria-hidden>
            {success ? "✓" : status === "pending" ? "…" : "!"}
          </div>
          <p className="mt-5 text-xs font-bold uppercase tracking-[0.16em] text-ink-500">{result.eyebrow}</p>
          <h1 className="mt-2 font-display text-2xl font-extrabold text-ink-950 sm:text-3xl">{result.title}</h1>
          <p className="mx-auto mt-3 max-w-xl text-sm leading-6 text-ink-600">{result.body}</p>
        </div>
        <div className="flex flex-wrap justify-center gap-3 border-t border-ink-100 p-5">
          <a href={dash(`/store/${id}/billing`)} className="rounded-xl bg-ink-900 px-5 py-3 text-sm font-semibold text-white hover:bg-ink-800">Go to billing</a>
          {success && <a href={dash(`/store/${id}`)} className="rounded-xl border border-ink-200 px-5 py-3 text-sm font-semibold text-ink-800 hover:bg-ink-50">Back to store dashboard</a>}
        </div>
      </Panel>
    </div>
  );
}
