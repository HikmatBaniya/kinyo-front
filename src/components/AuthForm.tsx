"use client";
import { useState } from "react";
import { call, setToken } from "@/lib/client";
import { Button, Card, ErrorText, Input } from "@/components/ui";

export default function AuthForm({ mode }: { mode: "login" | "register" }) {
  const [f, setF] = useState({ email: "", password: "", full_name: "" });
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const set = (k: string) => (e: React.ChangeEvent<HTMLInputElement>) => setF({ ...f, [k]: e.target.value });

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setErr("");
    try {
      const body = mode === "login" ? { email: f.email, password: f.password } : f;
      const r = await call<{ access_token: string }>(`/auth/${mode}`, { body });
      setToken(r.access_token);
      window.location.href = "/";
    } catch (e) { setErr((e as Error).message); setBusy(false); }
  }

  return (
    <main className="mx-auto max-w-sm px-6 py-20">
      <h1 className="mb-6 text-2xl font-bold">{mode === "login" ? "Seller login" : "Create your account"}</h1>
      <Card>
        <form onSubmit={submit} className="space-y-4">
          {mode === "register" && <Input label="Full name" required value={f.full_name} onChange={set("full_name")} />}
          <Input label="Email" type="email" required value={f.email} onChange={set("email")} />
          <Input label="Password" type="password" required minLength={8} value={f.password} onChange={set("password")} />
          <ErrorText>{err}</ErrorText>
          <Button disabled={busy} className="w-full">{mode === "login" ? "Log in" : "Register"}</Button>
        </form>
      </Card>
      <p className="mt-4 text-center text-sm text-gray-600">
        {mode === "login" ? <>New here? <a className="underline" href="/register">Create an account</a></> : <>Have an account? <a className="underline" href="/login">Log in</a></>}
      </p>
    </main>
  );
}
