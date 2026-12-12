"use client";
import { useState } from "react";
import { Button } from "@/components/ui";
import { call } from "@/lib/client";

type StoreStatus = "pending" | "active" | "suspended";

/** Approve / suspend / reinstate, shared with the store detail page. */
export default function StatusAction({ id, status, onDone }: { id: string; status: StoreStatus; onDone: () => void }) {
  const [busy, setBusy] = useState(false);
  const act = (a: string) => async () => {
    if (a === "suspend" && !confirm("Suspend this store? Its storefront goes offline until you reinstate it.")) return;
    setBusy(true);
    try { await call(`/admin/stores/${id}/${a}`, { method: "POST" }); onDone(); } finally { setBusy(false); }
  };
  if (status === "pending") return <Button variant="accent" busy={busy} onClick={act("approve")}>Approve</Button>;
  if (status === "active") return <Button variant="ghost" busy={busy} onClick={act("suspend")}>Suspend</Button>;
  return <Button variant="ghost" busy={busy} onClick={act("reinstate")}>Reinstate</Button>;
}
