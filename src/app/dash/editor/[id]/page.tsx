"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useParams } from "next/navigation";
import Logo from "@/components/Logo";
import { Spinner } from "@/components/ui";
import { PremiumTag } from "@/components/PlanSummary";
import { BLOCK_DEFS, Field, GROUP_TYPES, SECTIONS, STARTER, canDuplicate, canRemove, cannotAdd, inheritLabel, newId } from "@/components/editor/schema";
import SectionList from "@/components/editor/SectionList";
import { EDITOR_NS } from "@/components/storefront/EditorBridge";
import { MyStore, mediaUrl } from "@/lib/api";
import { call, getToken, setNext, uploadImage, useLoad } from "@/lib/client";
import { Design, resolveDesign } from "@/lib/design";
import { BLOCKS, Block, PageDoc, PageKind, Section, SectionType, videoEmbed } from "@/lib/pages";
import { dash, storefrontUrl } from "@/lib/routes";

type PageState = { kind: PageKind; draft: PageDoc; published: PageDoc; version: number; published_at: string | null; customized: boolean; can_edit: boolean };
type Status = "idle" | "pending" | "saving" | "error" | "conflict";
const KINDS: PageKind[] = ["layout", "home"];
const SAVE_DELAY = 700;
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

export default function SiteEditor() {
  const { id } = useParams<{ id: string }>();
  const stores = useLoad(() => call<MyStore[]>("/stores/mine"), []);
  const store = stores.data?.find((s) => s.id === id) ?? null;
  const design = useMemo(() => (store ? resolveDesign(store.theme) : null), [store]);

  const [pages, setPages] = useState<Record<PageKind, PageState> | null>(null);
  const [loadErr, setLoadErr] = useState("");
  const [selected, setSelected] = useState<string | null>(null);
  const [status, setStatus] = useState<Record<PageKind, Status>>({ layout: "idle", home: "idle" });
  const [error, setError] = useState("");
  const [publishing, setPublishing] = useState(false);
  const [notice, setNotice] = useState("");
  const [device, setDevice] = useState<"desktop" | "mobile">("desktop");
  const [token, setTok] = useState<string | null>(null);
  const [onPage, setOnPage] = useState<Set<string>>(new Set());
  const frame = useRef<HTMLIFrameElement>(null);
  const pagesRef = useRef(pages);
  pagesRef.current = pages;
  const timers = useRef<Partial<Record<PageKind, number>>>({});
  const inflight = useRef<Partial<Record<PageKind, Promise<void>>>>({});

  // Signed in? The editor lives outside the dashboard shell, so it checks for itself.
  useEffect(() => { if (!getToken()) { setNext(dash(`/editor/${id}`)); window.location.href = dash("/login"); } }, [id]);

  useEffect(() => {
    Promise.all(KINDS.map((k) => call<PageState>(`/store/pages/${k}`, { storeId: id })))
      .then(([layout, home]) => setPages({ layout, home }))
      .catch((e) => setLoadErr((e as Error).message));
    const fetchToken = () => call<{ token: string; expires_in: number }>("/store/pages/preview-token", { method: "POST", storeId: id })
      .then((r) => setTok(r.token)).catch(() => {});
    fetchToken();
    const t = window.setInterval(fetchToken, 90 * 60 * 1000); // tokens last two hours
    return () => window.clearInterval(t);
  }, [id]);

  const origin = useMemo(() => (store ? new URL(storefrontUrl(store.slug), window.location.href).origin : ""), [store]);
  // The token only changes the first time: later refreshes keep the frame (and its scroll) in place.
  const [src, setSrc] = useState("");
  useEffect(() => { if (store && token && !src) setSrc(`${storefrontUrl(store.slug).replace(/\/$/, "")}/?kinyo_draft=${encodeURIComponent(token)}`); }, [store, token, src]);

  const tell = useCallback((m: object) => frame.current?.contentWindow?.postMessage({ ns: EDITOR_NS, ...m }, origin || "*"), [origin]);

  useEffect(() => {
    const onMessage = (e: MessageEvent) => {
      if (e.source !== frame.current?.contentWindow || e.origin !== origin || e.data?.ns !== EDITOR_NS) return;
      if (e.data.type === "select" && typeof e.data.id === "string") setSelected(e.data.id);
      if (e.data.type === "ready" && Array.isArray(e.data.sections)) setOnPage(new Set(e.data.sections.map((s: { id: string }) => s.id)));
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, [origin]);

  useEffect(() => { tell({ type: "select", id: selected, scroll: false }); }, [selected, onPage, tell]);

  // ---------- saving ----------
  const save = useCallback(async (kind: PageKind) => {
    await inflight.current[kind]; // one save per page at a time, in order
    const run = (async () => {
      const p = pagesRef.current?.[kind];
      if (!p) return;
      setStatus((s) => ({ ...s, [kind]: "saving" }));
      try {
        const r = await call<PageState>(`/store/pages/${kind}`, { method: "PUT", storeId: id, body: { doc: p.draft, base_version: p.version } });
        // keep anything typed while this save was on its way
        setPages((cur) => cur && { ...cur, [kind]: { ...r, draft: same(cur[kind].draft, p.draft) ? r.draft : cur[kind].draft } });
        setStatus((s) => ({ ...s, [kind]: timers.current[kind] ? "pending" : "idle" }));
        tell({ type: "refresh" });
      } catch (e) {
        const msg = (e as Error).message;
        setStatus((s) => ({ ...s, [kind]: /someone else/i.test(msg) ? "conflict" : "error" }));
        setError(msg);
      }
    })();
    inflight.current[kind] = run;
    await run;
  }, [id, tell]);

  const schedule = useCallback((kind: PageKind) => {
    window.clearTimeout(timers.current[kind]);
    setStatus((s) => ({ ...s, [kind]: "pending" }));
    timers.current[kind] = window.setTimeout(() => { timers.current[kind] = undefined; save(kind); }, SAVE_DELAY);
  }, [save]);

  const flush = useCallback(async () => {
    for (const k of KINDS) {
      if (timers.current[k]) { window.clearTimeout(timers.current[k]); timers.current[k] = undefined; await save(k); }
      await inflight.current[k];
    }
  }, [save]);

  /** Change one page's section list; every edit goes through here and is autosaved. */
  const mutate = (kind: PageKind, change: (list: Section[]) => Section[]) => {
    setPages((cur) => cur && { ...cur, [kind]: { ...cur[kind], draft: { ...cur[kind].draft, sections: change(cur[kind].draft.sections) } } });
    setNotice(""); setError("");
    schedule(kind);
  };
  const update = (kind: PageKind, sid: string, change: (s: Section) => Section) => mutate(kind, (l) => l.map((s) => (s.id === sid ? change(s) : s)));
  const move = (kind: PageKind, from: number, to: number) => mutate(kind, (l) => {
    if (to < 0 || to >= l.length) return l;
    const next = [...l]; const [item] = next.splice(from, 1); next.splice(to, 0, item); return next;
  });
  const addSection = (group: keyof typeof GROUP_TYPES, type: SectionType) => {
    const kind = GROUP_TYPES[group].kind;
    const doc = pagesRef.current![kind].draft;
    const sid = newId(type, doc);
    const start = STARTER[type];
    const fresh = {
      id: sid, type, settings: { ...(start?.settings ?? {}) },
      ...(start?.blocks ? { blocks: start.blocks.map((bl, n) => ({ id: `${bl.type}-${n + 1}`, type: bl.type, settings: { ...bl.settings } })) } : BLOCKS[type] ? { blocks: [] } : {}),
    } as Section;
    mutate(kind, (l) => {
      const next = [...l];
      const mainAt = next.findIndex((s) => s.type === "main");
      const sel = next.findIndex((s) => s.id === selected);
      // after the selected section when it's in the same group, otherwise at the end of the group
      const inGroup = sel >= 0 && (kind === "home" || (group === "top" ? sel < mainAt : sel > mainAt));
      const at = inGroup ? sel + 1 : group === "top" ? mainAt : next.length;
      next.splice(at, 0, fresh);
      return next;
    });
    setSelected(sid);
  };
  const duplicate = (kind: PageKind, sid: string) => {
    const doc = pagesRef.current![kind].draft;
    const src = doc.sections.find((s) => s.id === sid);
    if (!src) return;
    const copy = { ...structuredClone(src), id: newId(src.type, doc) } as Section;
    mutate(kind, (l) => { const i = l.findIndex((s) => s.id === sid); const next = [...l]; next.splice(i + 1, 0, copy); return next; });
    setSelected(copy.id);
  };
  const remove = (kind: PageKind, sid: string) => {
    const s = pagesRef.current![kind].draft.sections.find((x) => x.id === sid);
    if (!s || !window.confirm(`Remove the ${SECTIONS[s.type]?.label ?? "section"} section? You can't undo this yet. (Hiding it keeps its settings.)`)) return;
    mutate(kind, (l) => l.filter((x) => x.id !== sid));
    setSelected(null);
  };

  const publish = async () => {
    setPublishing(true); setError(""); setNotice("");
    try {
      await flush();
      const cur = pagesRef.current!;
      if (KINDS.some((k) => status[k] === "conflict")) throw new Error("Reload the editor first: someone else changed this page.");
      for (const k of KINDS) {
        if (same(cur[k].draft, cur[k].published)) continue; // nothing new on this page
        const r = await call<PageState>(`/store/pages/${k}/publish`, { method: "POST", storeId: id, body: { base_version: cur[k].version } });
        setPages((p) => p && { ...p, [k]: r });
      }
      setNotice("Published. Customers now see these changes.");
    } catch (e) { setError((e as Error).message); }
    finally { setPublishing(false); }
  };

  // Warn before leaving with changes still being saved.
  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => { if (KINDS.some((k) => status[k] === "pending" || status[k] === "saving")) { e.preventDefault(); e.returnValue = ""; } };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [status]);

  // ---------- derived ----------
  const canEdit = !!pages && pages.layout.can_edit && pages.home.can_edit;
  const unpublished = !!pages && KINDS.some((k) => !same(pages[k].draft, pages[k].published));
  const busy = KINDS.some((k) => status[k] === "pending" || status[k] === "saving");
  const tree = useMemo(() => {
    if (!pages) return [];
    const layout = pages.layout.draft.sections;
    const mainAt = layout.findIndex((s) => s.type === "main");
    return [
      { group: "Top of every page", items: layout.slice(0, mainAt).map((s) => ({ kind: "layout" as const, s })) },
      { group: "Home page", items: [{ kind: "layout" as const, s: layout[mainAt] }, ...pages.home.draft.sections.map((s) => ({ kind: "home" as const, s }))] },
      { group: "Bottom of every page", items: layout.slice(mainAt + 1).map((s) => ({ kind: "layout" as const, s })) },
    ];
  }, [pages]);
  const current = tree.flatMap((g) => g.items).find((i) => i.s.id === selected) ?? null;

  const pick = (sid: string) => { setSelected(sid); tell({ type: "select", id: sid, scroll: true }); };

  if (loadErr || stores.error) return <Center><p className="text-magenta-600">{loadErr || stores.error}</p><a href={dash(`/store/${id}/brand`)} className="mt-3 font-semibold underline">Back to the dashboard</a></Center>;
  if (!pages || !store || !design) return <Center><Spinner className="h-6 w-6" /><p className="mt-3 text-sm text-ink-500">Opening the site editor…</p></Center>;

  const saveLabel = KINDS.some((k) => status[k] === "conflict") ? "Changed elsewhere" : KINDS.some((k) => status[k] === "error") ? "Not saved" : busy ? "Saving…" : unpublished ? "Draft saved" : "Published";

  return (
    <div className="flex h-dvh flex-col bg-ink-100 text-ink-900">
      {/* ---------- top bar ---------- */}
      <header className="flex h-14 shrink-0 items-center gap-3 border-b border-ink-200 bg-white px-3">
        <a href={dash(`/store/${id}/brand`)} className="flex items-center gap-2 rounded-lg px-2 py-1.5 text-sm font-semibold text-ink-600 hover:bg-ink-100 hover:text-ink-900" title="Back to the dashboard">
          <span aria-hidden>←</span><span className="hidden sm:inline"><Logo /></span>
        </a>
        <div className="min-w-0">
          <p className="truncate text-sm font-bold">{store.name} <span className="font-normal text-ink-400">· Site editor</span></p>
          <p className={`text-xs ${saveLabel === "Not saved" || saveLabel === "Changed elsewhere" ? "text-magenta-600" : "text-ink-500"}`} aria-live="polite">{saveLabel}</p>
        </div>
        <div className="mx-auto hidden items-center rounded-xl bg-ink-100 p-1 md:flex" role="radiogroup" aria-label="Preview size">
          {(["desktop", "mobile"] as const).map((d) => (
            <button key={d} role="radio" aria-checked={device === d} onClick={() => setDevice(d)}
              className={`rounded-lg px-3 py-1 text-xs font-semibold ${device === d ? "bg-white shadow-sm" : "text-ink-500 hover:text-ink-900"}`}>{d === "desktop" ? "Desktop" : "Phone"}</button>
          ))}
        </div>
        <a href={storefrontUrl(store.slug)} target="_blank" rel="noreferrer" className="ml-auto hidden rounded-lg px-3 py-2 text-sm font-semibold text-ink-600 hover:bg-ink-100 sm:block md:ml-0">View live ↗</a>
        <button onClick={publish} disabled={!canEdit || publishing || !unpublished}
          className="inline-flex items-center gap-2 rounded-xl bg-ink-900 px-4 py-2 text-sm font-bold text-white hover:bg-ink-700 disabled:opacity-40">
          {publishing && <Spinner />}{publishing ? "Publishing…" : "Publish"}
        </button>
      </header>
      {(error || notice || !canEdit) && (
        <div className={`px-4 py-2 text-sm ${error ? "bg-magenta-600/10 text-magenta-600" : !canEdit ? "bg-marigold-100 text-ink-900" : "bg-leaf-100 text-leaf-600"}`} role={error ? "alert" : "status"}>
          {error ? <>{error}{KINDS.some((k) => status[k] === "conflict") && <button onClick={() => window.location.reload()} className="ml-2 font-semibold underline">Reload</button>}</>
            : !canEdit ? <>You can look around, but changing your site needs the <b>Site editor</b> feature<PremiumTag />, and the owner or manager role. <a className="font-semibold underline" href={dash(`/store/${id}/billing`)}>See plans</a></>
            : notice}
        </div>
      )}

      <div className="flex min-h-0 flex-1">
        {/* ---------- sections ---------- */}
        <nav className="w-64 shrink-0 overflow-y-auto border-r border-ink-200 bg-white p-3" aria-label="Sections">
          <SectionList layout={pages.layout.draft.sections} home={pages.home.draft.sections} selected={selected} onPage={onPage} canEdit={canEdit}
            onPick={pick} onMove={move} onToggle={(k, sid) => update(k, sid, (x) => ({ ...x, hidden: !x.hidden }))}
            onAdd={addSection} cannotAdd={(g, t) => cannotAdd(GROUP_TYPES[g].kind, t, pages[GROUP_TYPES[g].kind].draft)} />
          <p className="px-2 text-xs leading-relaxed text-ink-400">Drag sections to reorder them. Click one here or on the page to change it.</p>
        </nav>

        {/* ---------- preview ---------- */}
        <main className="flex min-w-0 flex-1 justify-center overflow-hidden p-3">
          <div className={`h-full overflow-hidden rounded-xl bg-white shadow-sm ring-1 ring-ink-200 transition-all ${device === "mobile" ? "w-[390px]" : "w-full"}`}>
            {src ? <iframe ref={frame} src={src} title="Preview of your store" className="h-full w-full" />
              : <Center><Spinner className="h-6 w-6" /></Center>}
          </div>
        </main>

        {/* ---------- settings ---------- */}
        <aside className="w-80 shrink-0 overflow-y-auto border-l border-ink-200 bg-white" aria-label="Section settings">
          {!current ? (
            <div className="p-5 text-sm text-ink-500">
              <p className="font-semibold text-ink-900">Nothing selected</p>
              <p className="mt-1">Pick a section on the left or click one on the page to see its settings.</p>
              <p className="mt-4 rounded-xl bg-ink-50 p-3 text-xs leading-relaxed">Changes save as a draft by themselves. Customers only see them after you press <b>Publish</b>.</p>
            </div>
          ) : (
            <>
              {canEdit && current.s.type !== "main" && (() => {
                const list = pages[current.kind].draft.sections;
                const i = list.findIndex((x) => x.id === current.s.id);
                const btn = "rounded-lg px-2 py-1.5 text-xs font-semibold text-ink-600 hover:bg-ink-100 hover:text-ink-900 disabled:opacity-35 disabled:hover:bg-transparent";
                return (
                  <div className="flex flex-wrap items-center gap-1 border-b border-ink-100 px-3 py-2">
                    <button className={btn} disabled={i <= 0} onClick={() => move(current.kind, i, i - 1)} aria-label="Move up">↑ Up</button>
                    <button className={btn} disabled={i >= list.length - 1} onClick={() => move(current.kind, i, i + 1)} aria-label="Move down">↓ Down</button>
                    <button className={btn} disabled={!canDuplicate(current.kind, current.s, pages[current.kind].draft)} onClick={() => duplicate(current.kind, current.s.id)}>Duplicate</button>
                    <button className={`${btn} ml-auto !text-magenta-600 hover:!bg-magenta-600/10`} disabled={!canRemove(current.kind, current.s)} onClick={() => remove(current.kind, current.s.id)}>Remove</button>
                  </div>
                );
              })()}
              <Inspector key={current.s.id} s={current.s} store={store} design={design} storeId={id} disabled={!canEdit}
                onChange={(change) => update(current.kind, current.s.id, change)} />
            </>
          )}
        </aside>
      </div>
    </div>
  );
}

function Center({ children }: { children: React.ReactNode }) {
  return <div className="flex h-full min-h-[50vh] flex-col items-center justify-center p-6 text-center">{children}</div>;
}

/* ---------------- settings panel ---------------- */
function Inspector({ s, store, design, storeId, disabled, onChange }: {
  s: Section; store: MyStore; design: Design; storeId: string; disabled: boolean; onChange: (c: (s: Section) => Section) => void;
}) {
  const def = SECTIONS[s.type];
  const settings = (s.settings ?? {}) as Record<string, string | null | undefined>;
  const setField = (key: string, v: string | null) => onChange((cur) => ({ ...cur, settings: { ...(cur.settings ?? {}), [key]: v === "" ? null : v } }) as Section);
  const custom = Object.values(settings).some((v) => v !== null && v !== undefined && v !== "");

  if (!def) return <p className="p-5 text-sm text-ink-500">This section type isn&apos;t supported by this version of the editor.</p>;
  return (
    <div>
      <div className="border-b border-ink-100 p-5">
        <p className="flex items-center gap-2 text-base font-bold"><span aria-hidden>{def.icon}</span>{def.label}</p>
        <p className="mt-1 text-xs leading-relaxed text-ink-500">{def.about}</p>
        {def.canHide && (
          <label className="mt-4 flex items-center justify-between gap-3 text-sm font-medium">
            Show this section
            <input type="checkbox" className="h-4 w-4 accent-ink-900" checked={!s.hidden} disabled={disabled}
              onChange={(e) => onChange((cur) => ({ ...cur, hidden: !e.target.checked }))} />
          </label>
        )}
      </div>
      {def.fields.length > 0 && (
        <fieldset disabled={disabled} className="space-y-5 p-5 disabled:opacity-60">
          {def.fields.map((f) => <FieldInput key={f.key} f={f} value={settings[f.key] ?? null} store={store} design={design} storeId={storeId} onChange={(v) => setField(f.key, v)} />)}
          {custom && (
            <button type="button" onClick={() => onChange((cur) => ({ ...cur, settings: {} }) as Section)} className="text-xs font-semibold text-ink-500 underline-offset-4 hover:text-ink-900 hover:underline">
              {def.fields.some((f) => "inherit" in f && f.inherit) ? "Reset this section to the theme" : "Clear all settings"}
            </button>
          )}
        </fieldset>
      )}
      <BlocksEditor s={s} store={store} design={design} storeId={storeId} disabled={disabled} onChange={onChange} />
      {def.fields.some((f) => "inherit" in f && f.inherit) && <p className="border-t border-ink-100 p-5 text-xs leading-relaxed text-ink-400">Empty settings follow Brand and theme, so changing your theme there still updates this section.</p>}
    </div>
  );
}

function FieldInput({ f, value, store, design, storeId, onChange }: {
  f: Field; value: string | null; store: MyStore; design: Design; storeId: string; onChange: (v: string | null) => void;
}) {
  const [uploading, setUploading] = useState(false);
  const [err, setErr] = useState("");
  const label = <span className="mb-1.5 block text-sm font-semibold text-ink-800">{f.label}</span>;

  if (f.kind === "choice") return (
    <label className="block">
      {label}
      <select value={value ?? ""} onChange={(e) => onChange(e.target.value || null)} className="h-10 w-full rounded-xl border border-ink-200 bg-white px-3 text-sm focus:border-ink-900 focus:outline-none">
        <option value="">{inheritLabel(f, store, design)}</option>
        {f.options.map(([k, t]) => <option key={k} value={k}>{t}</option>)}
      </select>
      {f.hint && <span className="mt-1 block text-xs text-ink-500">{f.hint}</span>}
    </label>
  );

  if (f.kind === "text") {
    const inherited = f.inherit?.(store);
    const props = {
      value: value ?? "", maxLength: f.max, onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => onChange(e.target.value),
      placeholder: inherited ? `Theme: ${inherited}` : f.placeholder ?? "Empty",
      className: "w-full rounded-xl border border-ink-200 bg-white px-3 py-2.5 text-sm placeholder:text-ink-400 focus:border-ink-900 focus:outline-none",
    };
    return (
      <label className="block">
        <span className="mb-1.5 flex items-baseline justify-between text-sm font-semibold text-ink-800">{f.label}<span className="text-xs font-normal text-ink-400">{(value ?? "").length}/{f.max}</span></span>
        {f.multiline ? <textarea rows={f.max > 600 ? 6 : 3} {...props} /> : <input {...props} />}
        {f.hint && <span className="mt-1 block text-xs text-ink-500">{f.hint}</span>}
      </label>
    );
  }

  if (f.kind === "link" || f.kind === "video") return <CheckedInput f={f} value={value} onChange={onChange} />;

  const inherited = f.inherit?.(store);
  const shown = value || inherited;
  const upload = async (file?: File) => {
    if (!file) return;
    setUploading(true); setErr("");
    try { onChange(await uploadImage(file, storeId)); } catch (e) { setErr((e as Error).message); } finally { setUploading(false); }
  };
  return (
    <div>
      {label}
      <div className="overflow-hidden rounded-xl border border-ink-200 bg-ink-50">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {shown ? <img src={mediaUrl(shown)} alt="" className="aspect-[3/1] w-full object-cover" /> : <p className="grid aspect-[3/1] place-items-center text-xs text-ink-400">No image yet</p>}
      </div>
      {f.inherit && <p className="mt-1.5 text-xs text-ink-500">{value ? "Own image for this section." : inherited ? "Using the banner from Brand and theme." : "Add an image to show the banner."}</p>}
      <div className="mt-2 flex flex-wrap gap-2">
        <label className="cursor-pointer rounded-lg border border-ink-200 px-3 py-1.5 text-xs font-semibold hover:bg-ink-50">
          {uploading ? "Uploading…" : value ? "Replace" : "Upload image"}
          <input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={(e) => upload(e.target.files?.[0])} />
        </label>
        {value && <button type="button" onClick={() => onChange(null)} className="rounded-lg px-3 py-1.5 text-xs font-semibold text-ink-600 hover:bg-ink-100">{f.inherit ? "Use theme banner" : "Remove image"}</button>}
      </div>
      {err && <p className="mt-1 text-xs text-magenta-600">{err}</p>}
    </div>
  );
}

/* Same rules as the server (app/schemas/pages.py): checked while typing, so a half-typed link is never saved. */
const LINK_OK = /^(\/(?!\/)[\w\-./?=&%#~+]*|https:\/\/[^\s<>"']+|mailto:[^\s<>"']+|tel:\+?[0-9 ()-]{3,20})$/;

function CheckedInput({ f, value, onChange }: { f: Extract<Field, { kind: "link" | "video" }>; value: string | null; onChange: (v: string | null) => void }) {
  const [text, setText] = useState(value ?? "");
  const ok = (v: string) => !v || (f.kind === "video" ? !!videoEmbed(v) : LINK_OK.test(v));
  const bad = !ok(text.trim());
  return (
    <label className="block">
      <span className="mb-1.5 block text-sm font-semibold text-ink-800">{f.label}</span>
      <input value={text} maxLength={f.kind === "video" ? 300 : 500} aria-invalid={bad || undefined}
        placeholder={f.kind === "video" ? "https://www.youtube.com/watch?v=…" : "/products/… or https://…"}
        onChange={(e) => { const v = e.target.value; setText(v); if (ok(v.trim())) onChange(v.trim() || null); }}
        className={`w-full rounded-xl border bg-white px-3 py-2.5 text-sm placeholder:text-ink-400 focus:outline-none ${bad ? "border-magenta-600" : "border-ink-200 focus:border-ink-900"}`} />
      <span className={`mt-1 block text-xs ${bad ? "text-magenta-600" : "text-ink-500"}`}>
        {bad ? (f.kind === "video" ? "That isn't a YouTube or Vimeo link. It won't be saved until it is." : "Use a page in your store (starting with /), https://, mailto: or tel:. It won't be saved until it's valid.")
          : f.hint ?? (f.kind === "link" ? "A page in your store like /products/wool-hat, or an https:// address." : "")}
      </span>
    </label>
  );
}

/* ---------------- repeatable items (gallery photos, testimonials, questions) ---------------- */
function BlocksEditor({ s, store, design, storeId, disabled, onChange }: {
  s: Section; store: MyStore; design: Design; storeId: string; disabled: boolean; onChange: (c: (s: Section) => Section) => void;
}) {
  const spec = BLOCKS[s.type];
  const [open, setOpen] = useState<string | null>(null);
  if (!spec) return null;
  const def = BLOCK_DEFS[spec.type];
  const blocks = s.blocks ?? [];
  const setBlocks = (change: (b: Block[]) => Block[]) => onChange((cur) => ({ ...cur, blocks: change(cur.blocks ?? []) }) as Section);
  const add = () => {
    const used = new Set(blocks.map((b) => b.id));
    let bid = ""; do bid = `${spec.type}-${Math.random().toString(36).slice(2, 7)}`; while (used.has(bid));
    setBlocks((b) => [...b, { id: bid, type: spec.type, settings: {} } as Block]);
    setOpen(bid);
  };
  const move = (i: number, d: number) => setBlocks((b) => { const n = [...b]; const [x] = n.splice(i, 1); n.splice(i + d, 0, x); return n; });
  return (
    <fieldset disabled={disabled} className="border-t border-ink-100 p-5 disabled:opacity-60">
      <p className="mb-2 flex items-baseline justify-between text-sm font-bold">{def.label}s<span className="text-xs font-normal text-ink-400">{blocks.length}/{spec.max}</span></p>
      <ul className="space-y-1.5">
        {blocks.map((b, i) => {
          const st = (b.settings ?? {}) as Record<string, string | null | undefined>;
          const isOpen = open === b.id;
          return (
            <li key={b.id} className="rounded-xl border border-ink-200">
              <div className="flex items-center gap-1 px-2 py-1.5">
                <button type="button" onClick={() => setOpen(isOpen ? null : b.id)} aria-expanded={isOpen} className="flex min-w-0 flex-1 items-center gap-2 text-left text-sm">
                  {spec.type === "image" && st.image_url
                    // eslint-disable-next-line @next/next/no-img-element
                    ? <img src={mediaUrl(st.image_url)} alt="" className="h-7 w-7 shrink-0 rounded object-cover" />
                    : <span className="w-4 text-center text-xs text-ink-400" aria-hidden>{isOpen ? "▾" : "▸"}</span>}
                  <span className="truncate font-medium">{def.title(st)}</span>
                </button>
                <button type="button" disabled={i === 0} onClick={() => move(i, -1)} aria-label="Move up" className="rounded px-1.5 text-xs text-ink-500 hover:bg-ink-100 disabled:opacity-30">↑</button>
                <button type="button" disabled={i === blocks.length - 1} onClick={() => move(i, 1)} aria-label="Move down" className="rounded px-1.5 text-xs text-ink-500 hover:bg-ink-100 disabled:opacity-30">↓</button>
                <button type="button" onClick={() => setBlocks((x) => x.filter((y) => y.id !== b.id))} aria-label={`Remove ${def.label.toLowerCase()}`} className="rounded px-1.5 text-xs text-magenta-600 hover:bg-magenta-600/10">✕</button>
              </div>
              {isOpen && (
                <div className="space-y-4 border-t border-ink-100 p-3">
                  {def.fields.map((f) => (
                    <FieldInput key={f.key} f={f} value={st[f.key] ?? null} store={store} design={design} storeId={storeId}
                      onChange={(v) => setBlocks((x) => x.map((y) => (y.id === b.id ? { ...y, settings: { ...(y.settings ?? {}), [f.key]: v === "" ? null : v } } as Block : y)))} />
                  ))}
                </div>
              )}
            </li>
          );
        })}
      </ul>
      {blocks.length === 0 && <p className="rounded-xl border border-dashed border-ink-200 p-3 text-center text-xs text-ink-400">No {def.label.toLowerCase()}s yet. The section isn&apos;t shown until it has one.</p>}
      <button type="button" disabled={blocks.length >= spec.max} onClick={add}
        className="mt-2 w-full rounded-xl border border-ink-200 py-2 text-sm font-semibold hover:bg-ink-50 disabled:opacity-40">＋ Add {def.label.toLowerCase()}</button>
    </fieldset>
  );
}
