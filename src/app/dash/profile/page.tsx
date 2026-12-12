"use client";
import { useEffect, useRef, useState } from "react";
import Shell from "@/components/Shell";
import UserAvatar from "@/components/UserAvatar";
import { useToasts } from "@/components/list";
import { Button, PageHeader, Panel, Skel, Spinner } from "@/components/ui";
import { User } from "@/lib/api";
import { call, setToken, uploadAvatar, useUser, userChanged } from "@/lib/client";
import { dash } from "@/lib/routes";

const field = "h-11 w-full rounded-xl border border-ink-200 bg-white px-3.5 text-sm transition placeholder:text-ink-300 hover:border-ink-300 focus:border-ink-900 focus:outline-none focus:ring-4 focus:ring-marigold-500/25 disabled:cursor-not-allowed disabled:bg-ink-50 disabled:text-ink-500";
const longDate = (s: string) => new Date(s).toLocaleDateString(undefined, { day: "numeric", month: "long", year: "numeric" });
const MAX_MB = 8;

function Section({ title, sub, children }: { title: string; sub?: string; children: React.ReactNode }) {
  return (
    <Panel className="dash-in grid gap-5 p-5 sm:p-6 lg:grid-cols-[240px_1fr] lg:gap-10">
      <div><h2 className="text-base font-bold">{title}</h2>{sub && <p className="mt-1 text-sm leading-relaxed text-ink-500">{sub}</p>}</div>
      <div className="min-w-0">{children}</div>
    </Panel>
  );
}

/* ---------------- photo ---------------- */
function Photo({ user, toast }: { user: User; toast: (t: string, tone?: "ok" | "err") => void }) {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState<"up" | "rm" | null>(null);
  const [drag, setDrag] = useState(false);

  const send = async (file?: File | null) => {
    if (!file) return;
    if (!/^image\/(jpeg|png|webp)$/.test(file.type)) { toast("Choose a JPEG, PNG or WebP image", "err"); return; }
    if (file.size > MAX_MB * 1024 * 1024) { toast(`That image is over ${MAX_MB} MB. Try a smaller one.`, "err"); return; }
    setBusy("up");
    try { userChanged(await uploadAvatar(file)); toast("Profile photo updated"); }
    catch (e) { toast((e as Error).message, "err"); }
    finally { setBusy(null); if (input.current) input.current.value = ""; }
  };
  const remove = async () => {
    setBusy("rm");
    try { userChanged(await call<User>("/auth/me/avatar", { method: "DELETE" })); toast("Profile photo removed"); }
    catch (e) { toast((e as Error).message, "err"); } finally { setBusy(null); }
  };

  return (
    <div className="flex flex-wrap items-center gap-6">
      <button type="button" onClick={() => input.current?.click()} aria-label="Change profile photo"
        onDragOver={(e) => { e.preventDefault(); setDrag(true); }} onDragLeave={() => setDrag(false)}
        onDrop={(e) => { e.preventDefault(); setDrag(false); send(e.dataTransfer.files?.[0]); }}
        className={`group relative rounded-full ring-offset-4 transition ${drag ? "ring-4 ring-marigold-500" : "hover:ring-4 hover:ring-ink-100"}`}>
        <UserAvatar user={user} size={104} className="text-3xl" />
        <span className={`absolute inset-0 grid place-items-center rounded-full bg-ink-950/55 text-xs font-semibold text-white transition-opacity ${busy === "up" ? "opacity-100" : "opacity-0 group-hover:opacity-100"}`}>
          {busy === "up" ? <Spinner className="h-5 w-5" /> : "Change"}
        </span>
      </button>
      <div className="space-y-3">
        <div className="flex flex-wrap gap-2">
          <Button busy={busy === "up"} onClick={() => input.current?.click()}>{user.avatar_url ? "Upload a new photo" : "Upload a photo"}</Button>
          {user.avatar_url && <Button variant="ghost" busy={busy === "rm"} onClick={remove}>Remove</Button>}
        </div>
        <p className="text-xs leading-relaxed text-ink-500">A photo of you or your shop&apos;s logo. JPEG, PNG or WebP, up to {MAX_MB} MB.<br />It&apos;s cropped to a square from the centre. You can also drop an image on the circle.</p>
      </div>
      <input ref={input} type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={(e) => send(e.target.files?.[0])} />
    </div>
  );
}

/* ---------------- details ---------------- */
function Details({ user, toast }: { user: User; toast: (t: string, tone?: "ok" | "err") => void }) {
  const [name, setName] = useState(user.full_name);
  const [busy, setBusy] = useState(false);
  useEffect(() => setName(user.full_name), [user.full_name]);
  const clean = name.trim().replace(/\s+/g, " ");
  const dirty = clean !== user.full_name;

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!clean || !dirty) return;
    setBusy(true);
    try { userChanged(await call<User>("/auth/me", { method: "PATCH", body: { full_name: clean } })); toast("Name saved"); }
    catch (x) { toast((x as Error).message, "err"); } finally { setBusy(false); }
  };

  return (
    <form onSubmit={save} className="grid max-w-xl gap-5">
      <label className="block text-sm">
        <span className="mb-1.5 block font-medium text-ink-800">Full name</span>
        <input value={name} onChange={(e) => setName(e.target.value)} maxLength={120} required autoComplete="name" className={field} />
        <span className="mt-1 block text-xs text-ink-500">Shown to your team and in emails Kinyo sends for you.</span>
      </label>
      <label className="block text-sm">
        <span className="mb-1.5 block font-medium text-ink-800">Email</span>
        <input value={user.email} disabled className={field} />
        <span className="mt-1 block text-xs text-ink-500">You sign in with this address. Changing it isn&apos;t available yet.</span>
      </label>
      <div className="flex items-center gap-3">
        <Button type="submit" busy={busy} disabled={!dirty || !clean}>Save name</Button>
        {dirty && <button type="button" onClick={() => setName(user.full_name)} className="text-sm font-semibold text-ink-500 hover:text-ink-900">Discard</button>}
      </div>
    </form>
  );
}

/* ---------------- password ---------------- */
function strength(p: string, user: User) {
  const checks = [
    { ok: p.length >= 8, text: "At least 8 characters" },
    { ok: /[a-z]/.test(p) && /[A-Z]/.test(p), text: "Upper and lower case letters" },
    { ok: /\d/.test(p) || /[^A-Za-z0-9]/.test(p), text: "A number or symbol" },
    { ok: !!p && p.toLowerCase() !== user.email.toLowerCase() && p.toLowerCase() !== user.full_name.toLowerCase(), text: "Not your email or name" },
  ];
  const score = checks.filter((c) => c.ok).length + (p.length >= 12 ? 1 : 0);
  const level = !p ? null : score <= 2 ? { label: "Weak", cls: "bg-magenta-600", w: "33%" } : score <= 4 ? { label: "Good", cls: "bg-marigold-500", w: "66%" } : { label: "Strong", cls: "bg-leaf-600", w: "100%" };
  return { checks, level };
}

function PasswordInput({ label, value, onChange, autoComplete, error }: { label: string; value: string; onChange: (v: string) => void; autoComplete: string; error?: string }) {
  const [show, setShow] = useState(false);
  return (
    <label className="block text-sm">
      <span className="mb-1.5 block font-medium text-ink-800">{label}</span>
      <span className="relative block">
        <input type={show ? "text" : "password"} value={value} onChange={(e) => onChange(e.target.value)} autoComplete={autoComplete} maxLength={128}
          aria-invalid={!!error || undefined} className={`${field} pr-16 ${error ? "border-magenta-600" : ""}`} />
        <button type="button" onClick={() => setShow((s) => !s)} aria-label={show ? `Hide ${label.toLowerCase()}` : `Show ${label.toLowerCase()}`}
          className="absolute right-2 top-1/2 -translate-y-1/2 rounded-lg px-2 py-1 text-xs font-semibold text-ink-500 hover:bg-ink-50 hover:text-ink-900">{show ? "Hide" : "Show"}</button>
      </span>
      {error && <span role="alert" className="mt-1 block text-xs font-medium text-magenta-600">{error}</span>}
    </label>
  );
}

function Password({ user, toast }: { user: User; toast: (t: string, tone?: "ok" | "err") => void }) {
  const [cur, setCur] = useState("");
  const [next, setNext] = useState("");
  const [again, setAgain] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<{ cur?: string; next?: string }>({});
  const { checks, level } = strength(next, user);
  const mismatch = !!again && again !== next;
  const ready = next.length >= 8 && next === again && (!user.has_password || cur.length > 0) && checks[3].ok && next.trim() === next;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ready) return;
    setBusy(true); setErr({});
    try {
      const r = await call<{ access_token: string; user: User }>("/auth/me/password", { method: "POST", body: { current_password: user.has_password ? cur : null, new_password: next } });
      setToken(r.access_token);  // this tab stays signed in; every other session is signed out
      userChanged(r.user);
      setCur(""); setNext(""); setAgain("");
      toast(user.has_password ? "Password changed. You've been signed out on other devices." : "Password set. You can now also sign in with your email.");
    } catch (x) {
      const m = (x as Error).message;
      if (/current password/i.test(m)) setErr({ cur: m }); else setErr({ next: m });
    } finally { setBusy(false); }
  };

  return (
    <form onSubmit={submit} className="grid max-w-xl gap-5">
      {!user.has_password && (
        <p className="rounded-xl bg-ink-50 px-4 py-3 text-sm text-ink-600">You sign in with Google. Set a password if you&apos;d also like to sign in with your email address.</p>
      )}
      {user.has_password && <PasswordInput label="Current password" value={cur} onChange={(v) => { setCur(v); setErr({}); }} autoComplete="current-password" error={err.cur} />}
      <div>
        <PasswordInput label={user.has_password ? "New password" : "Password"} value={next} onChange={(v) => { setNext(v); setErr({}); }} autoComplete="new-password" error={err.next} />
        {level && (
          <div className="mt-2 flex items-center gap-3">
            <span className="h-1.5 flex-1 rounded-full bg-ink-100"><span className={`block h-full rounded-full transition-all ${level.cls}`} style={{ width: level.w }} /></span>
            <span className="w-14 text-right text-xs font-semibold text-ink-600">{level.label}</span>
          </div>
        )}
        <ul className="mt-2 grid gap-1 text-xs sm:grid-cols-2">
          {checks.map((c) => <li key={c.text} className={c.ok ? "text-leaf-600" : "text-ink-400"}>{c.ok ? "✓" : "○"} {c.text}</li>)}
        </ul>
      </div>
      <PasswordInput label="Type it again" value={again} onChange={setAgain} autoComplete="new-password" error={mismatch ? "The two passwords don't match" : undefined} />
      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" busy={busy} disabled={!ready}>{user.has_password ? "Change password" : "Set password"}</Button>
        <span className="text-xs text-ink-500">{user.has_password ? "Other devices will be signed out." : ""}</span>
      </div>
    </form>
  );
}

/* ---------------- page ---------------- */
export default function Profile() {
  const user = useUser();
  const { toast, toasts } = useToasts();

  return (
    <Shell path="/profile" title="Profile">
      <PageHeader title="Your profile" sub="How you appear on Kinyo, and how you sign in." />
      {!user ? <div className="space-y-5">{[0, 1, 2].map((i) => <Skel key={i} className="h-44 !rounded-2xl" />)}</div> : (
        <div className="space-y-5">
          <Panel className="dash-in flex flex-wrap items-center gap-5 overflow-hidden bg-gradient-to-br from-ink-900 to-ink-800 p-6 text-white">
            <UserAvatar user={user} size={72} className="ring-4 ring-white/15" />
            <div className="min-w-0 flex-1">
              <p className="truncate font-display text-2xl font-extrabold">{user.full_name}</p>
              <p className="truncate text-sm text-ink-300">{user.email}</p>
              <div className="mt-2 flex flex-wrap gap-1.5 text-xs font-semibold">
                {user.is_platform_admin && <span className="rounded-full bg-marigold-500 px-2.5 py-0.5 text-ink-950">Platform admin</span>}
                {user.created_at && <span className="rounded-full bg-white/10 px-2.5 py-0.5">Joined {longDate(user.created_at)}</span>}
              </div>
            </div>
          </Panel>

          <Section title="Profile photo" sub="Shown next to your name in the dashboard and to your team."><Photo user={user} toast={toast} /></Section>
          <Section title="Personal details"><Details user={user} toast={toast} /></Section>
          <Section title={user.has_password ? "Change password" : "Set a password"}
            sub={user.password_changed_at ? `Last changed ${longDate(user.password_changed_at)}.` : user.has_password ? "Use a password you don't use anywhere else." : undefined}>
            <Password user={user} toast={toast} />
          </Section>
          <Section title="Ways to sign in">
            <ul className="max-w-xl divide-y divide-ink-100 rounded-xl border border-ink-100">
              {([["Email and password", user.has_password, user.has_password ? "Set" : "Not set"], ["Google", user.google_linked, user.google_linked ? "Connected" : "Not connected"]] as const).map(([k, on, t]) => (
                <li key={k} className="flex items-center justify-between px-4 py-3 text-sm">
                  <span className="font-medium">{k}</span>
                  <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${on ? "bg-leaf-100 text-leaf-600" : "bg-ink-100 text-ink-500"}`}>{t}</span>
                </li>
              ))}
            </ul>
            {!user.google_linked && <p className="mt-2 text-xs text-ink-500">Sign in once with &quot;Continue with Google&quot; using {user.email} to connect it.</p>}
          </Section>
          <div className="flex justify-end">
            <Button variant="ghost" onClick={() => { setToken(null); window.location.href = dash("/login"); }}>Sign out</Button>
          </div>
        </div>
      )}
      {toasts}
    </Shell>
  );
}
