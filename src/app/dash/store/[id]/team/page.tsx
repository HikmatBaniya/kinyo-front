"use client";
import Dropdown from "@/components/Select";
import { useState } from "react";
import { useStoreId } from "@/components/StoreShell";
import { Avatar, Button, Card, ErrorText, Ico, Input, PageHeader, Panel, Skel, SkelRows, icons } from "@/components/ui";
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
      <PageHeader eyebrow="People" title="Team" sub="Give people the access they need and nothing more." />
      <div className="mb-6 grid gap-3 sm:grid-cols-3">
        {[["owner", "Owner", "Everything, including team and brand.", "bg-ink-900 text-white", icons.store], ["manager", "Manager", "Products, stock and orders. No team changes.", "bg-marigold-100 text-marigold-600", icons.receipt], ["staff", "Staff", "Sees the catalogue and updates stock. No prices.", "bg-magenta-100 text-magenta-600", icons.box]].map(([k, t, d, tone, ic]) => (
          <div key={k} className="dash-in rounded-2xl border border-ink-200 bg-white p-4">
            <div className="flex items-center gap-3"><span className={`grid h-9 w-9 place-items-center rounded-xl ${tone}`}><Ico d={ic} s={16} /></span><p className="font-display font-bold">{t}</p>
              {data ? <span className="tnum ml-auto rounded-full bg-ink-100 px-2 py-0.5 text-xs font-bold text-ink-600">{data.filter((m) => m.role === k).length}</span> : <Skel className="ml-auto h-5 w-7 !rounded-full" />}</div>
            <p className="mt-2 text-sm text-ink-500">{d}</p>
          </div>
        ))}
      </div>
      <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
        <ErrorText>{error}</ErrorText>
        <Panel className="dash-in h-fit divide-y divide-ink-100 overflow-hidden">
          <div className="px-5 py-4"><h2 className="font-display text-lg font-bold">Members</h2><p className="text-xs text-ink-500">{data?.length ?? 0} people can manage this store</p></div>
          {!data && !error && <SkelRows rows={3} label="Loading team" />}
          {data?.map((m) => (
            <div key={m.user_id} className="flex items-center justify-between gap-3 px-5 py-3.5 transition-colors hover:bg-ink-50/60">
              <div className="flex items-center gap-3">
                <Avatar name={m.full_name} size={40} />
                <div><p className="font-semibold">{m.full_name}</p><p className="text-sm text-ink-500">{m.email}</p></div>
              </div>
              <div className="text-right"><span className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-bold capitalize ${m.role === "owner" ? "bg-ink-900 text-white" : m.role === "manager" ? "bg-marigold-100 text-marigold-600" : "bg-magenta-100 text-magenta-600"}`}>{m.role}</span><p className="mt-1 hidden text-xs text-ink-500 sm:block">{roleNote[m.role]}</p></div>
            </div>
          ))}
        </Panel>
        <Card className="dash-in h-fit">
          <span className="grid h-10 w-10 place-items-center rounded-xl bg-leaf-100 text-leaf-600"><Ico d={icons.users} /></span>
          <h2 className="mt-3 font-display text-lg font-bold">Add a team member</h2>
          <p className="mb-4 text-sm text-ink-500">A helper for packing, a partner for orders.</p>
          <form onSubmit={invite} className="space-y-3">
            <div><Input label="Email" type="email" required value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} hint="They need a Kinyo account first." /></div>
            <div className="text-sm"><span className="mb-1.5 block font-medium text-ink-800">Role</span>
              <Dropdown label="Role" hideLabel highlight={false} value={f.role} onChange={(role) => setF({ ...f, role })} options={[
                { value: "staff", label: "Staff", hint: "Handles orders and stock" },
                { value: "manager", label: "Manager", hint: "Also edits products and sees analytics" },
              ]} /></div>
            <Button busy={busy} className="w-full">{busy ? "Adding…" : "Add member"}</Button>
          </form>
          <ErrorText>{err}</ErrorText>
        </Card>
      </div>
    </>
  );
}
