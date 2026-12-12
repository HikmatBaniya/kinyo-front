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
import { Design, FONT_LABEL, OPTIONS, Tokens, resolveDesign } from "@/lib/design";
import { BLOCKS, Block, PageDoc, PageKind, PageStyles, Section, SectionType, videoEmbed } from "@/lib/pages";
import { dash, storefrontUrl } from "@/lib/routes";

type PageState = { kind: PageKind; draft: PageDoc; published: PageDoc; version: number; published_at: string | null; customized: boolean; can_edit: boolean };
type Status = "idle" | "pending" | "saving" | "error" | "conflict";
const KINDS: PageKind[] = ["layout", "home"];
const SAVE_DELAY = 700;
const MERGE_MS = 1500; // edits to one section this close together undo as one step
const MAX_UNDO = 100;
// An empty value (null) means the same as no value: "follow the theme".
const same = (a: unknown, b: unknown) => JSON.stringify(a, dropNull) === JSON.stringify(b, dropNull);
function dropNull(_k: string, v: unknown) { return v === null ? undefined : v; }
/** Selection id for the site styles panel (never a real section id: those can't start with "_"). */
const STYLES = "__styles";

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
  const [showHistory, setShowHistory] = useState(false);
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
      if (e.data.type === "key" && (e.data.action === "undo" || e.data.action === "redo")) keys.current[e.data.action as "undo" | "redo"]();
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

  // ---------- undo and redo ----------
  // Snapshots of both drafts. Quick edits to the same thing (typing in one section) count as one step.
  type Snap = Record<PageKind, PageDoc>;
  const past = useRef<Snap[]>([]);
  const future = useRef<Snap[]>([]);
  const lastEdit = useRef<{ key: string; at: number } | null>(null);
  const [, setHistTick] = useState(0);
  const snap = (): Snap | null => { const c = pagesRef.current; return c && { layout: c.layout.draft, home: c.home.draft }; };
  const record = (key?: string) => {
    const now = Date.now();
    if (key && lastEdit.current?.key === key && now - lastEdit.current.at < MERGE_MS) { lastEdit.current.at = now; return; }
    lastEdit.current = key ? { key, at: now } : null;
    const s = snap(); if (!s) return;
    past.current.push(s); if (past.current.length > MAX_UNDO) past.current.shift();
    future.current = [];
    setHistTick((t) => t + 1);
  };
  /** Put both drafts back to a snapshot and save the pages that changed. */
  const applySnap = (to: Snap) => {
    const cur = pagesRef.current; if (!cur) return;
    setPages((p) => p && { layout: { ...p.layout, draft: to.layout }, home: { ...p.home, draft: to.home } });
    for (const k of KINDS) if (!same(cur[k].draft, to[k])) schedule(k);
    setNotice(""); setError("");
  };
  const step = (from: React.MutableRefObject<Snap[]>, to: React.MutableRefObject<Snap[]>) => {
    const target = from.current.pop(); const now = snap();
    if (!target || !now) return;
    to.current.push(now); lastEdit.current = null;
    applySnap(target);
    setHistTick((t) => t + 1);
  };
  const undo = () => step(past, future);
  const redo = () => step(future, past);

  /** Change one page's section list; every edit goes through here and is autosaved. */
  const mutate = (kind: PageKind, change: (list: Section[]) => Section[], key?: string) => {
    record(key);
    setPages((cur) => cur && { ...cur, [kind]: { ...cur[kind], draft: { ...cur[kind].draft, sections: change(cur[kind].draft.sections) } } });
    setNotice(""); setError("");
    schedule(kind);
  };
  /** Change the whole site's look (stored on the layout page). Empty everywhere → no styles at all. */
  const setStyles = (change: (st: PageStyles) => PageStyles) => {
    record("styles");
    setPages((cur) => {
      if (!cur) return cur;
      const next = change(cur.layout.draft.styles ?? {});
      const tokens = Object.fromEntries(Object.entries(next.tokens ?? {}).filter(([, v]) => v !== null && v !== undefined));
      const styles = next.primary || Object.keys(tokens).length ? { primary: next.primary ?? null, tokens } : null;
      return { ...cur, layout: { ...cur.layout, draft: { ...cur.layout.draft, styles } } };
    });
    setNotice(""); setError("");
    schedule("layout");
  };
  const update = (kind: PageKind, sid: string, change: (s: Section) => Section) =>
    mutate(kind, (l) => l.map((s) => (s.id === sid ? change(s) : s)), `${kind}:${sid}`);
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
    if (!s) return;
    mutate(kind, (l) => l.filter((x) => x.id !== sid));
    setSelected(null);
    setNotice(`Removed the ${SECTIONS[s.type]?.label ?? ""} section. Press Undo (Ctrl+Z) to bring it back.`);
  };

  // Ctrl+Z / Ctrl+Shift+Z / Ctrl+Y (Cmd on Mac). Inside a text box the browser's own text undo wins.
  const keys = useRef({ undo, redo });
  keys.current = { undo, redo };
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey) || e.altKey) return;
      const t = e.target as HTMLElement | null;
      if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) return;
      const k = e.key.toLowerCase();
      if (k === "z" && !e.shiftKey) { e.preventDefault(); keys.current.undo(); }
      else if ((k === "z" && e.shiftKey) || k === "y") { e.preventDefault(); keys.current.redo(); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  /** Throw away unpublished changes: both drafts go back to what customers see. Undo brings them back. */
  const discard = () => {
    const cur = pagesRef.current; if (!cur) return;
    if (!window.confirm("Discard all changes since your last publish? You can still undo this.")) return;
    record();
    applySnap({ layout: cur.layout.published, home: cur.home.published });
    setNotice("Changes discarded. Your draft matches the live store again.");
  };

  /** Load an earlier published version into the draft. Nothing goes live until Publish. */
  const restore = async (revisionId: string, when: string) => {
    setError(""); setNotice("");
    try {
      const point = await call<Snap>(`/store/pages/history/${revisionId}`, { storeId: id });
      record();
      applySnap(point);
      setSelected(null); setShowHistory(false);
      setNotice(`Loaded the version from ${when} into your draft. Press Publish to make it live, or Undo to go back.`);
    } catch (e) { setError((e as Error).message); }
  };

  /** After a conflict: take the newest version number and save this draft over the other person's. */
  const keepMine = async () => {
    setError("");
    try {
      for (const k of KINDS) {
        if (status[k] !== "conflict") continue;
        const r = await call<PageState>(`/store/pages/${k}`, { storeId: id });
        setPages((p) => p && { ...p, [k]: { ...r, draft: p[k].draft } });
        pagesRef.current = pagesRef.current && { ...pagesRef.current, [k]: { ...r, draft: pagesRef.current[k].draft } };
        setStatus((st) => ({ ...st, [k]: "idle" }));
        await save(k);
      }
    } catch (e) { setError((e as Error).message); }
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
        <div className="ml-auto flex items-center gap-0.5 md:ml-0">
          <button onClick={undo} disabled={!canEdit || !past.current.length} title="Undo (Ctrl+Z)" aria-label="Undo"
            className="rounded-lg px-2.5 py-2 text-base text-ink-600 hover:bg-ink-100 disabled:opacity-30 disabled:hover:bg-transparent">↶</button>
          <button onClick={redo} disabled={!canEdit || !future.current.length} title="Redo (Ctrl+Shift+Z)" aria-label="Redo"
            className="rounded-lg px-2.5 py-2 text-base text-ink-600 hover:bg-ink-100 disabled:opacity-30 disabled:hover:bg-transparent">↷</button>
          <button onClick={() => setShowHistory((v) => !v)} aria-pressed={showHistory}
            className={`rounded-lg px-3 py-2 text-sm font-semibold ${showHistory ? "bg-ink-900 text-white" : "text-ink-600 hover:bg-ink-100"}`}>History</button>
          {canEdit && unpublished && <button onClick={discard} className="hidden rounded-lg px-3 py-2 text-sm font-semibold text-ink-600 hover:bg-ink-100 xl:block">Discard changes</button>}
        </div>
        <a href={storefrontUrl(store.slug)} target="_blank" rel="noreferrer" className="hidden rounded-lg px-3 py-2 text-sm font-semibold text-ink-600 hover:bg-ink-100 sm:block">View live ↗</a>
        <button onClick={publish} disabled={!canEdit || publishing || !unpublished}
          className="inline-flex items-center gap-2 rounded-xl bg-ink-900 px-4 py-2 text-sm font-bold text-white hover:bg-ink-700 disabled:opacity-40">
          {publishing && <Spinner />}{publishing ? "Publishing…" : "Publish"}
        </button>
      </header>
      {(error || notice || !canEdit) && (
        <div className={`px-4 py-2 text-sm ${error ? "bg-magenta-600/10 text-magenta-600" : !canEdit ? "bg-marigold-100 text-ink-900" : "bg-leaf-100 text-leaf-600"}`} role={error ? "alert" : "status"}>
          {error ? <>{error}{KINDS.some((k) => status[k] === "conflict") && <>
            <button onClick={() => window.location.reload()} className="ml-2 font-semibold underline">Load their changes</button>
            <button onClick={keepMine} className="ml-3 font-semibold underline">Keep mine</button>
          </>}</>
            : !canEdit ? <>You can look around, but changing your site needs the <b>Site editor</b> feature<PremiumTag />, and the owner or manager role. <a className="font-semibold underline" href={dash(`/store/${id}/billing`)}>See plans</a></>
            : notice}
        </div>
      )}

      <div className="flex min-h-0 flex-1">
        {/* ---------- sections ---------- */}
        <nav className="w-64 shrink-0 overflow-y-auto border-r border-ink-200 bg-white p-3" aria-label="Sections">
          <button type="button" onClick={() => setSelected(STYLES)} aria-pressed={selected === STYLES}
            className={`mb-3 flex w-full items-center gap-2 rounded-xl border px-3 py-2.5 text-left text-sm font-semibold ${selected === STYLES ? "border-blue-600 bg-blue-50 text-blue-900" : "border-ink-200 hover:bg-ink-50"}`}>
            <span aria-hidden>🎨</span><span className="flex-1">Site styles</span>
            {pages.layout.draft.styles && <span className="rounded-full bg-ink-100 px-2 py-0.5 text-[10px] font-bold uppercase text-ink-600">Custom</span>}
          </button>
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
          {showHistory ? (
            <HistoryPanel storeId={id} canEdit={canEdit} onRestore={restore} onClose={() => setShowHistory(false)} onDiscard={canEdit && unpublished ? discard : undefined} />
          ) : selected === STYLES ? (
            <StylesPanel styles={pages.layout.draft.styles ?? {}} store={store} design={design} disabled={!canEdit} onChange={setStyles} />
          ) : !current ? (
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
              <Inspector key={current.s.id} s={current.s} store={store} design={design} storeId={id} disabled={!canEdit} device={device}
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
function Inspector({ s, store, design, storeId, disabled, device, onChange }: {
  s: Section; store: MyStore; design: Design; storeId: string; disabled: boolean; device: "desktop" | "mobile"; onChange: (c: (s: Section) => Section) => void;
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
        {def.canHide && !s.hidden && (
          <div className="mt-3">
            <span className="mb-1.5 block text-xs font-semibold text-ink-600">Show on</span>
            <div role="radiogroup" aria-label="Show on" className="grid grid-cols-3 gap-1 rounded-xl bg-ink-100 p-1">
              {([[null, "All screens"], ["desktop", "Computers"], ["mobile", "Phones"]] as const).map(([v, t]) => (
                <button key={t} type="button" role="radio" aria-checked={(s.show_on ?? null) === v} disabled={disabled}
                  onClick={() => onChange((cur) => ({ ...cur, show_on: v }) as Section)}
                  className={`rounded-lg px-2 py-1.5 text-xs font-semibold ${(s.show_on ?? null) === v ? "bg-white shadow-sm" : "text-ink-500 hover:text-ink-900"}`}>{t}</button>
              ))}
            </div>
            {s.show_on && <span className="mt-1.5 block text-xs text-ink-500">{s.show_on === "desktop" ? "Hidden on phones (screens under 768px wide)." : "Only on phones (screens under 768px wide)."}</span>}
            {s.show_on && s.show_on !== device && (
              <span className="mt-1.5 block rounded-lg bg-marigold-100 px-2 py-1.5 text-xs text-ink-800">Not visible in the {device === "mobile" ? "phone" : "desktop"} preview. Switch to {s.show_on === "mobile" ? "Phone" : "Desktop"} at the top to see it.</span>
            )}
          </div>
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

/* ---------------- site styles ---------------- */
type TokenKey = keyof Tokens;
const CHOICES: { key: TokenKey; label: string; hint?: string; names: Record<string, string> }[] = [
  { key: "button", label: "Buttons", names: { rounded: "Rounded", pill: "Pill", square: "Square" } },
  { key: "frame", label: "Large blocks", hint: "Banner, images and tinted sections.", names: { soft: "Soft corners", sharp: "Sharp", outlined: "Outlined" } },
  { key: "controls", label: "Small controls", hint: "Filter chips and tags.", names: { pill: "Pill", boxed: "Boxed" } },
  { key: "image", label: "Product photos", names: { portrait: "Portrait", tall: "Tall", square: "Square", landscape: "Landscape" } },
  { key: "announce", label: "Announcement bar", names: { brand: "Brand colour", dark: "Dark" } },
];

function StylesPanel({ styles, store, design, disabled, onChange }: {
  styles: PageStyles; store: MyStore; design: Design; disabled: boolean; onChange: (c: (st: PageStyles) => PageStyles) => void;
}) {
  const tokens = styles.tokens ?? {};
  const theme = design.tokens;
  const setToken = (key: TokenKey, v: string | number | null) => onChange((st) => ({ ...st, tokens: { ...(st.tokens ?? {}), [key]: v } }));
  const fontOptions = OPTIONS.font.map((f) => [f, FONT_LABEL[f]] as const);
  const sel = "h-10 w-full rounded-xl border border-ink-200 bg-white px-3 text-sm focus:border-ink-900 focus:outline-none";
  const head = "mb-3 text-xs font-bold uppercase tracking-wider text-ink-500";
  const radius = (tokens.radius as number | null | undefined) ?? null;
  const any = !!(styles.primary || Object.values(tokens).some((v) => v !== null && v !== undefined));
  return (
    <fieldset disabled={disabled} className="disabled:opacity-60">
      <div className="border-b border-ink-100 p-5">
        <p className="flex items-center gap-2 font-semibold text-ink-900"><span aria-hidden>🎨</span>Site styles</p>
        <p className="mt-1 text-xs leading-relaxed text-ink-500">The look of every page in your store. Anything left on the theme default follows Brand and theme.</p>
      </div>

      <div className="space-y-4 border-b border-ink-100 p-5">
        <p className={head}>Colours</p>
        <ColourInput label="Brand colour" hint="Buttons, links and highlights." value={styles.primary ?? null} theme={store.theme.primary ?? "#14183a"}
          onChange={(v) => onChange((st) => ({ ...st, primary: v }))} />
        <ColourInput label="Page background" value={(tokens.page as string) ?? null} theme={theme.page} onChange={(v) => setToken("page", v)} />
        <ColourInput label="Accent" hint="Sale tags, badges and the cart count." value={(tokens.accent as string) ?? null} theme={theme.accent} onChange={(v) => setToken("accent", v)} />
        <label className="block">
          <span className="mb-1.5 block text-sm font-semibold text-ink-800">Light or dark</span>
          <select className={sel} value={(tokens.scheme as string) ?? ""} onChange={(e) => setToken("scheme", e.target.value || null)}>
            <option value="">Theme default ({theme.scheme === "dark" ? "Dark" : "Light"})</option>
            <option value="light">Light: dark text on a light page</option>
            <option value="dark">Dark: light text on a dark page</option>
          </select>
          {(tokens.scheme ?? theme.scheme) === "dark" && !tokens.page && theme.scheme !== "dark" && (
            <span className="mt-1 block text-xs text-marigold-600">Pick a dark page background too, or text will be hard to read.</span>
          )}
        </label>
      </div>

      <div className="space-y-4 border-b border-ink-100 p-5">
        <p className={head}>Fonts</p>
        {(["headingFont", "bodyFont"] as const).map((k) => (
          <label key={k} className="block">
            <span className="mb-1.5 block text-sm font-semibold text-ink-800">{k === "headingFont" ? "Headings" : "Body text"}</span>
            <select className={sel} value={(tokens[k] as string) ?? ""} onChange={(e) => setToken(k, e.target.value || null)}>
              <option value="">Theme default ({FONT_LABEL[theme[k]]})</option>
              {fontOptions.map(([f, n]) => <option key={f} value={f}>{n}</option>)}
            </select>
          </label>
        ))}
      </div>

      <div className="space-y-4 border-b border-ink-100 p-5">
        <p className={head}>Shapes</p>
        <div>
          <span className="mb-1.5 flex items-baseline justify-between text-sm font-semibold text-ink-800">
            Corner roundness
            <span className="text-xs font-normal text-ink-500">{radius === null ? `Theme default (${theme.radius}px)` : `${radius}px`}</span>
          </span>
          <input type="range" min={0} max={32} step={1} value={radius ?? theme.radius} onChange={(e) => setToken("radius", Number(e.target.value))}
            aria-label="Corner roundness in pixels" className="w-full accent-ink-900" />
          {radius !== null && <button type="button" onClick={() => setToken("radius", null)} className="mt-1 text-xs font-semibold text-ink-600 underline">Use theme default</button>}
        </div>
        {CHOICES.map((c) => (
          <label key={c.key} className="block">
            <span className="mb-1.5 block text-sm font-semibold text-ink-800">{c.label}</span>
            <select className={sel} value={(tokens[c.key] as string) ?? ""} onChange={(e) => setToken(c.key, e.target.value || null)}>
              <option value="">Theme default ({c.names[String(theme[c.key])]})</option>
              {Object.entries(c.names).map(([k, n]) => <option key={k} value={k}>{n}</option>)}
            </select>
            {c.hint && <span className="mt-1 block text-xs text-ink-500">{c.hint}</span>}
          </label>
        ))}
      </div>

      <div className="p-5">
        <button type="button" disabled={!any} onClick={() => onChange(() => ({ primary: null, tokens: {} }))}
          className="text-xs font-semibold text-ink-600 underline disabled:no-underline disabled:opacity-40">Reset all to Brand and theme</button>
        <p className="mt-3 text-xs leading-relaxed text-ink-400">These styles are saved with your draft and go live when you press Publish, on every page of your store.</p>
      </div>
    </fieldset>
  );
}

const HEX = /^#[0-9a-fA-F]{6}$/;

function ColourInput({ label, hint, value, theme, onChange }: { label: string; hint?: string; value: string | null; theme: string; onChange: (v: string | null) => void }) {
  const [text, setText] = useState(value ?? "");
  useEffect(() => { setText(value ?? ""); }, [value]);
  const bad = !!text && !HEX.test(text);
  return (
    <div>
      <span className="mb-1.5 flex items-baseline justify-between text-sm font-semibold text-ink-800">
        {label}
        {value && <button type="button" onClick={() => onChange(null)} className="text-xs font-semibold text-ink-500 underline">Use theme</button>}
      </span>
      <div className="flex items-center gap-2">
        <input type="color" value={value ?? theme} onChange={(e) => onChange(e.target.value)} aria-label={`${label} picker`}
          className="h-10 w-12 shrink-0 cursor-pointer rounded-lg border border-ink-200 bg-white p-1" />
        <input value={text} maxLength={7} placeholder={`Theme: ${theme}`} aria-invalid={bad || undefined} aria-label={label}
          onChange={(e) => { const v = e.target.value.trim(); setText(v); if (!v) onChange(null); else if (HEX.test(v)) onChange(v.toLowerCase()); }}
          className={`h-10 w-full rounded-xl border bg-white px-3 font-mono text-sm placeholder:font-sans placeholder:text-ink-400 focus:outline-none ${bad ? "border-magenta-600" : "border-ink-200 focus:border-ink-900"}`} />
      </div>
      <span className={`mt-1 block text-xs ${bad ? "text-magenta-600" : "text-ink-500"}`}>{bad ? "Use a colour code like #1f7a5c." : hint}</span>
    </div>
  );
}

/* ---------------- version history ---------------- */
type Revision = { id: string; at: string; kind: PageKind; by: string | null };
const PUBLISH_WINDOW_MS = 5000; // the two page requests of one publish (same as the server)
const when = (iso: string) => new Date(iso).toLocaleString(undefined, { day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit" });

function HistoryPanel({ storeId, canEdit, onRestore, onClose, onDiscard }: {
  storeId: string; canEdit: boolean; onRestore: (id: string, when: string) => void; onClose: () => void; onDiscard?: () => void;
}) {
  const [list, setList] = useState<Revision[] | null>(null);
  const [err, setErr] = useState("");
  useEffect(() => { call<Revision[]>("/store/pages/history", { storeId }).then(setList).catch((e) => setErr((e as Error).message)); }, [storeId]);
  // One publish can save both pages a moment apart: show it as one version.
  const groups: Revision[][] = [];
  for (const r of list ?? []) {
    const g = groups[groups.length - 1];
    if (g && Math.abs(new Date(g[0].at).getTime() - new Date(r.at).getTime()) <= PUBLISH_WINDOW_MS && !g.some((x) => x.kind === r.kind)) g.push(r);
    else groups.push([r]);
  }
  return (
    <div>
      <div className="flex items-start justify-between gap-3 border-b border-ink-100 p-5">
        <div>
          <p className="font-semibold text-ink-900">Version history</p>
          <p className="mt-1 text-xs leading-relaxed text-ink-500">Every time you publish, a copy is kept. Restoring loads it into your draft: customers see it only after you publish.</p>
        </div>
        <button onClick={onClose} aria-label="Close history" className="rounded-lg px-2 py-1 text-ink-500 hover:bg-ink-100">✕</button>
      </div>
      {onDiscard && (
        <div className="border-b border-ink-100 p-4">
          <p className="text-sm font-semibold text-ink-900">Unpublished changes</p>
          <p className="mt-0.5 text-xs text-ink-500">Your draft has changes customers don&apos;t see yet.</p>
          <button onClick={onDiscard} className="mt-2 rounded-lg border border-ink-200 px-3 py-1.5 text-xs font-semibold hover:bg-ink-50">Discard changes</button>
        </div>
      )}
      {err && <p className="p-5 text-sm text-magenta-600">{err}</p>}
      {!list && !err && <div className="flex justify-center p-8"><Spinner className="h-5 w-5" /></div>}
      {list && groups.length === 0 && <p className="p-5 text-sm text-ink-500">Nothing published from the site editor yet. Your first Publish will appear here.</p>}
      <ol className="divide-y divide-ink-100">
        {groups.map((g, i) => {
          const at = when(g[0].at);
          const kinds = g.map((r) => (r.kind === "home" ? "home page" : "header and footer"));
          return (
            <li key={g[0].id} className="p-4">
              <p className="flex items-center gap-2 text-sm font-semibold text-ink-900">
                {at}{i === 0 && <span className="rounded-full bg-leaf-100 px-2 py-0.5 text-[10px] font-bold uppercase text-leaf-600">Live now</span>}
              </p>
              <p className="mt-0.5 text-xs text-ink-500">{g[0].by ? `${g[0].by} · ` : ""}Changed the {kinds.join(" and ")}</p>
              {canEdit && (
                <button onClick={() => onRestore(g[0].id, at)} className="mt-2 rounded-lg border border-ink-200 px-3 py-1.5 text-xs font-semibold hover:bg-ink-50">
                  {i === 0 ? "Restore to draft" : "Restore this version"}
                </button>
              )}
            </li>
          );
        })}
      </ol>
      {list && list.length > 0 && <p className="p-5 text-xs text-ink-400">The 30 most recent versions of each page are kept.</p>}
    </div>
  );
}
