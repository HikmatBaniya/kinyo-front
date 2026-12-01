"use client";
import { useState } from "react";
import { useStoreId } from "@/components/StoreShell";
import { Button, Card, ErrorText, Input, PageHeader, Panel } from "@/components/ui";
import { Member } from "@/lib/api";
import { call, useBusy, useLoad } from "@/lib/client";

const roleNote: Record<string, string> = { owner: "Full access", manager: "Products, stock and orders", staff: "View catalogue, update stock" };

export default function Team() {
  const id = useStoreId();
  const { data, error, reload } = useLoad(() => call<Member[]>("/store/members", { storeId: id }), [id]);
  const [f, setF] = useState({ email: "", role: "staff" });
  const [err, setErr] = useState("");

  const [busy, run] = useBusy();
  async function invite(e: React.FormEvent) {
    e.preventDefault(); setErr("");
    await run(async () => {
      try { await call("/store/members", { storeId: id, body: f }); setF({ email: "", role: "staff" }); reload(); }
      catch (e) { setErr((e as Error).message); }
    });
  }
  return (
    <>
      <PageHeader title="Team" sub="Give people the access they need and nothing more." />
      <div className="max-w-2xl space-y-4">
        <ErrorText>{error}</ErrorText>
        <Panel className="divide-y divide-ink-100">
          {data?.map((m) => (
            <div key={m.user_id} className="flex items-center justify-between px-5 py-3.5">
              <div className="flex items-center gap-3">
                <span className="grid h-9 w-9 place-items-center rounded-full bg-ink-100 text-sm font-bold text-ink-700">{m.full_name.slice(0, 1).toUpperCase()}</span>
                <div><p className="font-semibold">{m.full_name}</p><p className="text-sm text-ink-500">{m.email}</p></div>
              </div>
              <div className="text-right"><p className="text-sm font-semibold capitalize">{m.role}</p><p className="text-xs text-ink-500">{roleNote[m.role]}</p></div>
            </div>
          ))}
        </Panel>
        <Card>
          <h2 className="mb-3 font-semibold">Add a team member</h2>
          <form onSubmit={invite} className="flex flex-wrap items-end gap-3">
            <div className="min-w-56 flex-1"><Input label="Email" type="email" required value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} hint="They need a Kinyo account first." /></div>
            <label className="text-sm"><span className="mb-1.5 block font-medium text-ink-800">Role</span>
              <select className="rounded-lg border border-ink-200 bg-white px-3 py-2.5" value={f.role} onChange={(e) => setF({ ...f, role: e.target.value })}><option value="staff">Staff</option><option value="manager">Manager</option></select></label>
            <Button busy={busy} className="mb-5">{busy ? "Adding…" : "Add member"}</Button>
          </form>
          <ErrorText>{err}</ErrorText>
        </Card>
      </div>
    </>
  );
}
