"use client";
import { useEffect, useState } from "react";
import { useStoreId } from "@/components/StoreShell";
import { Button, Card, Input } from "@/components/ui";
import { MyStore } from "@/lib/api";
import { call, useLoad } from "@/lib/client";

export default function Settings() {
  const id = useStoreId();
  const { data } = useLoad(() => call<MyStore[]>("/stores/mine"));
  const store = data?.find((s) => s.id === id);
  const [t, setT] = useState({ primary: "#111827", tagline: "" });
  const [msg, setMsg] = useState("");
  useEffect(() => { if (store) setT({ primary: store.theme.primary ?? "#111827", tagline: store.theme.tagline ?? "" }); }, [store]);

  async function save(e: React.FormEvent) {
    e.preventDefault(); setMsg("");
    try { await call("/store/theme", { method: "PATCH", storeId: id, body: { theme: t } }); setMsg("Saved"); }
    catch (e) { setMsg((e as Error).message); }
  }
  return (
    <Card className="max-w-md">
      <h2 className="mb-3 font-semibold">Storefront theme</h2>
      <form onSubmit={save} className="space-y-3">
        <Input label="Brand colour" type="color" value={t.primary} onChange={(e) => setT({ ...t, primary: e.target.value })} className="h-10 p-1" />
        <Input label="Announcement bar" value={t.tagline} onChange={(e) => setT({ ...t, tagline: e.target.value })} />
        <Button>Save</Button>
        {msg && <p className="text-sm text-gray-600">{msg}</p>}
      </form>
      {store && <p className="mt-4 text-xs text-gray-500">Live at <a className="underline" href={`http://${store.slug}.localhost:3000`}>{store.slug}.localhost:3000</a> once approved.</p>}
    </Card>
  );
}
