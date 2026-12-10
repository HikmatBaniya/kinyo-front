"use client";
import Shell from "@/components/Shell";
import { Avatar, Badge, Button, Empty, ErrorText, PageHeader, Panel, SkelRows, StatTiles } from "@/components/ui";
import { Store } from "@/lib/api";
import { call, useLoad } from "@/lib/client";

export default function Admin() {
  const { data, error, reload } = useLoad(() => call<Store[]>("/admin/stores"));
  const act = (id: string, a: string) => async () => { await call(`/admin/stores/${id}/${a}`, { method: "POST" }); reload(); };
  const pending = data?.filter((s) => s.status === "pending").length ?? 0;
  return (
    <Shell path="/admin">
      <PageHeader eyebrow="Platform admin" title="Platform stores" sub="Approve new stores and keep the platform healthy." />
      <div className="mb-6"><StatTiles cols={4} stats={[
        { label: "All stores", value: data?.length, icon: "store", tone: "ink" },
        { label: "Waiting for approval", value: data ? pending : undefined, icon: "alert", tone: "marigold", alert: pending > 0, note: pending ? "Review below" : "Queue is clear" },
        { label: "Live", value: data?.filter((s) => s.status === "active").length, icon: "check", tone: "leaf" },
        { label: "Suspended", value: data?.filter((s) => s.status === "suspended").length, icon: "draft", tone: "magenta" },
      ]} /></div>
      <ErrorText>{error}</ErrorText>
      <Panel className="overflow-hidden">
        <div className="overflow-x-auto"><table className="w-full min-w-[640px] text-left text-sm">
          <thead className="bg-ink-50/80 text-xs uppercase tracking-wider text-ink-500"><tr><th className="px-5 py-3 font-semibold">Store</th><th className="font-medium">Address</th><th className="font-medium">Status</th><th /></tr></thead>
          <tbody className="divide-y divide-ink-100">
            {data?.map((s) => (
              <tr key={s.id} className="transition-colors hover:bg-ink-50/60">
                <td className="px-5 py-3.5"><span className="flex items-center gap-3 font-semibold"><Avatar name={s.name} size={34} />{s.name}</span></td>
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
        {!data && !error && <SkelRows rows={4} avatar label="Loading stores" />}
        {data?.length === 0 && <Empty icon="store" title="No stores yet" text="New stores appear here for approval as sellers register." />}
      </Panel>
    </Shell>
  );
}
