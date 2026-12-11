"use client";
import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Logo from "@/components/Logo";
import { Spinner } from "@/components/ui";
import { BROWSER_API, Role, User } from "@/lib/api";
import { LAST_STORE, call, getToken, setNext, setToken } from "@/lib/client";
import { dash } from "@/lib/routes";

type Invite = { store_name: string; inviter_name: string | null; email: string; role: Role; status: string; expires_at: string; account_exists: boolean };
const ROLE_TEXT: Record<Role, string> = {
  owner: "Owner",
  manager: "Manager: products, orders, customers and analytics",
  staff: "Staff: orders, stock and customers",
};

/** Landing page for an emailed team invite. Works with or without a Kinyo account. */
export default function InvitePage() {
  const { token } = useParams<{ token: string }>();
  const [inv, setInv] = useState<Invite | null>(null);
  const [me, setMe] = useState<User | null | undefined>(undefined); // undefined = still checking
  const [fatal, setFatal] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<"declined" | null>(null);
  const [f, setF] = useState({ full_name: "", password: "" });
  const [google, setGoogle] = useState(false);

  useEffect(() => {
    call<Invite>(`/invitations/${token}`).then(setInv).catch((e) => setFatal((e as Error).message));
    call<{ google: boolean }>("/auth/providers").then((p) => setGoogle(p.google)).catch(() => {});
    if (!getToken()) { setMe(null); return; }
    call<User>("/auth/me").then(setMe).catch(() => { setToken(null); setMe(null); });
  }, [token]);

  const here = () => window.location.pathname;
  const enter = (storeId: string) => { localStorage.setItem(LAST_STORE, storeId); window.location.href = dash(`/store/${storeId}`); };

  async function act(fn: () => Promise<void>) {
    setBusy(true); setErr("");
    try { await fn(); } catch (e) { setErr((e as Error).message); setBusy(false); }
  }
  const accept = () => act(async () => enter((await call<{ store_id: string }>(`/invitations/${token}/accept`, { method: "POST" })).store_id));
  const register = (e: React.FormEvent) => {
    e.preventDefault();
    act(async () => {
      const r = await call<{ store_id: string; access_token: string }>(`/invitations/${token}/register`, { body: f });
      setToken(r.access_token); enter(r.store_id);
    });
  };
  const decline = () => act(async () => { await call(`/invitations/${token}/decline`, { method: "POST" }); setDone("declined"); setBusy(false); });
  const signIn = () => { setNext(here()); window.location.href = dash("/login"); };
  const withGoogle = () => {
    setNext(here()); setBusy(true);
    const back = `${window.location.origin}${dash("/auth/callback")}`;
    window.location.href = `${BROWSER_API}/v1/auth/google/start?return_to=${encodeURIComponent(back)}`;
  };
  const switchAccount = () => { setToken(null); setMe(null); };

  const open = inv?.status === "pending";
  const closedText: Record<string, string> = {
    expired: "This invitation has expired. Ask the store owner to send you a new one.",
    accepted: "This invitation has already been accepted.",
    declined: "This invitation was declined.",
    revoked: "This invitation was cancelled by the store.",
  };
  const mismatch = me && inv && me.email.toLowerCase() !== inv.email;

  return (
    <div className="relative grid min-h-dvh place-items-center bg-ink-50 px-4 py-10">
      <div className="bg-grid pointer-events-none absolute inset-0" aria-hidden />
      <div className="relative w-full max-w-md">
        <div className="mb-6 flex justify-center"><Logo /></div>
        <div className="auth-in overflow-hidden rounded-3xl bg-white shadow-[0_24px_60px_-24px_rgba(20,24,58,0.35)] ring-1 ring-ink-100">
          {fatal ? (
            <Message title="Link not valid" text={fatal} />
          ) : !inv || me === undefined ? (
            <div className="grid place-items-center p-14 text-ink-500"><Spinner className="h-6 w-6" /></div>
          ) : done === "declined" ? (
            <Message title="Invitation declined" text={`You won't be added to ${inv.store_name}. If that was a mistake, ask them to invite you again.`} />
          ) : !open ? (
            <Message title={inv.store_name} text={closedText[inv.status] ?? "This invitation can't be used."} action={me ? ["Go to dashboard", dash("/")] : ["Log in", dash("/login")]} />
          ) : (
            <>
              <div className="bg-ink-900 px-6 pb-6 pt-7 text-white">
                <p className="text-sm font-semibold text-marigold-400">You&apos;re invited</p>
                <h1 className="mt-1.5 text-2xl font-extrabold leading-tight">Join <span className="text-marigold-400">{inv.store_name}</span></h1>
                <p className="mt-2 text-sm text-ink-300">{inv.inviter_name ? <><b className="text-white">{inv.inviter_name}</b> wants you on the team.</> : "You've been asked to join the team."}</p>
                <p className="mt-4 inline-block rounded-full bg-white/10 px-3 py-1 text-xs font-semibold">{ROLE_TEXT[inv.role]}</p>
              </div>

              <div className="p-6">
                {me && !mismatch ? (
                  <>
                    <p className="text-sm text-ink-600">Signed in as <b className="text-ink-900">{me.email}</b>.</p>
                    <PrimaryButton busy={busy} onClick={accept}>Accept and open the store</PrimaryButton>
                  </>
                ) : me && mismatch ? (
                  <>
                    <p className="rounded-xl bg-marigold-100 px-3.5 py-3 text-sm text-ink-800">
                      This invitation is for <b>{inv.email}</b>, but you&apos;re signed in as <b>{me.email}</b>. Only {inv.email} can accept it.
                    </p>
                    <PrimaryButton onClick={switchAccount}>Use {inv.email} instead</PrimaryButton>
                  </>
                ) : inv.account_exists ? (
                  <>
                    <p className="text-sm text-ink-600"><b className="text-ink-900">{inv.email}</b> already has a Kinyo login. Sign in with it to accept.</p>
                    <PrimaryButton onClick={signIn}>Sign in to accept</PrimaryButton>
                    {google && <GoogleButton onClick={withGoogle} busy={busy} label="Sign in with Google" />}
                  </>
                ) : (
                  <form onSubmit={register}>
                    <p className="text-sm text-ink-600">Set up your login to join. You don&apos;t need a store of your own.</p>
                    {google && <>
                      <GoogleButton onClick={withGoogle} busy={busy} label={`Continue with Google as ${inv.email}`} />
                      <div className="my-4 flex items-center gap-3 text-xs font-semibold uppercase tracking-wider text-ink-400"><span className="h-px flex-1 bg-ink-200" />or<span className="h-px flex-1 bg-ink-200" /></div>
                    </>}
                    <div className={`space-y-3 ${google ? "" : "mt-4"}`}>
                      <label className="block"><span className="mb-1 block text-sm font-semibold text-ink-700">Email</span>
                        <input value={inv.email} readOnly className="h-11 w-full cursor-not-allowed rounded-xl border border-ink-200 bg-ink-50 px-3.5 text-sm text-ink-600" /></label>
                      <label className="block"><span className="mb-1 block text-sm font-semibold text-ink-700">Your name</span>
                        <input required autoFocus maxLength={120} value={f.full_name} onChange={(e) => setF({ ...f, full_name: e.target.value })} autoComplete="name" placeholder="Sita Sharma"
                          className="h-11 w-full rounded-xl border border-ink-200 px-3.5 text-sm focus:border-ink-900 focus:outline-none focus:ring-4 focus:ring-marigold-500/25" /></label>
                      <label className="block"><span className="mb-1 block text-sm font-semibold text-ink-700">Password</span>
                        <input required type="password" minLength={8} value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} autoComplete="new-password" placeholder="At least 8 characters"
                          className="h-11 w-full rounded-xl border border-ink-200 px-3.5 text-sm focus:border-ink-900 focus:outline-none focus:ring-4 focus:ring-marigold-500/25" /></label>
                    </div>
                    <PrimaryButton busy={busy} type="submit">Join {inv.store_name}</PrimaryButton>
                  </form>
                )}

                {err && <p className="mt-3 rounded-lg bg-magenta-100 px-3 py-2 text-sm text-magenta-600" role="alert">{err}</p>}
                <p className="mt-5 text-center text-xs text-ink-400">
                  Expires {new Date(inv.expires_at).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })} ·{" "}
                  <button type="button" onClick={decline} disabled={busy} className="font-semibold text-ink-500 underline-offset-2 hover:text-magenta-600 hover:underline">Decline invitation</button>
                </p>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

function Message({ title, text, action }: { title: string; text: string; action?: [string, string] }) {
  return (
    <div className="p-8 text-center">
      <h1 className="text-xl font-extrabold">{title}</h1>
      <p className="mt-2 text-sm text-ink-500">{text}</p>
      {action && <a href={action[1]} className="mt-6 inline-flex rounded-xl bg-ink-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-ink-700">{action[0]}</a>}
    </div>
  );
}

function PrimaryButton({ children, busy, onClick, type = "button" }: { children: React.ReactNode; busy?: boolean; onClick?: () => void; type?: "button" | "submit" }) {
  return (
    <button type={type} onClick={onClick} disabled={busy}
      className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-ink-900 py-3.5 font-bold text-white transition hover:bg-ink-700 disabled:opacity-70">
      {busy && <Spinner />}{children}
    </button>
  );
}

function GoogleButton({ onClick, busy, label }: { onClick: () => void; busy: boolean; label: string }) {
  return (
    <button type="button" onClick={onClick} disabled={busy}
      className="mt-4 inline-flex w-full items-center justify-center gap-3 rounded-2xl border border-ink-200 bg-white py-3 text-sm font-semibold text-ink-900 shadow-sm transition hover:bg-ink-50 disabled:opacity-70">
      <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden>
        <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
        <path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
        <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z" />
        <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
      </svg>
      {label}
    </button>
  );
}
