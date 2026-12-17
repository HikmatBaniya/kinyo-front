"use client";
import { useState } from "react";
import { useBusy } from "@/lib/client";
import { Spinner } from "../ui";
import { useCart } from "./CartProvider";

export default function QuickAdd({ variantId }: { variantId: string }) {
  const { add } = useCart();
  const [err, setErr] = useState("");
  const [busy, run] = useBusy();
  return (
    <div>
      <button type="button" disabled={busy} aria-busy={busy} onClick={() => run(async () => setErr((await add(variantId)) ?? ""))} className="flex w-full items-center justify-center gap-2 py-2 text-xs font-bold sm:py-1.5 sm:text-sm disabled:opacity-70" style={{ background: "var(--brand)", color: "var(--on-brand)", borderRadius: "var(--btn-r)" }}>{busy ? <><Spinner />Adding…</> : "Add to cart"}</button>
      {err && <p role="alert" className="mt-1 text-xs text-magenta-600">{err}</p>}
    </div>
  );
}
