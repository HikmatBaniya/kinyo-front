"use client";
import { useState, useRef } from "react";
import { call, setToken } from "@/lib/client";
import Logo from "./Logo";
import { dash, marketingUrl } from "@/lib/routes";
import { Button, ErrorText, Input } from "./ui";

export default function AuthForm({ mode }: { mode: "login" | "register" }) {
  const [f, setF] = useState({ email: "", password: "", full_name: "" });
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const lock = useRef(false); // blocks a second submit before the first request settles
  const set = (k: string) => (e: React.ChangeEvent<HTMLInputElement>) => setF({ ...f, [k]: e.target.value });
  const login = mode === "login";

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (lock.current) return;
    lock.current = true; setBusy(true); setErr("");
    try {
      const r = await call<{ access_token: string }>(`/auth/${mode}`, { body: login ? { email: f.email, password: f.password } : f });
      setToken(r.access_token);
      window.location.href = dash("/");
    } catch (e) { setErr((e as Error).message); setBusy(false); lock.current = false; }
  }

  return (
    <div className="grid min-h-screen lg:grid-cols-[1fr_1.1fr]">
      <div className="flex flex-col justify-center px-6 py-12 sm:px-14">
        <a href={marketingUrl()} className="mb-12"><Logo /></a>
        <h1 className="text-4xl font-bold">{login ? "Welcome back" : "Open your store"}</h1>
        <p className="mt-2 max-w-sm text-ink-500">{login ? "Log in to manage your products, stock and orders." : "Create an account first. Your first store takes about a minute."}</p>
        <form onSubmit={submit} className="mt-8 max-w-sm space-y-4">
          {!login && <Input label="Full name" required value={f.full_name} onChange={set("full_name")} autoComplete="name" />}
          <Input label="Email" type="email" required value={f.email} onChange={set("email")} autoComplete="email" />
          <Input label="Password" type="password" required minLength={8} value={f.password} onChange={set("password")}
            hint={login ? undefined : "At least 8 characters"} autoComplete={login ? "current-password" : "new-password"} />
          <ErrorText>{err}</ErrorText>
          <Button busy={busy} className="w-full py-3">{busy ? (login ? "Logging in…" : "Creating account…") : login ? "Log in" : "Create account"}</Button>
        </form>
        <p className="mt-6 text-sm text-ink-500">
          {login ? <>New to Kinyo? <a className="font-semibold text-ink-900 underline" href={dash("/register")}>Create an account</a></>
            : <>Already selling here? <a className="font-semibold text-ink-900 underline" href={dash("/login")}>Log in</a></>}
        </p>
      </div>
      <div className="relative hidden overflow-hidden bg-ink-900 lg:block">
        <svg className="absolute inset-0 h-full w-full opacity-[0.12]" aria-hidden>
          <defs><pattern id="p" width="44" height="44" patternUnits="userSpaceOnUse"><path d="M22 2l20 20-20 20L2 22z" fill="none" stroke="#F2A900" strokeWidth="1.5" /><circle cx="22" cy="22" r="3" fill="#F2A900" /></pattern></defs>
          <rect width="100%" height="100%" fill="url(#p)" />
        </svg>
        <div className="relative flex h-full flex-col justify-end p-14">
          <p className="max-w-md font-display text-3xl font-bold leading-snug text-white">Every order in one list. Every stock count where you can see it.</p>
          <p className="mt-4 max-w-md text-ink-300">No more scrolling chat threads to find who ordered what.</p>
        </div>
      </div>
    </div>
  );
}
