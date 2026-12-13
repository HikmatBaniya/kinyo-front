"use client";
import { useState } from "react";
import { Button } from "@/components/ui";
import { call } from "@/lib/client";
import { useConfirm } from "@/components/ConfirmDialog";

type StoreStatus = "pending" | "active" | "suspended";

/** Approve / suspend / reinstate, shared with the store detail page. */
export default function StatusAction({ id, status, onDone }: { id: string; status: StoreStatus; onDone: () => void }) {
  const [busy, setBusy] = useState(false);
  const { ask: askConfirm, dialog: confirmDialog } = useConfirm();
  const act = (a: string) => async () => {
    if (a === "suspend" && !(await askConfirm({ title: "Suspend this store?", message: "Its storefront goes offline until you reinstate it.", confirmLabel: "Suspend", danger: true }))) return;
    setBusy(true);
    try { await call(`/admin/stores/${id}/${a}`, { method: "POST" }); onDone(); } finally { setBusy(false); }
  };
  if (status === "pending") return <>{confirmDialog}<Button variant="accent" busy={busy} onClick={act("approve")}>Approve</Button></>;
  if (status === "active") return <>{confirmDialog}<Button variant="ghost" busy={busy} onClick={act("suspend")}>Suspend</Button></>;
  return <Button variant="ghost" busy={busy} onClick={act("reinstate")}>Reinstate</Button>;
}
