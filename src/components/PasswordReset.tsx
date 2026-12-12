"use client";
import { useEffect, useRef, useState } from "react";
import Logo from "./Logo";
import { Field, passwordStrength } from "./AuthForm";
import { ErrorText, Spinner } from "./ui";
import { call, setToken } from "@/lib/client";
import { dash, marketingUrl } from "@/lib/routes";

function Frame({ children }: { children: React.ReactNode }) {
  return (
    <div className="relative flex min-h-dvh flex-col bg-ink-50 px-6 py-6 sm:px-12">
      <div className="bg-grid pointer-events-none absolute inset-0" aria-hidden />
      <div className="relative flex items-center justify-between">
        <a href={marketingUrl()} aria-label="Kinyo home"><Logo /></a>
        <a href={dash("/login")} className="text-sm font-semibold text-ink-600 hover:text-ink-900">Back to log in →</a>
      </div>
      <div className="relative mx-auto flex w-full max-w-sm flex-1 flex-col justify-center py-10">{children}</div>
    </div>
  );
}

const primary = "group relative inline-flex w-full items-center justify-center gap-2 overflow-hidden rounded-2xl bg-ink-900 py-3.5 font-bold text-white shadow-[0_14px_30px_-12px_rgba(20,24,58,0.6)] transition hover:bg-ink-700 disabled:opacity-70";
const linkCls = "font-semibold text-ink-900 underline decoration-marigold-500 decoration-2 underline-offset-4";

function Badge({ tone, children }: { tone: "ok" | "warn"; children: React.ReactNode }) {
  return <span className={`auth-in mb-5 grid h-14 w-14 place-items-center rounded-2xl text-2xl ${tone === "ok" ? "bg-leaf-100 text-leaf-600" : "bg-marigold-100 text-ink-900"}`} aria-hidden>{children}</span>;
}

/* ---------------- step 1: ask for the link ---------------- */
export function ForgotPassword() {
  const [email, setEmail] = useState("");
  const [sentTo, setSentTo] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [wait, setWait] = useState(0);
  const lock = useRef(false);

  useEffect(() => { setEmail(new URLSearchParams(window.location.search).get("email") ?? ""); }, []);
  useEffect(() => { if (wait <= 0) return; const t = setTimeout(() => setWait((w) => w - 1), 1000); return () => clearTimeout(t); }, [wait]);

  async function send(e?: React.FormEvent) {
    e?.preventDefault();
    if (lock.current || wait > 0) return;
    lock.current = true; setBusy(true); setErr("");
    try {
      await call("/auth/password/forgot", { body: { email: email.trim() } });
      setSentTo(email.trim()); setWait(60);
    } catch (x) { setErr((x as Error).message); }
    finally { setBusy(false); lock.current = false; }
  }

  if (sentTo) return (
    <Frame>
      <Badge tone="ok">✉</Badge>
      <h1 className="auth-in text-3xl font-extrabold leading-tight">Check your email</h1>
      <p className="auth-in mt-3 text-ink-600" style={{ animationDelay: ".06s" }}>
        If <b className="text-ink-900">{sentTo}</b> has a Kinyo account, we&apos;ve sent it a link to choose a new password. The link works once and expires in 30 minutes.
      </p>
      <ul className="auth-in mt-5 space-y-1.5 rounded-2xl border border-ink-200 bg-white p-4 text-sm text-ink-600" style={{ animationDelay: ".12s" }}>
        <li>• It can take a minute to arrive.</li>
        <li>• Check your spam or promotions folder.</li>
        <li>• Make sure it&apos;s the address you sign up with.</li>
      </ul>
      <div className="auth-in mt-6 flex flex-col gap-3 text-center text-sm" style={{ animationDelay: ".18s" }}>
        <button type="button" onClick={() => send()} disabled={busy || wait > 0} className="font-semibold text-ink-900 disabled:text-ink-400">
          {busy ? "Sending…" : wait > 0 ? `Send again in ${wait}s` : "Send the link again"}
        </button>
        <button type="button" onClick={() => { setSentTo(""); setWait(0); }} className="text-ink-500 hover:text-ink-900">Use a different email</button>
        <ErrorText>{err}</ErrorText>
      </div>
    </Frame>
  );

  return (
    <Frame>
      <h1 className="auth-in text-3xl font-extrabold leading-[1.1] sm:text-4xl">Forgot your password?<br /><span className="text-ink-500">It happens.</span></h1>
      <p className="auth-in mt-3 text-ink-600" style={{ animationDelay: ".06s" }}>Enter the email you sign in with and we&apos;ll send you a link to choose a new one.</p>
      <form onSubmit={send} className="auth-in mt-7 space-y-4" style={{ animationDelay: ".12s" }}>
        <Field label="Email" icon="mail">
          <input type="email" required autoFocus value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" placeholder="you@example.com" className="field" />
        </Field>
        <ErrorText>{err}</ErrorText>
        <button disabled={busy} className={primary}>{busy ? <><Spinner /> Sending the link…</> : "Send reset link"}</button>
      </form>
      <p className="mt-6 text-center text-sm text-ink-500">Remembered it? <a className={linkCls} href={dash("/login")}>Log in</a></p>
    </Frame>
  );
}

/* ---------------- step 2: choose a new password ---------------- */
export function ResetPassword() {
  const [token, setTok] = useState<string | null>(null);
  const [state, setState] = useState<"checking" | "ready" | "bad" | "done">("checking");
  const [email, setEmail] = useState("");
  const [pw, setPw] = useState("");
  const [again, setAgain] = useState("");
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const lock = useRef(false);

  useEffect(() => {
    const t = new URLSearchParams(window.location.search).get("token");
    // Keep the secret out of the address bar, history and referrers once we have it.
    window.history.replaceState(null, "", window.location.pathname);
    if (!t) { setState("bad"); return; }
    setTok(t);
    call<{ email: string }>(`/auth/password/reset?token=${encodeURIComponent(t)}`)
      .then((r) => { setEmail(r.email); setState("ready"); })
      .catch((x) => { setErr((x as Error).message); setState("bad"); });
  }, []);

  const strength = passwordStrength(pw);
  const mismatch = !!again && again !== pw;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (lock.current || !token) return;
    if (pw !== again) { setErr("The two passwords don't match"); return; }
    lock.current = true; setBusy(true); setErr("");
    try {
      const r = await call<{ access_token: string }>("/auth/password/reset", { body: { token, new_password: pw } });
      setToken(r.access_token);
      setState("done");
      setTimeout(() => { window.location.href = dash("/"); }, 1800);
    } catch (x) {
      const m = (x as Error).message;
      if (/expired|already used/i.test(m)) setState("bad");
      setErr(m); setBusy(false); lock.current = false;
    }
  }

  if (state === "checking") return <Frame><div className="flex items-center gap-3 text-ink-600"><Spinner /> Checking your link…</div></Frame>;

  if (state === "bad") return (
    <Frame>
      <Badge tone="warn">!</Badge>
      <h1 className="auth-in text-3xl font-extrabold leading-tight">This link doesn&apos;t work anymore</h1>
      <p className="auth-in mt-3 text-ink-600">Reset links expire after 30 minutes and work only once. If you asked more than once, only the newest email&apos;s link works after you use it.</p>
      <a href={dash("/forgot-password")} className={`${primary} mt-7`}>Send me a new link</a>
      <p className="mt-6 text-center text-sm text-ink-500">Remembered it? <a className={linkCls} href={dash("/login")}>Log in</a></p>
    </Frame>
  );

  if (state === "done") return (
    <Frame>
      <Badge tone="ok">✓</Badge>
      <h1 className="auth-in text-3xl font-extrabold leading-tight">Password changed</h1>
      <p className="auth-in mt-3 text-ink-600">You&apos;re signed in. For safety, every other device has been signed out.</p>
      <p className="auth-in mt-6 flex items-center gap-2 text-sm text-ink-500"><Spinner /> Opening your dashboard…</p>
    </Frame>
  );

  return (
    <Frame>
      <h1 className="auth-in text-3xl font-extrabold leading-[1.1] sm:text-4xl">Choose a new password</h1>
      <p className="auth-in mt-3 text-ink-600" style={{ animationDelay: ".06s" }}>For <b className="text-ink-900">{email}</b>.</p>
      <form onSubmit={submit} className="auth-in mt-7 space-y-3.5" style={{ animationDelay: ".12s" }}>
        <Field label="New password" icon="lock"
          right={<button type="button" onClick={() => setShow((s) => !s)} className="text-xs font-semibold text-ink-500 hover:text-ink-900" aria-label={show ? "Hide passwords" : "Show passwords"}>{show ? "Hide" : "Show"}</button>}>
          <input type={show ? "text" : "password"} required autoFocus minLength={8} maxLength={128} value={pw} onChange={(e) => { setPw(e.target.value); setErr(""); }}
            autoComplete="new-password" placeholder="At least 8 characters" className="field pr-14" />
        </Field>
        <div aria-live="polite">
          <div className="flex gap-1.5">
            {[0, 1, 2, 3].map((i) => <span key={i} className={`h-1.5 flex-1 rounded-full transition-colors duration-300 ${i < strength.score ? strength.bar : "bg-ink-200"}`} />)}
          </div>
          {pw && <p className="mt-1.5 text-xs text-ink-500">{strength.label}</p>}
        </div>
        <Field label="Type it again" icon="lock">
          <input type={show ? "text" : "password"} required minLength={8} maxLength={128} value={again} onChange={(e) => { setAgain(e.target.value); setErr(""); }}
            autoComplete="new-password" placeholder="Same password" aria-invalid={mismatch || undefined} className={`field ${mismatch ? "!border-magenta-600" : ""}`} />
        </Field>
        {mismatch && <p role="alert" className="text-xs font-medium text-magenta-600">The two passwords don&apos;t match</p>}
        <ErrorText>{err}</ErrorText>
        <button disabled={busy || pw.length < 8 || pw !== again} className={primary}>{busy ? <><Spinner /> Saving…</> : "Save new password"}</button>
      </form>
      <p className="mt-5 text-center text-xs text-ink-500">Saving signs you out on every other device.</p>
    </Frame>
  );
}
