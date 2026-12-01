"use client";
import { useState } from "react";
import { useStoreId } from "@/components/StoreShell";
import { Button, Card, ErrorText, Input } from "@/components/ui";
import { Member } from "@/lib/api";
import { call, useLoad } from "@/lib/client";

export default function Team() {
  const id = useStoreId();
  const { data, error, reload } = useLoad(() => call<Member[]>("/store/members", { storeId: id }), [id]);
  const [f, setF] = useState({ email: "", role: "staff" });
  const [err, setErr] = useState("");

  async function invite(e: React.FormEvent) {
    e.preventDefault(); setErr("");
    try { await call("/store/members", { storeId: id, body: f }); setF({ email: "", role: "staff" }); reload(); }
    catch (e) { setErr((e as Error).message); }
  }
  return (
    <div className="max-w-2xl space-y-4">
      <ErrorText>{error}</ErrorText>
      <Card><ul className="divide-y">{data?.map((m) => (
        <li key={m.user_id} className="flex justify-between py-2 text-sm"><span>{m.full_name} <span className="text-gray-500">{m.email}</span></span><span className="font-medium">{m.role}</span></li>
      ))}</ul></Card>
      <Card>
        <form onSubmit={invite} className="flex items-end gap-3">
          <div className="flex-1"><Input label="Staff email (must be registered)" type="email" required value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} /></div>
          <select className="rounded-md border px-3 py-2 text-sm" value={f.role} onChange={(e) => setF({ ...f, role: e.target.value })}><option>staff</option><option>manager</option></select>
          <Button>Add</Button>
        </form>
        <div className="mt-2"><ErrorText>{err}</ErrorText></div>
      </Card>
    </div>
  );
}
