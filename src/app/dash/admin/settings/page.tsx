"use client";
import { useEffect, useState } from "react";
import Shell from "@/components/Shell";
import { Button, ErrorText, PageHeader, Panel, Skel } from "@/components/ui";
import { call, useLoad } from "@/lib/client";

type S = { signups_open: boolean; auto_approve_stores: boolean; reserved_slugs: string[]; announcement: string; announcement_tone: "info" | "warning"; payments_enabled: boolean; khalti_enabled: boolean; esewa_enabled: boolean };

function Toggle({ label, hint, on, set }: { label: string; hint: string; on: boolean; set: (v: boolean) => void }) {
  return (
    <label className="flex cursor-pointer items-start justify-between gap-6 px-5 py-4">
      <span><span className="block text-sm font-semibold">{label}</span><span className="text-xs text-ink-500">{hint}</span></span>
      <input type="checkbox" role="switch" checked={on} onChange={(e) => set(e.target.checked)} className="mt-1 h-5 w-5 shrink-0 accent-ink-900" />
    </label>
  );
}

export default function PlatformSettingsPage() {
  const { data, error } = useLoad(() => call<S>("/admin/settings"));
  const [f, setF] = useState<S | null>(null);
  const [slugs, setSlugs] = useState("");
  const [saved, setSaved] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  useEffect(() => { if (data) { setF(data); setSlugs(data.reserved_slugs.join(", ")); } }, [data]);
  const set = <K extends keyof S>(k: K, v: S[K]) => { setF((x) => (x ? { ...x, [k]: v } : x)); setSaved(""); };

  const save = async () => {
    if (!f) return;
    setBusy(true); setErr("");
    try {
      const out = await call<S>("/admin/settings", { method: "PUT", body: { ...f, reserved_slugs: slugs.split(/[\s,]+/).filter(Boolean) } });
      setF(out); setSlugs(out.reserved_slugs.join(", ")); setSaved("Saved");
    } catch (e) { setErr((e as Error).message); } finally { setBusy(false); }
  };

  return (
    <Shell path="/admin/settings">
      <PageHeader title="Platform settings" sub="Switches that apply to all of Kinyo.">
        <div className="flex items-center gap-3">{saved && <span role="status" className="text-sm font-semibold text-leaf-600">{saved}</span>}<Button busy={busy} disabled={!f} onClick={save}>Save settings</Button></div>
      </PageHeader>
      <ErrorText>{error || err}</ErrorText>
      {!f ? <Skel className="h-80 !rounded-2xl" /> : (
        <div className="max-w-3xl space-y-5">
          <Panel className="divide-y divide-ink-100 overflow-hidden">
            <h2 className="bg-ink-50/60 px-5 py-3 text-xs font-bold uppercase tracking-[0.14em] text-ink-500">Sign-ups and stores</h2>
            <Toggle label="Allow new sign-ups" hint="When off, only people invited to a store can create an account. Existing users still sign in." on={f.signups_open} set={(v) => set("signups_open", v)} />
            <Toggle label="Approve new stores automatically" hint="When off, new stores wait under Stores until an admin approves them." on={f.auto_approve_stores} set={(v) => set("auto_approve_stores", v)} />
            <div className="px-5 py-4">
              <label className="block text-sm font-semibold" htmlFor="slugs">Reserved store addresses</label>
              <p className="mb-2 text-xs text-ink-500">Nobody can create a store at these addresses. Separate with commas. Stores that already use one keep it.</p>
              <textarea id="slugs" rows={3} value={slugs} onChange={(e) => { setSlugs(e.target.value); setSaved(""); }} placeholder="help, support, blog"
                className="w-full rounded-xl border border-ink-200 px-3 py-2 font-mono text-sm outline-none focus:border-ink-400" />
            </div>
          </Panel>

          <Panel className="divide-y divide-ink-100 overflow-hidden">
            <h2 className="bg-ink-50/60 px-5 py-3 text-xs font-bold uppercase tracking-[0.14em] text-ink-500">Subscription payments</h2>
            <Toggle label="Allow online subscription payments" hint="Master switch for tenant plan checkout. Turning it off blocks new checkouts; payments already in progress still receive provider verification." on={f.payments_enabled} set={(v) => set("payments_enabled", v)} />
            <Toggle label="Accept Khalti payments" hint="Requires the Khalti sandbox or production secret key to be configured on the backend." on={f.khalti_enabled} set={(v) => set("khalti_enabled", v)} />
            <Toggle label="Accept eSewa payments" hint="Requires the eSewa product code and secret key to be configured on the backend." on={f.esewa_enabled} set={(v) => set("esewa_enabled", v)} />
            <p className="px-5 py-3 text-xs text-ink-500">Provider secrets are stored in backend environment configuration and are never shown here. All three switches must be enabled as appropriate before a provider appears to tenants.</p>
          </Panel>

          <Panel className="divide-y divide-ink-100 overflow-hidden">
            <h2 className="bg-ink-50/60 px-5 py-3 text-xs font-bold uppercase tracking-[0.14em] text-ink-500">Announcement for sellers</h2>
            <div className="space-y-3 px-5 py-4">
              <p className="text-xs text-ink-500">Shown at the top of every seller&apos;s dashboard until they dismiss it. Leave empty to show nothing.</p>
              <textarea rows={2} maxLength={300} value={f.announcement} onChange={(e) => set("announcement", e.target.value)} placeholder="Kinyo will be down for maintenance on Saturday from 10 pm."
                className="w-full rounded-xl border border-ink-200 px-3 py-2 text-sm outline-none focus:border-ink-400" />
              <div className="flex gap-4 text-sm">
                {(["info", "warning"] as const).map((t) => (
                  <label key={t} className="flex items-center gap-2"><input type="radio" name="tone" checked={f.announcement_tone === t} onChange={() => set("announcement_tone", t)} className="accent-ink-900" />{t === "info" ? "Information" : "Warning"}</label>
                ))}
              </div>
              {f.announcement.trim() && <div className={`rounded-xl px-4 py-3 text-sm ${f.announcement_tone === "warning" ? "bg-marigold-100" : "bg-ink-100"}`}>{f.announcement}</div>}
            </div>
          </Panel>
        </div>
      )}
    </Shell>
  );
}
