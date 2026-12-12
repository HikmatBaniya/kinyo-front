"use client";
import { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { useStoreId } from "@/components/StoreShell";
import { Badge, Button, PageHeader, Skel } from "@/components/ui";
import { MyStore } from "@/lib/api";
import { LAST_STORE, call, useBusy, useLoad } from "@/lib/client";
import { dash, storefrontLabel, storefrontUrl } from "@/lib/routes";
import PlanSummary, { PremiumTag } from "@/components/PlanSummary";
import { locked, useStorePlan } from "@/lib/plans";

type Form = { name: string; fee: string; free: string };
const fromStore = (s: MyStore): Form => ({ name: s.name, fee: String(Number(s.shipping_fee)), free: s.free_shipping_over ? String(Number(s.free_shipping_over)) : "" });
const field = "h-10 w-full rounded-xl border border-ink-200 bg-white px-3 text-sm transition placeholder:text-ink-400 hover:border-ink-300 focus:border-ink-900 focus:outline-none focus:ring-4 focus:ring-marigold-500/25 disabled:cursor-not-allowed disabled:bg-ink-50 disabled:text-ink-500";

export default function Settings() {
  const id = useStoreId();
  const { data, reload } = useLoad(() => call<MyStore[]>("/stores/mine"));
  const store = data?.find((s) => s.id === id);
  const owner = store?.role === "owner";
  const [f, setF] = useState<Form | null>(null);
  const [saved, setSaved] = useState<Form | null>(null);
  const [note, setNote] = useState<{ ok: boolean; text: string } | null>(null);
  const [copied, setCopied] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [busy, run] = useBusy();
  const plan = useStorePlan(id);
  const noFree = locked(plan, "free_shipping");

  useEffect(() => { if (store) { const v = fromStore(store); setF(v); setSaved(v); } }, [store]);
  const dirty = useMemo(() => !!f && !!saved && JSON.stringify(f) !== JSON.stringify(saved), [f, saved]);
  const set = (k: keyof Form) => (e: React.ChangeEvent<HTMLInputElement>) => { setF((x) => (x ? { ...x, [k]: e.target.value } : x)); setNote(null); };

  async function save(e?: React.FormEvent) {
    e?.preventDefault();
    if (!f || !dirty) return;
    await run(async () => {
      try {
        await call("/store/settings", { method: "PATCH", storeId: id, body: { name: f.name.trim(), shipping_fee: f.fee || "0", free_shipping_over: f.free || null } });
        setSaved(f); setNote({ ok: true, text: "Changes saved" }); reload();
      } catch (x) { setNote({ ok: false, text: (x as Error).message }); }
    });
  }
  async function copy() {
    if (!store) return;
    try { await navigator.clipboard.writeText(storefrontUrl(store.slug)); setCopied(true); setTimeout(() => setCopied(false), 1500); } catch {}
  }

  if (!store || !f) {
    return (
      <div className="mx-auto max-w-4xl">
        <PageHeader title="Settings" />
        <div className="space-y-5" aria-busy="true">{[0, 1].map((i) => <div key={i} className="rounded-2xl border border-ink-200 bg-white p-5">{[0, 1, 2].map((j) => <Skel key={j} className="mb-3 h-10 !rounded-xl" />)}</div>)}</div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-4xl">
      <PageHeader title="Settings" sub="Store details, delivery and account actions.">
        {owner && (
          <div className="flex items-center gap-3">
            {note && <span role="status" className={`hidden text-sm font-semibold sm:inline ${note.ok ? "text-leaf-600" : "text-magenta-600"}`}>{note.text}</span>}
            {dirty && <button type="button" onClick={() => { setF(saved); setNote(null); }} className="text-sm font-semibold text-ink-500 hover:text-ink-900">Discard</button>}
            <Button busy={busy} disabled={!dirty} onClick={() => save()}>{busy ? "Saving…" : dirty ? "Save changes" : "Saved"}</Button>
          </div>
        )}
      </PageHeader>
      {note && !note.ok && <p role="alert" className="mb-4 rounded-xl bg-magenta-100 px-3.5 py-2.5 text-sm text-magenta-600 sm:hidden">{note.text}</p>}
      {!owner && <p className="mb-5 rounded-xl bg-ink-100 px-3.5 py-2.5 text-sm text-ink-600">You&apos;re a {store.role} here. Only the owner can change these settings.</p>}

      {plan && <div className="mb-5"><Group title="Plan"><PlanSummary plan={plan} /></Group></div>}
      <form onSubmit={save} className="space-y-5">
        <fieldset disabled={!owner}>
          <Group title="Store">
            <Row label="Store name" hint="Shown in your store header, emails and receipts.">
              <input required minLength={2} maxLength={120} value={f.name} onChange={set("name")} className={field} />
            </Row>
            <Row label="Store address" hint="Fixed, so links you've shared keep working.">
              <div className="flex h-10 items-center gap-1 rounded-xl border border-ink-200 bg-ink-50 pl-3 pr-1">
                <span className="min-w-0 flex-1 truncate font-mono text-xs text-ink-600">{storefrontLabel(store.slug)}</span>
                <button type="button" onClick={copy} className="rounded-lg px-2 py-1 text-xs font-semibold text-ink-700 hover:bg-white">{copied ? "Copied ✓" : "Copy"}</button>
                <a href={storefrontUrl(store.slug)} target="_blank" rel="noreferrer" className="rounded-lg px-2 py-1 text-xs font-semibold text-ink-700 hover:bg-white" aria-label="Open storefront">Open ↗</a>
              </div>
            </Row>
            <Row label="Overview">
              <div className="flex flex-wrap items-center gap-2 text-sm">
                <Badge v={store.status} />
                <Chip>{store.currency}</Chip>
                <Chip>You&apos;re <b className="font-semibold capitalize text-ink-900">{store.role}</b></Chip>
              </div>
            </Row>
          </Group>

          <div className="h-5" />

          <Group title="Delivery">
            <Row label="Delivery charge" hint="Added to every order at checkout.">
              <Money value={f.fee} onChange={set("fee")} />
            </Row>
            <Row label="Free delivery over" hint={noFree ? "Not part of your plan. You can still clear an amount you set before." : "Leave empty to always charge delivery."}>
              {noFree && <span className="mb-1.5 block"><PremiumTag /></span>}
              <Money value={f.free} onChange={set("free")} placeholder="No free delivery" disabled={noFree && !f.free} />
            </Row>
          </Group>
        </fieldset>
        <button type="submit" className="hidden" aria-hidden tabIndex={-1} />
      </form>

      <section className="mt-5 overflow-hidden rounded-2xl border border-magenta-600/25 bg-white">
        <h2 className="border-b border-magenta-600/15 bg-magenta-100/40 px-5 py-3 text-xs font-bold uppercase tracking-[0.14em] text-magenta-600">Danger zone</h2>
        {owner ? (
          <Row label="Delete this store" hint="Removes the storefront, products, orders, customers, team and photos. Can't be undone.">
            <div className="flex sm:justify-end"><Button variant="danger" onClick={() => setDeleting(true)}>Delete store</Button></div>
          </Row>
        ) : (
          <Row label="Leave this store" hint="You lose access straight away. The owner can add you again.">
            <div className="flex sm:justify-end"><a href={dash(`/store/${id}/team`)} className="rounded-xl border border-ink-200 px-4 py-2.5 text-sm font-semibold hover:bg-ink-50">Leave from Team</a></div>
          </Row>
        )}
      </section>

      {deleting && <DeleteDialog store={store} onClose={() => setDeleting(false)} />}
    </div>
  );
}

/* ------------------------------------------------------------------ pieces */
function Group({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="dash-in overflow-hidden rounded-2xl border border-ink-200 bg-white">
      <h2 className="border-b border-ink-100 bg-ink-50/60 px-5 py-3 text-xs font-bold uppercase tracking-[0.14em] text-ink-500">{title}</h2>
      <div className="divide-y divide-ink-100">{children}</div>
    </section>
  );
}

/** Label and help on the left, control on the right; stacks on small screens. */
function Row({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <div className="grid gap-2 px-5 py-4 sm:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)] sm:items-center sm:gap-8">
      <div>
        <p className="text-sm font-semibold text-ink-900">{label}</p>
        {hint && <p className="mt-0.5 text-xs leading-relaxed text-ink-500">{hint}</p>}
      </div>
      <div className="min-w-0">{children}</div>
    </div>
  );
}

function Money({ value, onChange, placeholder, disabled }: { value: string; onChange: (e: React.ChangeEvent<HTMLInputElement>) => void; placeholder?: string; disabled?: boolean }) {
  return (
    <div className="relative">
      <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm font-semibold text-ink-400">Rs.</span>
      <input type="number" min="0" step="0.01" inputMode="decimal" value={value} onChange={onChange} placeholder={placeholder ?? "0"} disabled={disabled} className={`${field} tnum pl-11`} />
    </div>
  );
}

const Chip = ({ children }: { children: React.ReactNode }) => (
  <span className="rounded-full bg-ink-100 px-2.5 py-1 text-xs font-medium text-ink-600">{children}</span>
);

function DeleteDialog({ store, onClose }: { store: MyStore; onClose: () => void }) {
  const [text, setText] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const ok = text.trim().toLowerCase() === store.slug;
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === "Escape" && !busy) onClose(); };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [busy, onClose]);

  async function del(e: React.FormEvent) {
    e.preventDefault();
    if (!ok) return;
    setBusy(true); setErr("");
    try {
      await call("/store", { method: "DELETE", storeId: store.id, body: { confirm: text.trim() } });
      if (localStorage.getItem(LAST_STORE) === store.id) localStorage.removeItem(LAST_STORE);
      window.location.href = dash("/?all");
    } catch (x) { setErr((x as Error).message); setBusy(false); }
  }

  return createPortal(
    <div className="fixed inset-0 z-[110] grid place-items-center p-4" role="alertdialog" aria-modal="true" aria-labelledby="del-title">
      <div className="dialog-fade absolute inset-0 bg-ink-950/50" onClick={() => !busy && onClose()} />
      <form onSubmit={del} className="dialog-pop relative w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl">
        <h3 id="del-title" className="text-lg font-bold">Delete {store.name}?</h3>
        <p className="mt-1.5 text-sm text-ink-500">This permanently deletes the storefront and everything in it: products, orders, customers, team members and photos. Customers will no longer be able to visit it.</p>
        <label className="mt-5 block text-sm">
          <span className="mb-1.5 block font-medium text-ink-800">Type <b className="font-mono">{store.slug}</b> to confirm</span>
          <input autoFocus value={text} onChange={(e) => { setText(e.target.value); setErr(""); }} autoComplete="off" spellCheck={false}
            className="h-11 w-full rounded-xl border border-ink-200 px-3.5 font-mono text-sm focus:border-magenta-600 focus:outline-none focus:ring-4 focus:ring-magenta-600/15" />
        </label>
        {err && <p className="mt-3 rounded-lg bg-magenta-100 px-3 py-2 text-sm text-magenta-600" role="alert">{err}</p>}
        <div className="mt-6 flex justify-end gap-2">
          <Button type="button" variant="ghost" onClick={onClose} disabled={busy}>Cancel</Button>
          <Button variant="danger" busy={busy} disabled={!ok}>{busy ? "Deleting…" : "Delete forever"}</Button>
        </div>
      </form>
    </div>,
    document.body,
  );
}
