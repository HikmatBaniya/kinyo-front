"use client";
import { useEffect, useState } from "react";
import { useStoreId } from "@/components/StoreShell";
import { Button, PageHeader, Skel } from "@/components/ui";
import { MyStore, PaymentMode } from "@/lib/api";
import { call, useBusy, useLoad } from "@/lib/client";

type Settings = { khalti_enabled: boolean; payment_mode: PaymentMode; khalti_public_key: string | null; has_khalti_secret: boolean };
const input = "h-11 w-full rounded-xl border border-ink-200 bg-white px-3.5 text-sm transition placeholder:text-ink-400 focus:border-ink-900 focus:outline-none focus:ring-4 focus:ring-marigold-500/20 disabled:bg-ink-50";
const modes: { id: PaymentMode; title: string; description: string; mark: string }[] = [
  { id: "cod", title: "Cash on delivery", description: "Customers pay in cash when their order arrives.", mark: "↓" },
  { id: "khalti", title: "Khalti only", description: "Customers pay online before you confirm the order.", mark: "K" },
  { id: "both", title: "Offer both", description: "Let customers choose how they want to pay.", mark: "⇄" },
];

export default function IntegrationsPage() {
  const id = useStoreId();
  const { data: stores } = useLoad(() => call<MyStore[]>("/stores/mine"));
  const store = stores?.find((s) => s.id === id);
  const owner = store?.role === "owner";
  const [settings, setSettings] = useState<Settings | null>(null);
  const [mode, setMode] = useState<PaymentMode>("cod");
  const [publicKey, setPublicKey] = useState("");
  const [secretKey, setSecretKey] = useState("");
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, run] = useBusy();

  useEffect(() => {
    if (!id) return;
    call<Settings>("/store/payment-settings", { storeId: id }).then((s) => {
      setSettings(s); setMode(s.payment_mode); setPublicKey(s.khalti_public_key ?? "");
    }).catch((e) => setNotice({ ok: false, text: (e as Error).message }));
  }, [id]);

  async function saveMode() {
    await run(async () => {
      try {
        await call("/store/settings", { method: "PATCH", storeId: id, body: { payment_mode: mode } });
        setSettings((s) => s ? { ...s, payment_mode: mode } : s);
        setNotice({ ok: true, text: "Checkout payment options updated." });
      } catch (e) { setNotice({ ok: false, text: (e as Error).message }); }
    });
  }

  async function connect(e: React.FormEvent) {
    e.preventDefault();
    await run(async () => {
      try {
        await call("/store/settings", { method: "PATCH", storeId: id, body: {
          khalti_enabled: true, khalti_public_key: publicKey.trim(), khalti_secret_key: secretKey.trim() || undefined,
        } });
        setSettings((s) => s ? { ...s, khalti_enabled: true, khalti_public_key: publicKey.trim(), has_khalti_secret: true } : s);
        setSecretKey(""); setNotice({ ok: true, text: "Khalti is connected to this store." });
      } catch (e) { setNotice({ ok: false, text: (e as Error).message }); }
    });
  }

  async function disconnect() {
    const nextMode = mode === "khalti" ? "cod" : mode === "both" ? "cod" : "cod";
    await run(async () => {
      try {
        await call("/store/settings", { method: "PATCH", storeId: id, body: { khalti_enabled: false, payment_mode: nextMode } });
        setMode(nextMode); setSettings((s) => s ? { ...s, khalti_enabled: false, payment_mode: nextMode } : s);
        setNotice({ ok: true, text: "Khalti disconnected. Existing orders are unchanged." });
      } catch (e) { setNotice({ ok: false, text: (e as Error).message }); }
    });
  }

  if (!store || !settings) return <div className="mx-auto max-w-5xl"><PageHeader title="Integrations" sub="Connect the tools your store uses."/><div className="rounded-3xl border border-ink-200 bg-white p-6"><Skel className="mb-4 h-8 w-1/3"/><Skel className="h-48"/></div></div>;

  return <div className="mx-auto max-w-5xl pb-12">
    <PageHeader title="Integrations" sub="Connect payment and business tools to your store." />
    {!owner && <p className="mb-5 rounded-2xl border border-ink-200 bg-white px-4 py-3 text-sm text-ink-600">You&apos;re a {store.role}. Only the owner can change integrations.</p>}

    <div className="mb-5 flex gap-2 overflow-x-auto border-b border-ink-200" role="tablist" aria-label="Integrations">
      <button role="tab" aria-selected="true" className="inline-flex shrink-0 items-center gap-2 border-b-2 border-ink-900 px-3 py-3 text-sm font-semibold text-ink-900"><KhaltiMark/>Khalti</button>
      <button role="tab" aria-selected="false" disabled className="inline-flex shrink-0 items-center gap-2 border-b-2 border-transparent px-3 py-3 text-sm font-medium text-ink-400">Slack <span className="rounded-full bg-ink-100 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide">Coming soon</span></button>
    </div>

    <section className="relative mb-5 overflow-hidden rounded-3xl bg-[#24105f] p-6 text-white sm:p-8">
      <div className="absolute -right-12 -top-24 h-64 w-64 rounded-full bg-[#7046d7]/60 blur-3xl" />
      <div className="relative flex flex-col justify-between gap-6 sm:flex-row sm:items-center">
        <div className="flex items-start gap-4"><KhaltiMark large/><div><div className="flex flex-wrap items-center gap-2"><h2 className="text-xl font-bold">Khalti payments</h2><span className={`rounded-full px-2.5 py-1 text-[11px] font-bold ${settings.khalti_enabled ? "bg-emerald-300/15 text-emerald-200" : "bg-white/10 text-white/70"}`}>{settings.khalti_enabled ? "CONNECTED" : "NOT CONNECTED"}</span></div><p className="mt-1 max-w-xl text-sm leading-relaxed text-white/70">Accept online payments directly into your Khalti merchant account. You decide which methods shoppers see.</p></div></div>
        <div className="rounded-2xl border border-white/15 bg-white/10 px-4 py-3 text-sm"><p className="text-white/55">Checkout mode</p><p className="mt-1 font-semibold text-white">{mode === "both" ? "COD + Khalti" : mode === "cod" ? "Cash on delivery" : "Khalti only"}</p></div>
      </div>
      <div className="relative mt-7 flex flex-wrap gap-x-6 gap-y-2 border-t border-white/15 pt-4 text-xs text-white/65"><span>✓ Payments settle to your account</span><span>✓ Secret key encrypted and private</span></div>
    </section>

    {notice && <p role={notice.ok ? "status" : "alert"} className={`mb-5 rounded-xl px-4 py-3 text-sm font-medium ${notice.ok ? "bg-leaf-100 text-leaf-600" : "bg-magenta-100 text-magenta-600"}`}>{notice.text}</p>}

    <section className="mb-5 rounded-3xl border border-ink-200 bg-white p-5 sm:p-7">
      <div className="flex flex-wrap items-start justify-between gap-4"><div><p className="text-xs font-bold uppercase tracking-[.15em] text-ink-400">Checkout experience</p><h2 className="mt-1 text-xl font-bold">Choose how customers can pay</h2><p className="mt-1 text-sm text-ink-500">Your selection appears on your storefront checkout.</p></div>{owner && <Button busy={busy} disabled={mode === settings.payment_mode} onClick={saveMode}>Save payment options</Button>}</div>
      <div className="mt-5 grid gap-3 md:grid-cols-3">{modes.map((m) => {
        const selected = mode === m.id;
        const needsKhalti = m.id !== "cod" && !settings.khalti_enabled;
        return <button key={m.id} type="button" disabled={!owner} onClick={() => { setMode(m.id); setNotice(null); }} className={`relative rounded-2xl border p-4 text-left transition ${selected ? "border-ink-900 bg-ink-50 ring-2 ring-ink-900/5" : "border-ink-200 hover:border-ink-400"} disabled:cursor-default`}>
          <span className={`grid h-10 w-10 place-items-center rounded-xl text-lg font-bold ${m.id === "khalti" ? "bg-[#5b2bbf] text-white" : selected ? "bg-ink-900 text-white" : "bg-ink-100 text-ink-700"}`}>{m.mark}</span>
          <span className="mt-4 block text-sm font-bold text-ink-900">{m.title}</span><span className="mt-1 block min-h-10 text-xs leading-relaxed text-ink-500">{m.description}</span>
          <span className="mt-4 flex items-center justify-between border-t border-ink-100 pt-3 text-xs">{needsKhalti ? <span className="font-medium text-marigold-600">Connect Khalti first</span> : <span className="text-ink-400">{selected ? "Selected" : ""}</span>}<span className={`grid h-5 w-5 place-items-center rounded-full border ${selected ? "border-ink-900 bg-ink-900 text-white" : "border-ink-300"}`}>{selected ? "✓" : ""}</span></span>
        </button>;
      })}</div>
      {mode !== "cod" && !settings.khalti_enabled && <p className="mt-3 text-xs text-marigold-600">Connect Khalti below before saving this checkout mode.</p>}
    </section>

    <section className="rounded-3xl border border-ink-200 bg-white p-5 sm:p-7">
      <div className="mb-5 flex items-start gap-3"><KhaltiMark/><div><h2 className="font-bold">Merchant credentials</h2><p className="mt-1 text-sm text-ink-500">Use the API keys from your Khalti merchant dashboard.</p></div></div>
      <form onSubmit={connect} className="grid gap-4 md:grid-cols-2">
        <label className="text-sm font-semibold text-ink-800">Public key<input required disabled={!owner} autoComplete="off" value={publicKey} onChange={(e) => setPublicKey(e.target.value)} placeholder="Enter your Khalti public key" className={`${input} mt-1.5`} /></label>
        <label className="text-sm font-semibold text-ink-800">Secret key<input required={!settings.has_khalti_secret} disabled={!owner} type="password" autoComplete="new-password" value={secretKey} onChange={(e) => setSecretKey(e.target.value)} placeholder={settings.has_khalti_secret ? "Saved securely · enter to replace" : "Enter your Khalti secret key"} className={`${input} mt-1.5`} /></label>
        <div className="flex flex-wrap items-center gap-3 md:col-span-2">{owner && <Button busy={busy} disabled={!publicKey.trim() || (!secretKey.trim() && !settings.has_khalti_secret)}>{settings.khalti_enabled ? "Update credentials" : "Connect Khalti"}</Button>}{settings.khalti_enabled && owner && <Button type="button" variant="ghost" disabled={busy} onClick={disconnect}>Disconnect</Button>}<span className="text-xs text-ink-400">Secret key is encrypted at rest and never displayed again.</span></div>
      </form>
      <div className="mt-5 rounded-2xl bg-ink-50 p-4 text-xs leading-relaxed text-ink-500"><b className="text-ink-700">Before you connect:</b> Copy the API keys from your Khalti merchant dashboard. Customer payments settle to that account.</div>
    </section>
  </div>;
}

function KhaltiMark({ large = false }: { large?: boolean }) {
  return <span className={`grid shrink-0 place-items-center rounded-xl bg-[#5b2bbf] font-black text-white shadow-sm ${large ? "h-12 w-12 text-xl" : "h-9 w-9 text-sm"}`} aria-hidden="true">K</span>;
}
