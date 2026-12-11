"use client";
import { useEffect, useRef, useState } from "react";
import { Spinner } from "./ui";
import { MyStore } from "@/lib/api";
import { dash, storefrontLabel } from "@/lib/routes";
import { LAST_STORE, call } from "@/lib/client";
import { SLUG_RE, slugify } from "./CreateStoreDialog";

type Check = { state: "idle" | "checking" | "ok" | "bad"; reason?: string | null; suggestion?: string | null };

/** Onboarding for a seller with no stores yet: one field, a live preview, and the road ahead. */
export default function FirstStore({ first, greet }: { first: string; greet: string }) {
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [editSlug, setEditSlug] = useState(false); // once opened, the address stops following the name
  const [check, setCheck] = useState<Check>({ state: "idle" });
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const reqId = useRef(0);

  // Live availability, debounced; stale answers are ignored.
  useEffect(() => {
    if (!slug) { setCheck({ state: "idle" }); return; }
    if (!SLUG_RE.test(slug)) { setCheck({ state: "bad", reason: slug.length < 3 ? "At least 3 characters" : "Use a-z, 0-9 and hyphens" }); return; }
    setCheck({ state: "checking" });
    const id = ++reqId.current;
    const t = setTimeout(() => {
      call<{ available: boolean; reason: string | null; suggestion: string | null }>(`/stores/slug-available?slug=${encodeURIComponent(slug)}`)
        .then((r) => { if (id === reqId.current) setCheck(r.available ? { state: "ok" } : { state: "bad", reason: r.reason, suggestion: r.suggestion }); })
        .catch(() => { if (id === reqId.current) setCheck({ state: "idle" }); });
    }, 350);
    return () => clearTimeout(t);
  }, [slug]);

  const onName = (v: string) => { setName(v); if (!editSlug) setSlug(slugify(v)); };
  const canSubmit = name.trim().length >= 2 && SLUG_RE.test(slug) && check.state !== "bad" && !busy;
  const display = name.trim() || "Your Store";

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!canSubmit) return;
    setBusy(true); setErr("");
    try {
      const s = await call<MyStore>("/stores", { body: { name: name.trim(), slug } });
      localStorage.setItem(LAST_STORE, s.id);
      window.location.href = dash(`/store/${s.id}?welcome=1`);
    } catch (e) {
      const m = (e as Error).message;
      if (/taken/i.test(m)) { setCheck({ state: "bad", reason: "This address was just taken. Try another." }); setEditSlug(true); }
      else setErr(m);
      setBusy(false);
    }
  }

  const steps = [
    { label: "Create your account", s: "done" },
    { label: "Name your store", s: "now" },
    { label: "Add your first product", s: "next" },
    { label: "Share your link", s: "next" },
  ];

  return (
    <section className="dash-in overflow-hidden rounded-3xl bg-ink-900 text-white">
      <div className="grid lg:grid-cols-[1.1fr_1fr]">
        {/* ---------- left: the one thing to do ---------- */}
        <div className="relative p-6 sm:p-10">
          <p className="text-sm font-semibold text-marigold-400">{greet}{first && `, ${first}`} 👋</p>
          <h1 className="mt-2 text-3xl font-extrabold leading-tight sm:text-4xl">
            What will you <span className="text-marigold-400">call your store?</span>
          </h1>
          <p className="mt-2 max-w-md text-ink-300">You can change it later. Products and a logo come right after.</p>

          <ol className="mt-6 flex flex-wrap gap-x-4 gap-y-2 text-sm" aria-label="Setup steps">
            {steps.map((st, i) => (
              <li key={st.label} className="flex items-center gap-2">
                <span className={`grid h-6 w-6 place-items-center rounded-full text-[11px] font-bold ${st.s === "done" ? "bg-leaf-600 text-white" : st.s === "now" ? "bg-marigold-500 text-ink-950" : "border border-white/20 text-ink-400"}`}>
                  {st.s === "done" ? "✓" : i + 1}
                </span>
                <span className={st.s === "next" ? "text-ink-400" : "font-semibold"}>{st.label}</span>
              </li>
            ))}
          </ol>

          <form onSubmit={submit} className="mt-8 max-w-md">
            <label className="block">
              <span className="mb-1.5 block text-sm font-semibold text-ink-200">Store name</span>
              <input autoFocus required minLength={2} maxLength={120} value={name} onChange={(e) => onName(e.target.value)}
                placeholder="Himal Handicrafts"
                className="w-full rounded-2xl border border-white/15 bg-white/[0.07] px-4 py-3.5 text-lg font-semibold text-white placeholder:text-ink-500 outline-none transition focus:border-marigold-400 focus:bg-white/10" />
            </label>

            <div className="mt-2.5 min-h-[1.5rem] text-sm" aria-live="polite">
              {editSlug ? (
                <label className="flex items-center gap-2 text-ink-300">
                  <span className="shrink-0">Address:</span>
                  <input value={slug} onChange={(e) => setSlug(e.target.value.toLowerCase())} autoFocus
                    className="min-w-0 flex-1 rounded-lg border border-white/15 bg-white/[0.07] px-2.5 py-1 font-mono text-white outline-none focus:border-marigold-400" />
                </label>
              ) : slug ? (
                <p className="text-ink-300">
                  <span className="font-mono text-white">{storefrontLabel(slug)}</span>{" "}
                  <button type="button" onClick={() => setEditSlug(true)} className="font-semibold text-marigold-400 hover:underline">Edit</button>
                </p>
              ) : null}
              {slug && <SlugStatus c={check} onUse={(s) => { setSlug(s); setEditSlug(true); }} />}
            </div>

            {err && <p className="mt-2 text-sm font-semibold text-magenta-400" role="alert">{err}</p>}

            <button disabled={!canSubmit}
              className="group mt-5 inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-marigold-500 py-3.5 font-bold text-ink-950 shadow-[0_14px_30px_-12px_rgba(245,166,35,0.6)] transition hover:bg-marigold-400 disabled:cursor-not-allowed disabled:opacity-50">
              {busy ? <><Spinner /> Opening {display}…</> : <>Open {name.trim() ? display : "my store"} <span className="transition-transform group-hover:translate-x-1">→</span></>}
            </button>
            <p className="mt-3 text-center text-xs text-ink-400">Free · No card needed · Change the name anytime</p>
          </form>
        </div>

        {/* ---------- right: their store, taking shape ---------- */}
        <div className="relative hidden items-center justify-center overflow-hidden bg-white/[0.03] p-10 lg:flex" aria-hidden>
          <div className="absolute -right-24 -top-24 h-80 w-80 rounded-full bg-marigold-500/20 blur-[100px]" />
          <div className="absolute -bottom-24 -left-16 h-72 w-72 rounded-full bg-magenta-600/20 blur-[100px]" />
          <div className="relative w-full max-w-sm rotate-[-1.5deg] overflow-hidden rounded-2xl bg-white text-ink-900 shadow-2xl transition-transform duration-500 hover:rotate-0">
            <div className="flex items-center gap-2 border-b border-ink-100 bg-ink-50 px-4 py-2.5">
              <i className="h-2.5 w-2.5 rounded-full bg-[#ff6159]" /><i className="h-2.5 w-2.5 rounded-full bg-[#ffbd2e]" /><i className="h-2.5 w-2.5 rounded-full bg-[#28c941]" />
              <span className="ml-2 flex-1 truncate rounded-md bg-white px-2.5 py-1 font-mono text-[11px] text-ink-500 ring-1 ring-ink-100">
                {check.state === "ok" && <span className="mr-1 text-leaf-600">🔒</span>}
                <b className="text-ink-900">{storefrontLabel(slug || "your-store")}</b>
              </span>
            </div>
            <div className="p-5">
              <div className="flex items-center gap-3">
                <span className="grid h-10 w-10 place-items-center rounded-xl bg-ink-900 font-display text-lg font-bold text-white">{display.slice(0, 1).toUpperCase()}</span>
                <p className="truncate font-display text-xl font-extrabold">{display}</p>
              </div>
              <div className="mt-5 grid grid-cols-3 gap-2.5">
                {["#fde3ee", "#fff1cc", "#dcf3e7"].map((bg, i) => (
                  <div key={i}><div className="aspect-square rounded-lg" style={{ background: bg }} /><div className="mt-1.5 h-1.5 w-3/4 rounded bg-ink-100" /><div className="mt-1 h-1.5 w-1/2 rounded bg-ink-200" /></div>
                ))}
              </div>
              <div className="mt-5 rounded-xl bg-ink-900 py-2.5 text-center text-sm font-bold text-white">Order now</div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

function SlugStatus({ c, onUse }: { c: Check; onUse: (s: string) => void }) {
  if (c.state === "checking") return <p className="mt-1 inline-flex items-center gap-1.5 text-ink-400"><Spinner className="h-3 w-3" /> Checking address…</p>;
  if (c.state === "ok") return <p className="mt-1 font-semibold text-leaf-400">✓ Available. It&apos;s yours.</p>;
  if (c.state === "bad") return (
    <p className="mt-1 text-magenta-400">
      {c.reason ?? "Not available"}
      {c.suggestion && <> · <button type="button" onClick={() => onUse(c.suggestion!)} className="font-semibold text-marigold-400 hover:underline">Use {c.suggestion}</button></>}
    </p>
  );
  return null;
}
