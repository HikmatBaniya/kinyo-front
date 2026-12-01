"use client";
import Shell from "@/components/Shell";
import { Badge, Button, ErrorText, PageHeader, Panel } from "@/components/ui";
import { Store } from "@/lib/api";
import { call, useLoad } from "@/lib/client";

export default function Admin() {
  const { data, error, reload } = useLoad(() => call<Store[]>("/admin/stores"));
  const act = (id: string, a: string) => async () => { await call(`/admin/stores/${id}/${a}`, { method: "POST" }); reload(); };
  const pending = data?.filter((s) => s.status === "pending").length ?? 0;
  return (
    <Shell path="/admin">
      <PageHeader title="Platform stores" sub={data ? `${data.length} stores, ${pending} waiting for approval` : undefined} />
      <ErrorText>{error}</ErrorText>
      <Panel className="overflow-hidden">
        <div className="overflow-x-auto"><table className="w-full min-w-[640px] text-left text-sm">
          <thead className="bg-ink-50 text-ink-500"><tr><th className="px-5 py-3 font-medium">Store</th><th className="font-medium">Address</th><th className="font-medium">Status</th><th /></tr></thead>
          <tbody className="divide-y divide-ink-100">
            {data?.map((s) => (
              <tr key={s.id}>
                <td className="px-5 py-3.5 font-semibold">{s.name}</td>
                <td className="text-ink-500">{s.slug}</td>
                <td><Badge v={s.status} /></td>
                <td className="px-5 text-right">
                  {s.status === "pending" && <Button variant="accent" onClick={act(s.id, "approve")}>Approve</Button>}
                  {s.status === "active" && <Button variant="ghost" onClick={act(s.id, "suspend")}>Suspend</Button>}
                  {s.status === "suspended" && <Button variant="ghost" onClick={act(s.id, "reinstate")}>Reinstate</Button>}
                </td>
              </tr>
            ))}
          </tbody>
        </table></div>
        {data?.length === 0 && <p className="p-8 text-center text-ink-500">No stores have registered yet.</p>}
      </Panel>
    </Shell>
  );
}
