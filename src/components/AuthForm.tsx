"use client";
import { useState, useRef, useEffect } from "react";
import { call, setToken, takeNext } from "@/lib/client";
import { BROWSER_API } from "@/lib/api";
import Logo from "./Logo";
import { dash, marketingUrl } from "@/lib/routes";
import { ErrorText, Spinner } from "./ui";

export default function AuthForm({ mode }: { mode: "login" | "register" }) {
  const [f, setF] = useState({ email: "", password: "", full_name: "" });
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const [show, setShow] = useState(false);
  const lock = useRef(false); // blocks a second submit before the first request settles
  const set = (k: string) => (e: React.ChangeEvent<HTMLInputElement>) => setF({ ...f, [k]: e.target.value });
  const login = mode === "login";
  const [google, setGoogle] = useState(false);
  const [gBusy, setGBusy] = useState(false);

  useEffect(() => {
    // Error handed back by the Google callback page, e.g. "Google sign-in was cancelled."
    const q = new URLSearchParams(window.location.search);
    const e = q.get("error") || (q.get("expired") ? "Your session has expired. Please sign in again." : null);
    if (e) { setErr(e); window.history.replaceState(null, "", window.location.pathname); }
    call<{ google: boolean }>("/auth/providers").then((p) => setGoogle(p.google)).catch(() => {});
    // Back button from Google restores this page from bfcache with the spinner still on.
    const onShow = (ev: PageTransitionEvent) => { if (ev.persisted) setGBusy(false); };
    window.addEventListener("pageshow", onShow);
    return () => window.removeEventListener("pageshow", onShow);
  }, []);

  function withGoogle() {
    setGBusy(true); setErr("");
    const back = `${window.location.origin}${dash("/auth/callback")}`;
    window.location.href = `${BROWSER_API}/v1/auth/google/start?return_to=${encodeURIComponent(back)}`;
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (lock.current) return;
    lock.current = true; setBusy(true); setErr("");
    try {
      const r = await call<{ access_token: string }>(`/auth/${mode}`, { body: login ? { email: f.email, password: f.password } : f });
      setToken(r.access_token);
      window.location.href = takeNext() ?? dash("/");
    } catch (e) { setErr((e as Error).message); setBusy(false); lock.current = false; }
  }

  const first = f.full_name.trim().split(/\s+/)[0];
  const strength = passwordStrength(f.password);

  return (
    <div className="relative grid min-h-dvh bg-ink-50 lg:h-dvh lg:grid-cols-[1fr_1.05fr] lg:overflow-hidden">
      {/* ---------- form side ---------- */}
      <div className="relative flex flex-col px-6 py-6 sm:px-12">
        <div className="bg-grid pointer-events-none absolute inset-0" aria-hidden />
        <div className="relative flex items-center justify-between">
          <a href={marketingUrl()} aria-label="Kinyo home"><Logo /></a>
          <a href={dash(login ? "/register" : "/login")} className="text-sm font-semibold text-ink-600 hover:text-ink-900">
            {login ? "New here? Open a store" : "Have a store? Log in"} →
          </a>
        </div>

        <div className="relative mx-auto flex w-full max-w-sm flex-1 flex-col justify-center py-6">
          <h1 className="auth-in text-3xl font-extrabold leading-[1.1] sm:text-4xl" style={{ animationDelay: ".06s" }}>
            {login ? <>Welcome back.<br /><span className="text-ink-500">Let&apos;s get selling.</span></>
              : <>{first ? <>Namaste, {first}.</> : <>Your shop deserves</>}<br /><span className="hl">{first ? "Let's build your store." : "its own address."}</span></>}
          </h1>
          {google && (
            <div className="auth-in mt-7" style={{ animationDelay: ".12s" }}>
              <button type="button" onClick={withGoogle} disabled={gBusy || busy}
                className="inline-flex w-full items-center justify-center gap-3 rounded-2xl border border-ink-200 bg-white py-3 font-semibold text-ink-900 shadow-sm transition hover:border-ink-300 hover:bg-ink-50 disabled:opacity-70">
                {gBusy ? <Spinner /> : <GoogleIcon />}
                {login ? "Continue with Google" : "Sign up with Google"}
              </button>
              <div className="mt-5 flex items-center gap-3 text-xs font-semibold uppercase tracking-wider text-ink-400">
                <span className="h-px flex-1 bg-ink-200" />or with email<span className="h-px flex-1 bg-ink-200" />
              </div>
            </div>
          )}
          <form onSubmit={submit} className={`auth-in ${google ? "mt-5" : "mt-7"} space-y-3.5`} style={{ animationDelay: ".18s" }}>
            {!login && (
              <Field label="Your name" icon="user">
                <input required value={f.full_name} onChange={set("full_name")} autoComplete="name" placeholder="Sita Sharma" className="field" />
              </Field>
            )}
            <Field label="Email" icon="mail">
              <input type="email" required value={f.email} onChange={set("email")} autoComplete="email" placeholder="you@example.com" className="field" />
            </Field>
            <Field label="Password" icon="lock"
              right={<button type="button" onClick={() => setShow((s) => !s)} className="text-xs font-semibold text-ink-500 hover:text-ink-900" aria-label={show ? "Hide password" : "Show password"}>{show ? "Hide" : "Show"}</button>}>
              <input type={show ? "text" : "password"} required minLength={8} value={f.password} onChange={set("password")}
                autoComplete={login ? "current-password" : "new-password"} placeholder={login ? "Your password" : "At least 8 characters"} className="field pr-14" />
            </Field>
            {login && (
              <p className="-mt-1 text-right">
                <a href={dash(`/forgot-password${f.email ? `?email=${encodeURIComponent(f.email)}` : ""}`)} className="text-sm font-semibold text-ink-600 underline-offset-4 hover:text-ink-900 hover:underline">Forgot password?</a>
              </p>
            )}

            {!login && (
              <div aria-live="polite">
                <div className="flex gap-1.5">
                  {[0, 1, 2, 3].map((i) => (
                    <span key={i} className={`h-1.5 flex-1 rounded-full transition-colors duration-300 ${i < strength.score ? strength.bar : "bg-ink-200"}`} />
                  ))}
                </div>
                {f.password && <p className="mt-1.5 text-xs text-ink-500">{strength.label}</p>}
              </div>
            )}

            <ErrorText>{err}</ErrorText>

            <button disabled={busy || gBusy}
              className="group relative inline-flex w-full items-center justify-center gap-2 overflow-hidden rounded-2xl bg-ink-900 py-3.5 font-bold text-white shadow-[0_14px_30px_-12px_rgba(20,24,58,0.6)] transition hover:bg-ink-700 disabled:opacity-70">
              <span className="shine pointer-events-none absolute inset-y-0 -left-1/3 w-1/3 skew-x-[-20deg] bg-white/15" aria-hidden />
              {busy ? <><Spinner /> {login ? "Opening your dashboard…" : "Setting up your account…"}</>
                : <>{login ? "Log in to my store" : "Create my account"}
                  <svg width="16" height="16" viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="transition-transform group-hover:translate-x-1" aria-hidden><path d="M2 7h10M8 3l4 4-4 4" /></svg></>}
            </button>
          </form>

          <p className="mt-6 text-center text-sm text-ink-500">
            {login ? <>New to Kinyo? <a className="font-semibold text-ink-900 underline decoration-marigold-500 decoration-2 underline-offset-4" href={dash("/register")}>Open your store, free</a></>
              : <>Already selling here? <a className="font-semibold text-ink-900 underline decoration-marigold-500 decoration-2 underline-offset-4" href={dash("/login")}>Log in</a></>}
          </p>
        </div>

        <div className="relative flex flex-wrap items-center justify-center gap-x-4 gap-y-1 pt-2 text-xs text-ink-400">
          <a href={marketingUrl("/privacy")} className="transition-colors hover:text-ink-700">Privacy Policy</a>
          <span aria-hidden>·</span>
          <a href={marketingUrl("/terms")} className="transition-colors hover:text-ink-700">Terms of Service</a>
        </div>
      </div>

      {/* ---------- visual side ---------- */}
      <aside className="relative hidden overflow-hidden bg-ink-900 lg:block" aria-hidden>
        <div className="bg-grid-dark absolute inset-0" />
        <div className="absolute -right-32 -top-32 h-[28rem] w-[28rem] rounded-full bg-marigold-500/20 blur-[110px]" />
        <div className="absolute -bottom-40 -left-20 h-96 w-96 rounded-full bg-magenta-600/20 blur-[110px]" />
        <div className="relative flex h-full flex-col justify-between gap-6 p-10 xl:p-12">
          {login ? <LoginVisual /> : <RegisterVisual first={first} filled={{ name: !!f.full_name.trim(), email: /\S+@\S+\.\S+/.test(f.email), pass: f.password.length >= 8 }} />}
        </div>
      </aside>
    </div>
  );
}

/* ---------- login: the orders waiting for you ---------- */
function LoginVisual() {
  const feed = [
    ["New order", "#1043 · Pashmina shawl", "Rs. 2,200", "bg-marigold-500 text-ink-950"],
    ["Delivered", "#1039 · Cash collected", "Rs. 1,500", "bg-leaf-600 text-white"],
    ["Low stock", "Himal Kurta · L · 1 left", "Restock", "bg-magenta-600 text-white"],
    ["New order", "#1044 · Dhaka topi × 2", "Rs. 1,700", "bg-marigold-500 text-ink-950"],
  ];
  return (
    <>
      <p className="text-sm font-semibold uppercase tracking-widest text-marigold-400">While you were away</p>
      <div className="mx-auto w-full max-w-md space-y-3">
        {feed.map(([t, d, v, c], i) => (
          <div key={i} className="feed-in flex items-center gap-4 rounded-2xl border border-white/10 bg-white/[0.06] p-4 backdrop-blur" style={{ animationDelay: `${0.3 + i * 0.35}s` }}>
            <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl text-sm font-extrabold ${c}`}>{t[0]}</span>
            <div className="min-w-0 flex-1"><p className="font-display font-bold text-white">{t}</p><p className="truncate text-sm text-ink-300">{d}</p></div>
            <p className="tnum text-sm font-bold text-white">{v}</p>
          </div>
        ))}
      </div>
      <div>
        <p className="max-w-md font-display text-2xl font-bold leading-snug text-white">Every order in one list. Every stock count where you can see it.</p>
      </div>
    </>
  );
}

/* ---------- register: your store, taking shape ---------- */
function RegisterVisual({ first, filled }: { first: string; filled: { name: boolean; email: boolean; pass: boolean } }) {
  const accountDone = filled.name && filled.email && filled.pass;
  const steps = [
    ["Create your account", accountDone ? "done" : "now"],
    ["Name your store", accountDone ? "now" : "next"],
    ["Add your first product", "next"],
    ["Share your link, take orders", "next"],
  ];
  const slug = first ? `${first.toLowerCase().replace(/[^a-z0-9]/g, "")}-store` : "your-shop";
  return (
    <>
      <p className="text-sm font-semibold uppercase tracking-widest text-marigold-400">Your store, taking shape</p>

      <div className="mx-auto w-full max-w-md">
        <div className="rotate-[-1.5deg] overflow-hidden rounded-2xl bg-white shadow-2xl transition-transform duration-500 hover:rotate-0">
          <div className="flex items-center gap-2 border-b border-ink-100 bg-ink-50 px-4 py-2.5">
            <i className="h-2.5 w-2.5 rounded-full bg-[#ff6159]" /><i className="h-2.5 w-2.5 rounded-full bg-[#ffbd2e]" /><i className="h-2.5 w-2.5 rounded-full bg-[#28c941]" />
            <span className="ml-2 flex-1 truncate rounded-md bg-white px-2.5 py-1 font-mono text-[11px] text-ink-500 ring-1 ring-ink-100">
              <b className="text-ink-900">{slug}</b>.kinyo.app
            </span>
          </div>
          <div className="p-5">
            <p className="font-display text-xl font-extrabold text-magenta-600">{first ? `${first}'s Store` : "Your Store"}</p>
            <div className="mt-4 grid grid-cols-3 gap-2.5">
              {["#fde3ee", "#fff1cc", "#dcf3e7"].map((bg, i) => (
                <div key={i}><div className="aspect-square rounded-lg" style={{ background: bg }} /><div className="mt-1.5 h-1.5 w-3/4 rounded bg-ink-100" /><div className="mt-1 h-1.5 w-1/2 rounded bg-ink-200" /></div>
              ))}
            </div>
          </div>
        </div>

        <ol className="mt-6 space-y-1.5">
          {steps.map(([label, s], i) => (
            <li key={label} className={`flex items-center gap-3 rounded-xl px-3 py-2 transition-colors duration-300 ${s === "now" ? "bg-white/10" : ""}`}>
              <span className={`grid h-7 w-7 place-items-center rounded-full text-xs font-bold transition-colors duration-300 ${s === "done" ? "bg-leaf-600 text-white" : s === "now" ? "bg-marigold-500 text-ink-950" : "border border-white/20 text-ink-400"}`}>
                {s === "done" ? "✓" : i + 1}
              </span>
              <span className={s === "next" ? "text-ink-400" : "font-semibold text-white"}>{label}</span>
              {s === "now" && <span className="ml-auto text-xs font-semibold text-marigold-400">{i === 0 ? "You're here" : "Up next"}</span>}
            </li>
          ))}
        </ol>
      </div>

      <p className="max-w-md font-display text-xl font-bold leading-snug text-white">Sellers stop answering “price kati ho?” the day they share their store link.</p>
    </>
  );
}

export function Field({ label, icon, right, children }: { label: string; icon: "user" | "mail" | "lock"; right?: React.ReactNode; children: React.ReactNode }) {
  const paths = {
    user: <><circle cx="12" cy="8" r="4" /><path d="M4 21a8 8 0 0 1 16 0" /></>,
    mail: <><rect x="3" y="5" width="18" height="14" rx="2" /><path d="M3 7l9 6 9-6" /></>,
    lock: <><rect x="5" y="11" width="14" height="10" rx="2" /><path d="M8 11V7a4 4 0 0 1 8 0v4" /></>,
  };
  return (
    <label className="block">
      <span className="mb-1 block text-sm font-semibold text-ink-700">{label}</span>
      <span className="relative block">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-ink-400" aria-hidden>{paths[icon]}</svg>
        {children}
        {right && <span className="absolute right-4 top-1/2 -translate-y-1/2">{right}</span>}
      </span>
    </label>
  );
}

export function passwordStrength(p: string) {
  let score = 0;
  if (p.length >= 8) score++;
  if (p.length >= 12) score++;
  if (/\d/.test(p) && /[a-zA-Z]/.test(p)) score++;
  if (/[^a-zA-Z0-9]/.test(p) || /[A-Z]/.test(p)) score++;
  if (p.length < 8) score = Math.min(score, 1) || (p ? 1 : 0);
  return [
    { score, label: "", bar: "bg-ink-200" },
    { score, label: p.length < 8 ? `${8 - p.length} more character${8 - p.length === 1 ? "" : "s"} to go` : "Okay. Longer is stronger.", bar: "bg-magenta-600" },
    { score, label: "Decent. Add a number or symbol.", bar: "bg-marigold-500" },
    { score, label: "Strong password. Nice.", bar: "bg-leaf-600" },
    { score, label: "Very strong. Your shop is safe.", bar: "bg-leaf-600" },
  ][score];
}

function GoogleIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden>
      <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
      <path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
      <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z" />
      <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
    </svg>
  );
}
