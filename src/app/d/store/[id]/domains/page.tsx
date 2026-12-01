"use client";
import { useState } from "react";
import { useStoreId } from "@/components/StoreShell";
import { Badge, Button, Card, ErrorText, Input } from "@/components/ui";
import { Domain } from "@/lib/api";
import { call, useLoad } from "@/lib/client";

export default function Domains() {
  const id = useStoreId();
  const { data, reload } = useLoad(() => call<Domain[]>("/store/domains", { storeId: id }), [id]);
  const [host, setHost] = useState("");
  const [err, setErr] = useState("");
  const run = (fn: () => Promise<unknown>) => async () => { setErr(""); try { await fn(); reload(); } catch (e) { setErr((e as Error).message); } };

  return (
    <div className="max-w-2xl space-y-4">
      <ErrorText>{err}</ErrorText>
      {data?.map((d) => (
        <Card key={d.id}>
          <div className="flex items-center justify-between"><h3 className="font-medium">{d.host}</h3><Badge v={d.verified ? "active" : "pending"} /></div>
          {!d.verified && (
            <>
              <p className="mt-2 text-sm text-gray-600">Add a DNS TXT record, then verify:</p>
              <code className="mt-1 block break-all rounded bg-gray-100 p-2 text-xs">_kinyo-verify.{d.host} TXT {d.verification_token}</code>
              <Button className="mt-3" onClick={run(() => call(`/store/domains/${d.id}/verify`, { method: "POST", storeId: id }))}>Verify</Button>
            </>
          )}
          <button className="mt-3 block text-xs text-red-700 underline" onClick={run(() => call(`/store/domains/${d.id}`, { method: "DELETE", storeId: id }))}>Remove</button>
        </Card>
      ))}
      <Card>
        <form className="flex items-end gap-3" onSubmit={(e) => { e.preventDefault(); run(() => call("/store/domains", { storeId: id, body: { host } }).then(() => setHost("")))(); }}>
          <div className="flex-1"><Input label="Custom domain" placeholder="shop.example.com" required value={host} onChange={(e) => setHost(e.target.value)} /></div>
          <Button>Add</Button>
        </form>
      </Card>
    </div>
  );
}
