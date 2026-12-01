"use client";
import { useState } from "react";
import Shell from "@/components/Shell";
import { Badge, Button, Card, ErrorText, Input } from "@/components/ui";
import { MyStore } from "@/lib/api";
import { call, useLoad } from "@/lib/client";

export default function Stores() {
  const { data, reload } = useLoad(() => call<MyStore[]>("/stores/mine"));
  const [f, setF] = useState({ name: "", slug: "" });
  const [err, setErr] = useState("");

  async function create(e: React.FormEvent) {
    e.preventDefault(); setErr("");
    try { await call("/stores", { body: f }); setF({ name: "", slug: "" }); reload(); }
    catch (e) { setErr((e as Error).message); }
  }

  return (
    <Shell>
      <h1 className="mb-4 text-2xl font-bold">Your stores</h1>
      <div className="grid gap-4 md:grid-cols-2">
        {data?.map((s) => (
          <a key={s.id} href={`/store/${s.id}`}>
            <Card className="hover:border-gray-400">
              <div className="flex items-center justify-between"><h2 className="font-semibold">{s.name}</h2><Badge v={s.status} /></div>
              <p className="mt-1 text-sm text-gray-600">{s.slug}.localhost · {s.role}</p>
              {s.status === "pending" && <p className="mt-2 text-xs text-amber-700">Waiting for platform approval before it goes live.</p>}
            </Card>
          </a>
        ))}
        {data?.length === 0 && <p className="text-gray-600">No stores yet. Create your first one.</p>}
      </div>
      <Card className="mt-8 max-w-md">
        <h2 className="mb-3 font-semibold">Create a store</h2>
        <form onSubmit={create} className="space-y-3">
          <Input label="Store name" required value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} />
          <Input label="Address (slug)" required pattern="[a-z0-9][a-z0-9-]{1,38}[a-z0-9]" title="3-40 chars: a-z, 0-9, hyphen" value={f.slug} onChange={(e) => setF({ ...f, slug: e.target.value.toLowerCase() })} />
          <p className="text-xs text-gray-500">Your store will live at {f.slug || "your-slug"}.localhost</p>
          <ErrorText>{err}</ErrorText>
          <Button>Create store</Button>
        </form>
      </Card>
    </Shell>
  );
}
