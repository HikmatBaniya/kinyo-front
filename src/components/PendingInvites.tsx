"use client";
import { useEffect, useState } from "react";
import { Role } from "@/lib/api";
import { LAST_STORE, call } from "@/lib/client";
import { dash } from "@/lib/routes";
import { Spinner } from "./ui";

type MyInvite = { id: string; store_name: string; inviter_name: string | null; role: Role; expires_at: string };

/** Invites addressed to this account's email, for people who signed up without using the emailed link. */
export default function PendingInvites() {
  const [list, setList] = useState<MyInvite[]>([]);
  const [busy, setBusy] = useState<string | null>(null);
  const [err, setErr] = useState("");
  useEffect(() => { call<MyInvite[]>("/me/invitations").then(setList).catch(() => {}); }, []);
  if (!list.length) return null;

  async function answer(i: MyInvite, yes: boolean) {
    setBusy(i.id); setErr("");
    try {
      if (yes) {
        const r = await call<{ store_id: string }>(`/me/invitations/${i.id}/accept`, { method: "POST" });
        localStorage.setItem(LAST_STORE, r.store_id);
        window.location.href = dash(`/store/${r.store_id}`);
        return;
      }
      await call(`/me/invitations/${i.id}/decline`, { method: "POST" });
      setList((l) => l.filter((x) => x.id !== i.id));
    } catch (e) { setErr((e as Error).message); }
    setBusy(null);
  }

  return (
    <section className="dash-in mb-6 space-y-3" aria-label="Team invitations">
      {list.map((i) => (
        <div key={i.id} className="flex flex-wrap items-center gap-4 rounded-2xl border border-marigold-500/40 bg-marigold-100/60 px-5 py-4">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-marigold-500 font-display font-extrabold text-ink-950">{i.store_name.slice(0, 1).toUpperCase()}</span>
          <div className="min-w-0 flex-1 basis-56">
            <p className="font-semibold">You&apos;re invited to join {i.store_name}</p>
            <p className="text-sm text-ink-600">{i.inviter_name ? `${i.inviter_name} invited you` : "You were invited"} as {i.role}. Join their team instead of, or as well as, opening your own store.</p>
          </div>
          <div className="flex gap-2">
            <button type="button" onClick={() => answer(i, false)} disabled={!!busy} className="rounded-xl px-3.5 py-2 text-sm font-semibold text-ink-600 hover:bg-white/70">Decline</button>
            <button type="button" onClick={() => answer(i, true)} disabled={!!busy} className="inline-flex items-center gap-2 rounded-xl bg-ink-900 px-4 py-2 text-sm font-semibold text-white hover:bg-ink-700 disabled:opacity-70">
              {busy === i.id && <Spinner />}Join team
            </button>
          </div>
        </div>
      ))}
      {err && <p className="text-sm font-semibold text-magenta-600" role="alert">{err}</p>}
    </section>
  );
}
