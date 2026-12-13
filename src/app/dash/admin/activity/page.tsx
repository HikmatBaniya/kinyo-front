"use client";
import Pager, { usePager } from "@/components/Pager";
import { useEffect, useState } from "react";
import Shell from "@/components/Shell";
import { Empty, ErrorText, PageHeader, Panel, Pills, SkelRows } from "@/components/ui";
import { call } from "@/lib/client";
import { dash } from "@/lib/routes";
import { Activity, detail, verb, when } from "@/lib/activity";

type Kind = "" | Activity["target_type"];
const PAGE = 50;

export default function ActivityPage() {
  const [kind, setKind] = useState<Kind>("");
  const [rows, setRows] = useState<Activity[] | null>(null);
  const [more, setMore] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const pager = usePager(rows ?? [], kind);

  const load = async (append: boolean) => {
    setBusy(true); setError("");
    const before = append && rows?.length ? `&before=${encodeURIComponent(rows[rows.length - 1].created_at)}` : "";
    try {
      const page = await call<Activity[]>(`/admin/activity?limit=${PAGE}${kind ? `&kind=${kind}` : ""}${before}`);
      setRows((cur) => (append && cur ? [...cur, ...page] : page));
      setMore(page.length === PAGE);
    } catch (e) { setError((e as Error).message); } finally { setBusy(false); }
  };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { setRows(null); load(false); }, [kind]);

  const link = (a: Activity) => a.target_type === "store" && a.target_id ? dash(`/admin/stores/${a.target_id}`)
    : a.target_type === "plan" ? dash("/admin/plans") : a.target_type === "user" ? dash("/admin/users") : dash("/admin/settings");

  return (
    <Shell path="/admin/activity">
      <PageHeader title="Activity" sub="Every change a platform admin made, newest first.">
        <Pills label="Show" value={kind} onChange={setKind} options={[
          { v: "", label: "All" }, { v: "store", label: "Stores" }, { v: "plan", label: "Plans" }, { v: "user", label: "Users" }, { v: "settings", label: "Settings" },
        ]} />
      </PageHeader>
      <ErrorText>{error}</ErrorText>
      <Panel className="overflow-hidden">
        {!rows ? <SkelRows rows={6} label="Loading activity" /> : rows.length === 0 ? <Empty icon="receipt" title="Nothing yet" text="Approvals, plan changes and other admin actions show up here." /> : (
          <ol className="divide-y divide-ink-100">
            {pager.slice.map((a) => (
              <li key={a.id} className="flex flex-wrap items-baseline gap-x-3 gap-y-1 px-5 py-3.5 text-sm">
                <span className="w-40 shrink-0 text-xs text-ink-500">{when(a.created_at)}</span>
                <span className="min-w-0 flex-1">
                  <b>{a.actor_name}</b> {verb(a)} <a href={link(a)} className="font-semibold underline-offset-2 hover:underline">{a.target_label}</a>
                  {detail(a) && <span className="block text-xs text-ink-500">{detail(a)}</span>}
                </span>
              </li>
            ))}
          </ol>
        )}
        <Pager {...pager} hasMore={more} busy={busy} onMore={() => load(true)} />
      </Panel>
    </Shell>
  );
}
