"use client";
import Shell from "@/components/Shell";
import { Badge, Button, Card, ErrorText } from "@/components/ui";
import { Store } from "@/lib/api";
import { call, useLoad } from "@/lib/client";

export default function Admin() {
  const { data, error, reload } = useLoad(() => call<Store[]>("/admin/stores"));
  const act = (id: string, a: string) => async () => { await call(`/admin/stores/${id}/${a}`, { method: "POST" }); reload(); };
  return (
    <Shell>
      <h1 className="mb-4 text-2xl font-bold">Platform stores</h1>
      <ErrorText>{error}</ErrorText>
      <div className="space-y-3">
        {data?.map((s) => (
          <Card key={s.id}>
            <div className="flex items-center justify-between">
              <div><span className="font-medium">{s.name}</span> <span className="text-sm text-gray-500">{s.slug}</span> <Badge v={s.status} /></div>
              <div className="flex gap-2">
                {s.status === "pending" && <Button onClick={act(s.id, "approve")}>Approve</Button>}
                {s.status === "active" && <Button className="bg-red-700" onClick={act(s.id, "suspend")}>Suspend</Button>}
                {s.status === "suspended" && <Button onClick={act(s.id, "reinstate")}>Reinstate</Button>}
              </div>
            </div>
          </Card>
        ))}
      </div>
    </Shell>
  );
}
