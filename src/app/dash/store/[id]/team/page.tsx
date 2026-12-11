"use client";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useStoreId } from "@/components/StoreShell";
import Dropdown from "@/components/Select";
import { useToasts } from "@/components/list";
import { Avatar, Button, Empty, PageHeader, Panel, Skel } from "@/components/ui";
import { Member, Role } from "@/lib/api";
import { call, useLoad, useUser } from "@/lib/client";
import { dash } from "@/lib/routes";

const ROLES: Record<Role, { label: string; summary: string; cls: string }> = {
  owner: { label: "Owner", summary: "Everything, including team and shop settings", cls: "bg-ink-900 text-white" },
  manager: { label: "Manager", summary: "Products, orders, customers, analytics and exports", cls: "bg-marigold-100 text-ink-900" },
  staff: { label: "Staff", summary: "Orders, stock and customers. Can't edit products.", cls: "bg-ink-100 text-ink-700" },
};

/** What each role can do. Mirrors the role checks in the API, so keep the two in step. */
const ABILITIES: { label: string; roles: Role[] }[] = [
  { label: "See and move orders", roles: ["owner", "manager", "staff"] },
  { label: "See customers", roles: ["owner", "manager", "staff"] },
  { label: "Update stock counts", roles: ["owner", "manager", "staff"] },
  { label: "Add and edit products, photos and categories", roles: ["owner", "manager"] },
  { label: "See analytics", roles: ["owner", "manager"] },
  { label: "Export orders and customers to Excel", roles: ["owner", "manager"] },
  { label: "Change brand, theme and delivery fees", roles: ["owner"] },
  { label: "Add, remove and change team members", roles: ["owner"] },
];

const joined = (s: string | null) => (s ? new Date(s).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }) : "–");
type ConfirmReq = { title: string; text: string; action: string; danger?: boolean; run: () => Promise<void> };

export default function Team() {
  const id = useStoreId();
  const me = useUser();
  const { data: loaded, error, reload } = useLoad(() => call<Member[]>("/store/members", { storeId: id }), [id]);
  // Role changes show at once. The override is tied to the list it was made on, so the next fetch replaces it.
  const [optimistic, setOptimistic] = useState<{ base: Member[] | null; roles: Record<string, Role> }>({ base: null, roles: {} });
  const data = loaded && optimistic.base === loaded ? loaded.map((m) => (optimistic.roles[m.user_id] ? { ...m, role: optimistic.roles[m.user_id] } : m)) : loaded;
  const [adding, setAdding] = useState(false);
  const [confirm, setConfirm] = useState<ConfirmReq | null>(null);
  const { toast, toasts } = useToasts();

  const myRole = data?.find((m) => m.user_id === me?.id)?.role;
  const isOwner = myRole === "owner";
  const counts = (r: Role) => data?.filter((m) => m.role === r).length ?? 0;

  async function changeRole(m: Member, role: Role) {
    if (role === m.role) return;
    const base = loaded;
    setOptimistic((o) => ({ base, roles: { ...(o.base === base ? o.roles : {}), [m.user_id]: role } }));
    try { await call(`/store/members/${m.user_id}`, { method: "PATCH", body: { role }, storeId: id }); toast(`${m.full_name} is now ${ROLES[role].label.toLowerCase()}`); reload(); }
    catch (e) { setOptimistic((o) => ({ ...o, roles: { ...o.roles, [m.user_id]: m.role } })); toast((e as Error).message, "err"); }
  }
  function remove(m: Member) {
    setConfirm({
      title: `Remove ${m.full_name}?`, danger: true, action: "Remove",
      text: `${m.full_name} (${m.email}) loses access to this store straight away. You can add them again later.`,
      run: async () => { await call(`/store/members/${m.user_id}`, { method: "DELETE", storeId: id }); toast(`${m.full_name} removed from the team`); reload(); },
    });
  }
  function transfer(m: Member) {
    setConfirm({
      title: `Make ${m.full_name} the owner?`, action: "Transfer ownership",
      text: `${m.full_name} gets full control, including the team and shop settings. You stay on as a manager and can't undo this yourself; only the new owner can give it back.`,
      run: async () => { await call(`/store/members/${m.user_id}/transfer-ownership`, { method: "POST", storeId: id }); toast(`${m.full_name} now owns this store`); reload(); },
    });
  }
  function leave() {
    if (!me) return;
    setConfirm({
      title: "Leave this store?", danger: true, action: "Leave store",
      text: "You lose access straight away. The owner can add you again.",
      run: async () => { await call(`/store/members/${me.id}`, { method: "DELETE", storeId: id }); window.location.href = dash("/"); },
    });
  }

  return (
    <>
      <PageHeader title="Team" sub={data ? `${data.length} ${data.length === 1 ? "person" : "people"} can work in this store` : undefined}>
        {isOwner && <Button onClick={() => setAdding(true)}>Add member</Button>}
      </PageHeader>

      {error && <div className="mb-5 rounded-xl bg-magenta-100 px-4 py-3 text-sm text-magenta-600" role="alert">Couldn&apos;t load the team: {error}</div>}

      <div className="grid gap-5 xl:grid-cols-[1fr_340px]">
        <Panel className="h-fit">
          {!data ? (!error && <Rows />) : data.length === 0 ? <Empty icon="users" title="No one here yet" /> : (
            <ul className="divide-y divide-ink-100">
              {data.map((m) => {
                const you = m.user_id === me?.id;
                const manageable = isOwner && m.role !== "owner";
                return (
                  <li key={m.user_id} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-5 py-4">
                    <Avatar name={m.full_name} size={40} />
                    <div className="min-w-0 flex-1 basis-44">
                      <p className="flex items-center gap-2 truncate font-semibold">{m.full_name}{you && <span className="rounded-full bg-ink-100 px-2 py-0.5 text-[11px] font-semibold text-ink-600">You</span>}</p>
                      <p className="truncate text-sm text-ink-500">{m.email}</p>
                      <p className="mt-0.5 text-xs text-ink-400 2xl:hidden">Joined {joined(m.joined_at)}</p>
                    </div>
                    <p className="hidden whitespace-nowrap text-sm text-ink-500 2xl:block">Joined {joined(m.joined_at)}</p>
                    <div className="ml-14 flex items-center gap-1.5 sm:ml-0">
                      {manageable ? (
                        <div className="w-[124px]">
                          <Dropdown label={`Role for ${m.full_name}`} hideLabel size="sm" highlight={false} align="right" value={m.role}
                            onChange={(r) => changeRole(m, r as Role)} options={(["manager", "staff"] as const).map((r) => ({ value: r, label: ROLES[r].label }))} />
                        </div>
                      ) : (
                        <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${ROLES[m.role].cls}`}>{ROLES[m.role].label}</span>
                      )}
                      {manageable && <MemberMenu name={m.full_name} onTransfer={() => transfer(m)} onRemove={() => remove(m)} />}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
          {data && myRole && !isOwner && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-b-2xl border-t border-ink-100 bg-ink-50/60 px-5 py-3.5 text-sm">
              <span className="text-ink-600">You&apos;re a {ROLES[myRole].label.toLowerCase()} here. Only the owner can change the team.</span>
              <button type="button" onClick={leave} className="font-semibold text-magenta-600 hover:underline">Leave store</button>
            </div>
          )}
        </Panel>

        <Panel className="h-fit p-5">
          <h2 className="text-base font-bold">What each role can do</h2>
          <table className="mt-3 w-full text-sm">
            <thead>
              <tr className="text-left text-[11px] font-semibold uppercase tracking-wider text-ink-400">
                <th className="py-2 font-semibold"><span className="sr-only">Permission</span></th>
                {(["owner", "manager", "staff"] as const).map((r) => (
                  <th key={r} className="w-14 py-2 text-center font-semibold">{ROLES[r].label}<span className="tnum block text-[10px] font-normal normal-case tracking-normal text-ink-400">{data ? counts(r) : "–"}</span></th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-ink-100">
              {ABILITIES.map((a) => (
                <tr key={a.label}>
                  <td className="py-2 pr-2 text-ink-700">{a.label}</td>
                  {(["owner", "manager", "staff"] as const).map((r) => (
                    <td key={r} className="py-2 text-center">
                      {a.roles.includes(r)
                        ? <svg viewBox="0 0 20 20" className="mx-auto h-4 w-4 text-leaf-600" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-label="Yes"><path d="M4.5 10.5l3.5 3.5 7.5-8" /></svg>
                        : <span className="text-ink-300" aria-label="No">–</span>}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </Panel>
      </div>

      {adding && <AddMember storeId={id} onClose={() => setAdding(false)} onAdded={(m) => { setAdding(false); toast(`${m.full_name} added as ${ROLES[m.role].label.toLowerCase()}`); reload(); }} />}
      {confirm && <Confirm {...confirm} onClose={() => setConfirm(null)} onError={(msg) => toast(msg, "err")} />}
      {toasts}
    </>
  );
}

/* ------------------------------------------------------------------ pieces */
function MemberMenu({ name, onTransfer, onRemove }: { name: string; onTransfer: () => void; onRemove: () => void }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("mousedown", close); document.addEventListener("keydown", esc);
    return () => { document.removeEventListener("mousedown", close); document.removeEventListener("keydown", esc); };
  }, [open]);
  const item = "block w-full rounded-lg px-3 py-2 text-left text-sm transition hover:bg-ink-50";
  return (
    <div ref={ref} className="relative">
      <button type="button" onClick={() => setOpen((v) => !v)} aria-haspopup="menu" aria-expanded={open} aria-label={`More actions for ${name}`}
        className="grid h-9 w-9 place-items-center rounded-lg text-ink-500 transition hover:bg-ink-100 hover:text-ink-900 focus:outline-none focus-visible:ring-4 focus-visible:ring-marigold-500/25">
        <svg viewBox="0 0 24 24" className="h-4 w-4" fill="currentColor" aria-hidden><circle cx="5" cy="12" r="1.8" /><circle cx="12" cy="12" r="1.8" /><circle cx="19" cy="12" r="1.8" /></svg>
      </button>
      {open && (
        <div role="menu" className="select-pop absolute right-0 top-full z-30 mt-1.5 w-52 rounded-xl border border-ink-200 bg-white p-1.5 shadow-[0_18px_40px_-12px_rgba(20,24,58,0.28)]">
          <button role="menuitem" type="button" className={item} onClick={() => { setOpen(false); onTransfer(); }}>Make owner</button>
          <button role="menuitem" type="button" className={`${item} text-magenta-600`} onClick={() => { setOpen(false); onRemove(); }}>Remove from team</button>
        </div>
      )}
    </div>
  );
}

function AddMember({ storeId, onClose, onAdded }: { storeId: string; onClose: () => void; onAdded: (m: Member) => void }) {
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<Role>("staff");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === "Escape" && !busy) onClose(); };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [busy, onClose]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setErr(""); setBusy(true);
    try { onAdded(await call<Member>("/store/members", { body: { email: email.trim(), role }, storeId })); }
    catch (x) { setErr((x as Error).message); setBusy(false); }
  }
  return createPortal(
    <div className="fixed inset-0 z-[100] grid place-items-center p-4" role="dialog" aria-modal="true" aria-labelledby="add-title">
      <div className="dialog-fade absolute inset-0 bg-ink-950/50" onClick={() => !busy && onClose()} />
      <form onSubmit={submit} className="dialog-pop relative w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl">
        <h2 id="add-title" className="text-lg font-bold">Add a team member</h2>
        <p className="mt-1 text-sm text-ink-500">They need a Kinyo account. Once added, this store shows up in their store list.</p>
        <label className="mt-5 block">
          <span className="mb-1.5 block text-sm font-medium text-ink-800">Email</span>
          <input type="email" required autoFocus value={email} onChange={(e) => { setEmail(e.target.value); setErr(""); }} placeholder="name@example.com"
            className={`h-11 w-full rounded-xl border bg-white px-3.5 text-sm transition placeholder:text-ink-400 hover:border-ink-300 focus:border-ink-900 focus:outline-none focus:ring-4 focus:ring-marigold-500/25 ${err ? "border-magenta-600" : "border-ink-200"}`} />
        </label>
        <fieldset className="mt-4">
          <legend className="mb-1.5 text-sm font-medium text-ink-800">Role</legend>
          <div className="grid gap-2">
            {(["staff", "manager"] as const).map((r) => (
              <label key={r} className={`flex cursor-pointer items-start gap-3 rounded-xl p-3.5 ring-1 transition ${role === r ? "bg-ink-50 ring-2 ring-ink-900" : "ring-ink-200 hover:ring-ink-300"}`}>
                <input type="radio" name="role" value={r} checked={role === r} onChange={() => setRole(r)} className="mt-0.5 h-4 w-4 accent-ink-900" />
                <span><span className="block text-sm font-semibold">{ROLES[r].label}</span><span className="block text-xs text-ink-500">{ROLES[r].summary}</span></span>
              </label>
            ))}
          </div>
        </fieldset>
        {err && <p className="mt-3 rounded-lg bg-magenta-100 px-3 py-2 text-sm text-magenta-600" role="alert">{err}</p>}
        <div className="mt-6 flex justify-end gap-2">
          <Button type="button" variant="ghost" onClick={onClose} disabled={busy}>Cancel</Button>
          <Button busy={busy} disabled={!email.trim()}>{busy ? "Adding…" : "Add member"}</Button>
        </div>
      </form>
    </div>,
    document.body,
  );
}

function Confirm({ title, text, action, danger, run, onClose, onError }: ConfirmReq & { onClose: () => void; onError: (m: string) => void }) {
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === "Escape" && !busy) onClose(); };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [busy, onClose]);
  return createPortal(
    <div className="fixed inset-0 z-[110] grid place-items-center p-4" role="alertdialog" aria-modal="true" aria-labelledby="confirm-title">
      <div className="dialog-fade absolute inset-0 bg-ink-950/50" onClick={() => !busy && onClose()} />
      <div className="dialog-pop relative w-full max-w-sm rounded-2xl bg-white p-6 shadow-2xl">
        <h3 id="confirm-title" className="text-lg font-bold">{title}</h3>
        <p className="mt-1.5 text-sm text-ink-500">{text}</p>
        <div className="mt-5 flex justify-end gap-2">
          <Button variant="ghost" autoFocus onClick={onClose} disabled={busy}>Go back</Button>
          <Button variant={danger ? "danger" : "primary"} busy={busy} onClick={async () => { setBusy(true); try { await run(); onClose(); } catch (e) { onError((e as Error).message); setBusy(false); } }}>{action}</Button>
        </div>
      </div>
    </div>,
    document.body,
  );
}

function Rows() {
  return (
    <div role="status" aria-label="Loading team" className="divide-y divide-ink-100">
      {[0, 1, 2].map((i) => (
        <div key={i} className="flex items-center gap-4 px-5 py-4"><Skel className="h-10 w-10 !rounded-full" /><div className="flex-1"><Skel className="h-3.5 w-36" /><Skel className="mt-2 h-3 w-48" /></div><Skel className="h-7 w-24 !rounded-full" /></div>
      ))}
    </div>
  );
}
