"use client";
import { useDebounce } from "@/lib/useDebounce";
import Pager, { usePager } from "@/components/Pager";
import { useEffect, useState } from "react";
import Shell from "@/components/Shell";
import { Avatar, Badge, Button, Empty, ErrorText, PageHeader, Panel, Pills, SkelRows } from "@/components/ui";
import { call, useLoad } from "@/lib/client";
import { dash } from "@/lib/routes";
import { useConfirm } from "@/components/ConfirmDialog";

type U = {
  id: string; email: string; full_name: string; is_active: boolean; is_platform_admin: boolean; created_at: string;
  sign_in: "password" | "google" | "password+google"; stores: { id: string; name: string; role: string }[]; is_me: boolean;
};
type Filter = "all" | "admins" | "inactive" | "no_store";

export default function UsersPage() {
  const { ask: askConfirm, dialog: confirmDialog } = useConfirm();
  const [q, setQ] = useState("");
  const [term, setTerm] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const debouncedQ = useDebounce(q);
  useEffect(() => setTerm(debouncedQ.trim()), [debouncedQ]);
  const { data, error, reload } = useLoad(() => call<U[]>(`/admin/users${term ? `?q=${encodeURIComponent(term)}` : ""}`), [term]);

  const rows = (data ?? []).filter((u) => filter === "all" || (filter === "admins" && u.is_platform_admin)
    || (filter === "inactive" && !u.is_active) || (filter === "no_store" && u.stores.length === 0));
  const pager = usePager(rows, `${filter}|${term}`);

  const change = async (u: U, body: Partial<Pick<U, "is_active" | "is_platform_admin">>, ask: string) => {
    if (!(await askConfirm({ title: "Are you sure?", message: ask, confirmLabel: "Yes, continue" }))) return;
    setBusy(u.id); setErr("");
    try { await call(`/admin/users/${u.id}`, { method: "PATCH", body }); reload(); }
    catch (e) { setErr((e as Error).message); } finally { setBusy(null); }
  };

  return (
    <Shell path="/admin/users">
      {confirmDialog}
      <PageHeader title="Users" sub="Everyone with a Kinyo account, and the stores they work in." />
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <Pills label="Show" value={filter} onChange={setFilter} options={[
          { v: "all", label: "All" }, { v: "admins", label: "Platform admins" }, { v: "inactive", label: "Deactivated" }, { v: "no_store", label: "No store" },
        ]} />
        <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search name or email" aria-label="Search users"
          className="h-10 min-w-[220px] flex-1 rounded-xl border border-ink-200 bg-white px-3 text-sm outline-none focus:border-ink-400" />
      </div>
      <ErrorText>{error || err}</ErrorText>
      <Panel className="overflow-hidden">
        <div className="overflow-x-auto"><table className="w-full min-w-[860px] text-left text-sm">
          <thead className="bg-ink-50/80 text-xs uppercase tracking-wider text-ink-500"><tr>
            <th className="px-5 py-3 font-semibold">User</th><th className="font-medium">Stores</th><th className="font-medium">Sign-in</th>
            <th className="font-medium">Joined</th><th className="font-medium">Status</th><th />
          </tr></thead>
          <tbody className="divide-y divide-ink-100">
            {pager.slice.map((u) => (
              <tr key={u.id} className={u.is_active ? "" : "bg-ink-50/60 text-ink-500"}>
                <td className="px-5 py-3"><span className="flex items-center gap-3"><Avatar name={u.full_name} size={34} />
                  <span><span className="block font-semibold">{u.full_name}{u.is_me && <span className="font-normal text-ink-500"> (you)</span>}</span><span className="text-xs text-ink-500">{u.email}</span></span></span></td>
                <td>{u.stores.length ? u.stores.map((s) => (
                  <a key={s.id} href={dash(`/admin/stores/${s.id}`)} className="mr-2 inline-block hover:underline">{s.name} <span className="text-xs capitalize text-ink-500">· {s.role}</span></a>
                )) : <span className="text-ink-400">—</span>}</td>
                <td className="text-ink-600">{u.sign_in === "google" ? "Google" : u.sign_in === "password" ? "Password" : "Password, Google"}</td>
                <td className="text-ink-500">{new Date(u.created_at).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" })}</td>
                <td className="space-x-1">{u.is_active ? <Badge v="active">active</Badge> : <Badge v="suspended">deactivated</Badge>}{u.is_platform_admin && <Badge v="confirmed">admin</Badge>}</td>
                <td className="whitespace-nowrap px-5 text-right">{!u.is_me && <>
                  <Button variant="ghost" busy={busy === u.id} onClick={() => change(u, { is_platform_admin: !u.is_platform_admin },
                    u.is_platform_admin ? `Remove platform admin rights from ${u.full_name}?` : `Make ${u.full_name} a platform admin? They'll see and change every store.`)}>
                    {u.is_platform_admin ? "Remove admin" : "Make admin"}</Button>
                  <Button variant="ghost" busy={busy === u.id} onClick={() => change(u, { is_active: !u.is_active },
                    u.is_active ? `Deactivate ${u.full_name}? They're signed out and can't sign in until you reactivate them. Their stores stay as they are.` : `Reactivate ${u.full_name}?`)}>
                    {u.is_active ? "Deactivate" : "Reactivate"}</Button>
                </>}</td>
              </tr>
            ))}
          </tbody>
        </table></div>
        <Pager {...pager} />
        {!data && !error && <SkelRows rows={6} label="Loading users" />}
        {data && rows.length === 0 && <Empty icon="users" title="No users match" />}
      </Panel>
      {data?.length === 500 && <p className="mt-3 text-xs text-ink-400">Showing the newest 500. Search to find others.</p>}
    </Shell>
  );
}
