"use client";
import { useEffect, useRef, useState } from "react";
import { Spinner } from "./ui";
import { Store } from "@/lib/api";
import { dash, storefrontLabel } from "@/lib/routes";
import { LAST_STORE, call } from "@/lib/client";

/** Open the dialog from anywhere: openCreateStore() */
export const NEW_STORE_EVENT = "kinyo:new-store";
export const openCreateStore = () => window.dispatchEvent(new Event(NEW_STORE_EVENT));

export const SLUG_RE = /^[a-z0-9](?:[a-z0-9-]{1,38}[a-z0-9])$/;

/** "Himal Kurta & Co." -> "himal-kurta-co" */
export function slugify(s: string) {
  return s.normalize("NFKD").replace(/[̀-ͯ]/g, "").toLowerCase()
    .replace(/&/g, " and ").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 40).replace(/-+$/g, "");
}

type Check = { state: "idle" | "checking" | "ok" | "bad"; reason?: string | null; suggestion?: string | null };

export default function CreateStoreDialog() {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [touched, setTouched] = useState(false); // once the seller edits the address, stop auto-filling it
  const [check, setCheck] = useState<Check>({ state: "idle" });
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const nameRef = useRef<HTMLInputElement>(null);
  const reqId = useRef(0);

  useEffect(() => {
    const on = () => { setOpen(true); setName(""); setSlug(""); setTouched(false); setErr(""); setCheck({ state: "idle" }); };
    window.addEventListener(NEW_STORE_EVENT, on);
    return () => window.removeEventListener(NEW_STORE_EVENT, on);
  }, []);

  useEffect(() => {
    if (!open) return;
    const t = setTimeout(() => nameRef.current?.focus(), 30);
    const key = (e: KeyboardEvent) => { if (e.key === "Escape" && !busy) setOpen(false); };
    document.addEventListener("keydown", key);
    document.body.style.overflow = "hidden";
    return () => { clearTimeout(t); document.removeEventListener("keydown", key); document.body.style.overflow = ""; };
  }, [open, busy]);

  // Live availability check, debounced; stale answers are ignored.
  useEffect(() => {
    if (!slug) { setCheck({ state: "idle" }); return; }
    if (!SLUG_RE.test(slug)) { setCheck({ state: "bad", reason: slug.length < 3 ? "At least 3 characters" : "Use a-z, 0-9 and hyphens, starting and ending with a letter or number" }); return; }
    setCheck({ state: "checking" });
    const id = ++reqId.current;
    const t = setTimeout(() => {
      call<{ available: boolean; reason: string | null; suggestion: string | null }>(`/stores/slug-available?slug=${encodeURIComponent(slug)}`)
        .then((r) => { if (id === reqId.current) setCheck(r.available ? { state: "ok" } : { state: "bad", reason: r.reason, suggestion: r.suggestion }); })
        .catch(() => { if (id === reqId.current) setCheck({ state: "idle" }); }); // offline check is a nicety; submit still validates
    }, 350);
    return () => clearTimeout(t);
  }, [slug]);

  if (!open) return null;

  const onName = (v: string) => { setName(v); if (!touched) setSlug(slugify(v)); };
  const canSubmit = name.trim().length >= 2 && SLUG_RE.test(slug) && check.state !== "bad" && !busy;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!canSubmit) return;
    setBusy(true); setErr("");
    try {
      const s = await call<Store>("/stores", { body: { name: name.trim(), slug } });
      localStorage.setItem(LAST_STORE, s.id);
      window.location.href = dash(`/store/${s.id}?welcome=1`);
    } catch (e) {
      const m = (e as Error).message;
      if (/taken/i.test(m)) setCheck({ state: "bad", reason: "This address was just taken. Try another." });
      else setErr(m);
      setBusy(false);
    }
  }

  return (
    <div className="fixed inset-0 z-[100] flex items-end justify-center sm:items-center sm:p-4" role="dialog" aria-modal="true" aria-labelledby="new-store-title">
      <button aria-label="Close" tabIndex={-1} onClick={() => !busy && setOpen(false)} className="dialog-fade absolute inset-0 cursor-default bg-ink-950/50 backdrop-blur-sm" />
      <form onSubmit={submit} className="dialog-pop relative w-full max-w-lg overflow-hidden rounded-t-3xl bg-white shadow-2xl sm:rounded-3xl">
        <div className="relative overflow-hidden bg-ink-900 px-6 pb-6 pt-6 text-white">
          <div className="bg-grid-dark absolute inset-0" aria-hidden />
          <div className="absolute -right-12 -top-16 h-48 w-48 rounded-full bg-marigold-500/30 blur-3xl" aria-hidden />
          <div className="relative flex items-start justify-between gap-4">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.14em] text-marigold-400">New store</p>
              <h2 id="new-store-title" className="mt-1.5 text-2xl font-extrabold">Open a new store</h2>
              <p className="mt-1 text-sm text-ink-300">A name and an address. Products, logo and colours come next.</p>
            </div>
            <button type="button" onClick={() => !busy && setOpen(false)} aria-label="Close dialog" className="rounded-lg p-1.5 text-ink-300 hover:bg-white/10 hover:text-white">
              <svg width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden><path d="M4 4l10 10M14 4L4 14" /></svg>
            </button>
          </div>
          {/* live preview card */}
          <div className="relative mt-5 flex items-center gap-3 rounded-2xl border border-white/10 bg-white/5 p-3">
            <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-marigold-500 font-display text-lg font-extrabold text-ink-950">{(name.trim()[0] ?? "?").toUpperCase()}</span>
            <div className="min-w-0">
              <p className="truncate font-display font-bold">{name.trim() || "Your store name"}</p>
              <p className="truncate font-mono text-xs text-ink-300">{storefrontLabel(slug || "your-address")}</p>
            </div>
          </div>
        </div>

        <div className="space-y-4 p-6">
          <label className="block">
            <span className="mb-1.5 block text-sm font-semibold text-ink-700">Store name</span>
            <input ref={nameRef} required minLength={2} maxLength={120} value={name} onChange={(e) => onName(e.target.value)} placeholder="Himal Handicrafts"
              className="w-full rounded-xl border border-ink-200 px-3.5 py-3 text-ink-900 transition-colors placeholder:text-ink-300 hover:border-ink-300 focus:border-ink-900 focus:outline-none focus:ring-4 focus:ring-marigold-500/25" />
          </label>

          <label className="block">
            <span className="mb-1.5 flex items-center justify-between text-sm font-semibold text-ink-700">
              Store address
              {touched && name && slug !== slugify(name) && (
                <button type="button" onClick={() => { setTouched(false); setSlug(slugify(name)); }} className="text-xs font-semibold text-ink-500 underline-offset-2 hover:text-ink-900 hover:underline">Match name</button>
              )}
            </span>
            <span className={`flex items-center rounded-xl border bg-white transition-colors focus-within:ring-4 ${check.state === "bad" ? "border-magenta-600/60 focus-within:ring-magenta-100" : check.state === "ok" ? "border-leaf-600/50 focus-within:ring-leaf-100" : "border-ink-200 focus-within:border-ink-900 focus-within:ring-marigold-500/25"}`}>
              <input required value={slug} maxLength={40} spellCheck={false} autoCapitalize="none"
                onChange={(e) => { setTouched(true); setSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, "-").replace(/-{2,}/g, "-")); }}
                aria-invalid={check.state === "bad"} aria-describedby="slug-status" placeholder="himal-handicrafts"
                className="min-w-0 flex-1 rounded-xl bg-transparent px-3.5 py-3 font-mono text-sm text-ink-900 placeholder:text-ink-300 focus:outline-none" />
              <span className="pr-3.5">
                {check.state === "checking" && <Spinner className="h-4 w-4 text-ink-400" />}
                {check.state === "ok" && <span className="grid h-5 w-5 place-items-center rounded-full bg-leaf-600 text-[11px] font-bold text-white">✓</span>}
                {check.state === "bad" && <span className="grid h-5 w-5 place-items-center rounded-full bg-magenta-600 text-[11px] font-bold text-white">!</span>}
              </span>
            </span>
            <span id="slug-status" aria-live="polite" className="mt-1.5 block min-h-5 text-xs">
              {check.state === "ok" && <span className="font-semibold text-leaf-600">Available. Customers will visit {storefrontLabel(slug)}</span>}
              {check.state === "checking" && <span className="text-ink-500">Checking…</span>}
              {check.state === "idle" && <span className="text-ink-500">Lowercase letters, numbers and hyphens. You can&apos;t change it later.</span>}
              {check.state === "bad" && (
                <span className="text-magenta-600">{check.reason}
                  {check.suggestion && <> · <button type="button" onClick={() => { setTouched(true); setSlug(check.suggestion!); }} className="font-semibold underline underline-offset-2">Use {check.suggestion}</button></>}
                </span>
              )}
            </span>
          </label>

          {err && <p role="alert" className="rounded-xl bg-magenta-100 px-3 py-2 text-sm text-magenta-600">{err}</p>}

          <div className="flex flex-col-reverse gap-2 pt-1 sm:flex-row sm:justify-end">
            <button type="button" onClick={() => setOpen(false)} disabled={busy} className="rounded-xl border border-ink-200 px-5 py-3 text-sm font-semibold hover:bg-ink-50 disabled:opacity-60">Cancel</button>
            <button disabled={!canSubmit} className="inline-flex items-center justify-center gap-2 rounded-xl bg-marigold-500 px-5 py-3 text-sm font-bold text-ink-950 shadow-[0_8px_20px_-10px_rgba(242,169,0,0.9)] transition hover:bg-marigold-400 disabled:cursor-not-allowed disabled:opacity-50">
              {busy ? <><Spinner /> Creating your store…</> : <>Create store →</>}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}
