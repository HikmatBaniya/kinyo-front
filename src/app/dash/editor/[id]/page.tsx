"use client";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { useParams } from "next/navigation";
import Logo from "@/components/Logo";
import { Spinner } from "@/components/ui";
import { BLOCK_DEFS, Field, Group, SECTIONS, STARTER, bodyTypes, canDuplicate, canRemove, cannotAdd, inheritLabel, newId } from "@/components/editor/schema";
import SectionList from "@/components/editor/SectionList";
import PhotoGrid from "@/components/editor/PhotoGrid";
import { LibraryPanel, PresetsPanel, Saved, SharePanel } from "@/components/editor/Tools";
import { Preset, applyPreset } from "@/components/editor/presets";
import { EDITOR_NS } from "@/components/storefront/EditorBridge";
import { MyStore, mediaUrl } from "@/lib/api";
import { call, getToken, setNext, uploadImage, useLoad } from "@/lib/client";
import { Design, FONT_LABEL, OPTIONS, Tokens, resolveDesign } from "@/lib/design";
import { BLOCKS, Block, PageDoc, PageKind, PageStyles, Section, SectionType, isCustom, videoEmbed } from "@/lib/pages";
import { dash, storefrontUrl } from "@/lib/routes";
import { useConfirm } from "@/components/ConfirmDialog";
import { StorePlan } from "@/lib/plans";

type PageState = { kind: PageKind; draft: PageDoc; published: PageDoc; version: number; published_at: string | null; customized: boolean; can_edit: boolean };
type Status = "idle" | "pending" | "saving" | "error" | "conflict";
type Pages = Record<string, PageState> & { layout: PageState };
type AddedPage = { kind: PageKind; slug: string; title: string; published: boolean };
const FIXED_BODIES: [PageKind, string][] = [["home", "Home page"], ["product", "Product page"], ["collection", "Category page"]];
const SAVE_DELAY = 700;
const MERGE_MS = 1500; // edits to one section this close together undo as one step
const MAX_UNDO = 100;
// An empty value (null) means the same as no value: "follow the theme".
const same = (a: unknown, b: unknown) => JSON.stringify(a, dropNull) === JSON.stringify(b, dropNull);
function dropNull(_k: string, v: unknown) { return v === null ? undefined : v; }
/** Selection ids for the side panels (never real section ids: those can't start with "_"). */
const STYLES = "__styles";
const PAGE_SETTINGS = "__page";
const NEW_PAGE = "__new";
const PRESETS = "__presets";
const LIBRARY = "__library";
const SHARE = "__share";
/** Section types that can be kept in the library (same list as SAVEABLE_TYPES on the server). */
const SAVEABLE: SectionType[] = ["rich_text", "image_text", "gallery", "testimonials", "faq", "video", "contact", "banner", "announcement", "related", "collection_header"];
const MAX_PAGES = 20;
/** Store addresses offered when typing a link (menus, buttons). */
const LinkOptions = createContext<{ value: string; label: string }[]>([]);

/** The site editor is part of the Business plan: other plans get an upgrade screen and never load the editor. */
export default function SiteEditorGate() {
  const { id } = useParams<{ id: string }>();
  const signedIn = typeof window === "undefined" || !!getToken();
  useEffect(() => { if (!getToken()) { setNext(dash(`/editor/${id}`)); window.location.href = dash("/login"); } }, [id]);
  const plan = useLoad(() => (signedIn ? call<StorePlan>("/store/plan", { storeId: id }) : new Promise<StorePlan>(() => {})), [id]);

  if (plan.error) return <Center><p className="text-magenta-600">{plan.error}</p><a href={dash(`/store/${id}/brand`)} className="mt-3 font-semibold underline">Back to the dashboard</a></Center>;
  if (!plan.data) return <Center><Spinner className="h-6 w-6" /><p className="mt-3 text-sm text-ink-500">Opening the site editor…</p></Center>;
  if (!plan.data.features.site_editor) return <EditorLocked storeId={id} planName={plan.data.plan.name} />;
  return <SiteEditor />;
}

function EditorLocked({ storeId, planName }: { storeId: string; planName: string }) {
  return (
    <Center>
      <div className="max-w-md rounded-3xl border border-ink-200 bg-white p-8 text-center shadow-sm">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-marigold-100 text-2xl" aria-hidden>🔒</div>
        <h1 className="mt-4 text-xl font-bold text-ink-900">The site editor is only on the Business plan</h1>
        <p className="mt-2 text-sm text-ink-600">
          The <b>{planName}</b> plan does not include it. Upgrade to Business to rearrange, restyle and add sections and pages to your storefront.
        </p>
        <p className="mt-2 text-xs text-ink-500">Anything you built on Business before is kept and comes back when you upgrade.</p>
        <div className="mt-6 flex flex-col gap-2 sm:flex-row sm:justify-center">
          <a href={dash(`/store/${storeId}/billing`)} className="rounded-xl bg-ink-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-ink-800">See plans</a>
          <a href={dash(`/store/${storeId}/brand`)} className="rounded-xl border border-ink-200 px-4 py-2.5 text-sm font-semibold text-ink-900 hover:bg-ink-50">Back to the dashboard</a>
        </div>
      </div>
    </Center>
  );
}

function SiteEditor() {
  const { ask: askConfirm, dialog: confirmDialog } = useConfirm();
  const { id } = useParams<{ id: string }>();
  const stores = useLoad(() => call<MyStore[]>("/stores/mine"), []);
  const store = stores.data?.find((s) => s.id === id) ?? null;
  const design = useMemo(() => (store ? resolveDesign(store.theme) : null), [store]);

  const [pages, setPages] = useState<Pages | null>(null);
  const [body, setBody] = useState<PageKind>("home"); // the page being edited, between the layout's top and bottom
  const [added, setAdded] = useState<AddedPage[]>([]);
  const [samples, setSamples] = useState<{ product: string | null; collection: string | null; collections: { slug: string; title: string }[] }>({ product: null, collection: null, collections: [] });
  const [loadErr, setLoadErr] = useState("");
  const [selected, setSelected] = useState<string | null>(null);
  const [status, setStatus] = useState<Record<string, Status>>({});
  const [error, setError] = useState("");
  const [publishing, setPublishing] = useState(false);
  const [notice, setNotice] = useState("");
  const [device, setDevice] = useState<"desktop" | "mobile">("desktop");
  const [showHistory, setShowHistory] = useState(false);
  const [token, setTok] = useState<string | null>(null);
  const [onPage, setOnPage] = useState<Set<string>>(new Set());
  const [library, setLibrary] = useState<Saved[] | null>(null);
  const [libError, setLibError] = useState("");
  const [toSave, setToSave] = useState<{ name: string; type: SectionType; section: Section } | null>(null);
  const frame = useRef<HTMLIFrameElement>(null);
  const pagesRef = useRef(pages);
  pagesRef.current = pages;
  const timers = useRef<Record<string, number | undefined>>({});
  const inflight = useRef<Record<string, Promise<void> | undefined>>({});
  const kinds = () => Object.keys(pagesRef.current ?? {}) as PageKind[];

  useEffect(() => {
    Promise.all((["layout", "home"] as const).map((k) => call<PageState>(`/store/pages/${k}`, { storeId: id })))
      .then(([layout, home]) => setPages({ layout, home }))
      .catch((e) => setLoadErr((e as Error).message));
    call<AddedPage[]>("/store/pages", { storeId: id }).then(setAdded).catch(() => {});
    call<Saved[]>("/store/saved-sections", { storeId: id }).then(setLibrary).catch((e) => { setLibError((e as Error).message); setLibrary([]); });
    // A product and a category to show while editing those page layouts.
    Promise.all([
      call<{ items: { slug: string }[] }>("/store/products/page?status=published&limit=1", { storeId: id }).catch(() => null),
      call<{ slug: string; title: string; published: number }[]>("/store/collections", { storeId: id }).catch(() => null),
    ]).then(([prods, cols]) => setSamples({
      product: prods?.items?.[0]?.slug ?? null,
      collection: cols?.find((c) => c.published > 0)?.slug ?? cols?.[0]?.slug ?? null,
      collections: (cols ?? []).map((c) => ({ slug: c.slug, title: c.title })),
    }));
    const fetchToken = () => call<{ token: string; expires_in: number }>("/store/pages/preview-token", { method: "POST", storeId: id })
      .then((r) => setTok(r.token)).catch(() => {});
    fetchToken();
    const t = window.setInterval(fetchToken, 90 * 60 * 1000); // tokens last two hours
    return () => window.clearInterval(t);
  }, [id]);

  const origin = useMemo(() => (store ? new URL(storefrontUrl(store.slug), window.location.href).origin : ""), [store]);
  // The frame keeps its first token: a renewed token mustn't reload it (and lose its scroll). Tokens last two hours.
  const [frameToken, setFrameToken] = useState<string | null>(null);
  useEffect(() => { if (token && !frameToken) setFrameToken(token); }, [token, frameToken]);
  const path = body === "home" ? "/" : body === "product" ? (samples.product ? `/products/${samples.product}` : null)
    : body === "collection" ? (samples.collection ? `/collections/${samples.collection}` : null) : `/pages/${body.slice(2)}`;
  const src = store && frameToken && path ? `${storefrontUrl(store.slug).replace(/\/$/, "")}${path}?kinyo_draft=${encodeURIComponent(frameToken)}` : "";
  useEffect(() => { setOnPage(new Set()); }, [src]);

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
        setPages((cur) => cur && cur[kind] ? { ...cur, [kind]: { ...r, draft: same(cur[kind].draft, p.draft) ? r.draft : cur[kind].draft } } : cur);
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
    for (const k of kinds()) {
      if (timers.current[k]) { window.clearTimeout(timers.current[k]); timers.current[k] = undefined; await save(k); }
      await inflight.current[k];
    }
  }, [save]);

  // ---------- undo and redo ----------
  // Snapshots of both drafts. Quick edits to the same thing (typing in one section) count as one step.
  type Snap = Record<string, PageDoc>;
  const past = useRef<Snap[]>([]);
  const future = useRef<Snap[]>([]);
  const lastEdit = useRef<{ key: string; at: number } | null>(null);
  const [, setHistTick] = useState(0);
  const snap = (): Snap | null => { const c = pagesRef.current; return c && Object.fromEntries(Object.entries(c).map(([k, v]) => [k, v.draft])); };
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
    // pages deleted since the snapshot are left out
    setPages((p) => p && (Object.fromEntries(Object.entries(p).map(([k, v]) => [k, to[k] ? { ...v, draft: to[k] } : v])) as Pages));
    for (const k of Object.keys(cur)) if (to[k] && !same(cur[k].draft, to[k])) schedule(k as PageKind);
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
  const addSection = (group: Group, type: SectionType) => {
    const kind: PageKind = group === "body" ? body : "layout";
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
      const inGroup = sel >= 0 && (kind !== "layout" || (group === "top" ? sel < mainAt : sel > mainAt));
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
  /** Replace this page's sections with a ready-made layout (the page's own content stays). One undo step. */
  const applyLayout = (preset: Preset) => {
    mutate(body, (l) => applyPreset(body, { ...pagesRef.current![body].draft, sections: l }, preset));
    setSelected(null);
    setNotice(`Applied the "${preset.name}" layout. Press Undo (Ctrl+Z) to bring the old one back.`);
  };
  /** Open the library with a name box for this section. */
  const startSave = (kind: PageKind, sid: string) => {
    const s = pagesRef.current![kind].draft.sections.find((x) => x.id === sid);
    if (!s) return;
    const o = (s.settings ?? {}) as Record<string, unknown>;
    const hint = [o.heading, o.title, o.text].find((v) => typeof v === "string" && v) as string | undefined;
    setToSave({ name: hint?.slice(0, 80) ?? SECTIONS[s.type].label, type: s.type, section: structuredClone(s) });
    setSelected(LIBRARY); setShowHistory(false);
  };
  const saveToLibrary = async (name: string) => {
    if (!toSave) return;
    const r = await call<Saved>("/store/saved-sections", { method: "POST", storeId: id, body: { name, section: toSave.section } });
    setLibrary((l) => [r, ...(l ?? [])]);
    setToSave(null);
    setNotice(`Saved "${name}". Find it under Saved sections.`);
  };
  const renameSaved = async (s: Saved, name: string) => {
    const r = await call<Saved>(`/store/saved-sections/${s.id}`, { method: "PATCH", storeId: id, body: { name } });
    setLibrary((l) => (l ?? []).map((x) => (x.id === s.id ? r : x)));
  };
  const deleteSaved = async (s: Saved) => {
    await call(`/store/saved-sections/${s.id}`, { method: "DELETE", storeId: id });
    setLibrary((l) => (l ?? []).filter((x) => x.id !== s.id));
  };
  /** Put a copy of a saved section on this page, after the selected section. */
  const insertSaved = (saved: Saved) => {
    const layoutType = saved.type === "announcement";
    const kind: PageKind = layoutType ? "layout" : body;
    const doc = pagesRef.current![kind].draft;
    const fresh = { ...structuredClone(saved.section), id: newId(saved.type, doc), hidden: false, show_on: null } as Section;
    mutate(kind, (l) => {
      const next = [...l];
      const mainAt = next.findIndex((s) => s.type === "main");
      const sel = next.findIndex((s) => s.id === selected);
      const at = layoutType ? Math.max(mainAt, 0) : sel >= 0 ? sel + 1 : next.length;
      next.splice(at, 0, fresh);
      return next;
    });
    setSelected(fresh.id);
    setNotice(`Added "${saved.name}" to the ${layoutType ? "top of every page" : "page"}. Changing it here doesn't change the saved copy.`);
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
  const discard = async () => {
    const cur = pagesRef.current; if (!cur) return;
    if (!(await askConfirm({ title: "Discard unpublished changes?", message: "All changes since your last publish will be thrown away. You can still undo this.", confirmLabel: "Discard", danger: true }))) return;
    record();
    applySnap(Object.fromEntries(Object.entries(cur).map(([k, v]) => [k, v.published])));
    setNotice("Changes discarded. Your draft matches the live store again.");
  };

  /** Load an earlier published version into the draft. Nothing goes live until Publish. */
  const restore = async (revisionId: string, when: string) => {
    setError(""); setNotice("");
    try {
      const point = await call<Snap>(`/store/pages/history/${revisionId}`, { storeId: id });
      for (const k of Object.keys(point)) await ensure(k as PageKind); // undo needs each page loaded first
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
      for (const k of kinds()) {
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
      if (kinds().some((k) => status[k] === "conflict")) throw new Error("Reload the editor first: someone else changed this page.");
      for (const k of Object.keys(cur)) {
        // an added page that was never saved has nothing to publish yet
        if (same(cur[k].draft, cur[k].published) && !(isCustom(k) && cur[k].version > 0 && !added.find((a) => a.kind === k)?.published)) continue;
        const r = await call<PageState>(`/store/pages/${k}/publish`, { method: "POST", storeId: id, body: { base_version: cur[k].version } });
        setPages((p) => p && { ...p, [k]: r });
      }
      call<AddedPage[]>("/store/pages", { storeId: id }).then(setAdded).catch(() => {});
      setNotice("Published. Customers now see these changes.");
    } catch (e) { setError((e as Error).message); }
    finally { setPublishing(false); }
  };

  // Warn before leaving with changes still being saved.
  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => { if (Object.values(status).some((v) => v === "pending" || v === "saving")) { e.preventDefault(); e.returnValue = ""; } };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [status]);

  // ---------- derived ----------
  const canEdit = !!pages && pages.layout.can_edit;
  const unpublishedAdded = added.some((a) => !a.published);
  const unpublished = !!pages && (Object.values(pages).some((p) => !same(p.draft, p.published)) || unpublishedAdded);
  const busy = Object.values(status).some((v) => v === "pending" || v === "saving");
  const bodyPage = pages?.[body];
  const bodyTitle = isCustom(body) ? `Page: ${bodyPage?.draft.title || added.find((a) => a.kind === body)?.title || body.slice(2)}` : FIXED_BODIES.find(([k]) => k === body)?.[1] ?? "Page";
  const current = useMemo(() => {
    if (!pages || !selected) return null;
    const hit = pages.layout.draft.sections.find((s) => s.id === selected);
    if (hit) return { kind: "layout" as PageKind, s: hit };
    const b = pages[body]?.draft.sections.find((s) => s.id === selected);
    return b ? { kind: body, s: b } : null;
  }, [pages, selected, body]);
  const links = useMemo(() => [
    { value: "/", label: "Home page" }, { value: "/track", label: "Track an order" },
    ...added.map((a) => ({ value: `/pages/${a.slug}`, label: a.title })),
    ...samples.collections.map((c) => ({ value: `/collections/${c.slug}`, label: `Category: ${c.title}` })),
  ], [added, samples.collections]);

  /** Load a page into the editor if it isn't yet. */
  const ensure = useCallback(async (kind: PageKind) => {
    if (pagesRef.current?.[kind]) return;
    const r = await call<PageState>(`/store/pages/${kind}`, { storeId: id });
    pagesRef.current = pagesRef.current && ({ ...pagesRef.current, [kind]: r } as Pages);
    setPages((p) => p && (p[kind] ? p : ({ ...p, [kind]: r } as Pages)));
  }, [id]);
  const openPage = async (kind: PageKind) => {
    setError("");
    try { await ensure(kind); setBody(kind); setSelected(isCustom(kind) ? PAGE_SETTINGS : null); setShowHistory(false); }
    catch (e) { setError((e as Error).message); }
  };

  /** Make a new page with a starter text section, and open it. */
  const createPage = async (title: string) => {
    const base = title.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 34).replace(/-+$/, "") || "page";
    const taken = new Set(added.map((a) => a.slug));
    let slug = base; for (let n = 2; taken.has(slug); n++) slug = `${base}-${n}`;
    const kind = `p:${slug}` as PageKind;
    const doc: PageDoc = { version: 1, title, sections: [{ id: "text", type: "rich_text", settings: { body: "Write something about this page here." } } as Section] };
    const r = await call<PageState>(`/store/pages/${kind}`, { method: "PUT", storeId: id, body: { doc, base_version: 0 } });
    pagesRef.current = pagesRef.current && ({ ...pagesRef.current, [kind]: r } as Pages);
    setPages((p) => p && ({ ...p, [kind]: r } as Pages));
    setAdded((a) => [...a, { kind, slug, title, published: false }]);
    setBody(kind); setSelected(PAGE_SETTINGS);
    setNotice(`Page created at /pages/${slug}. Publish to make it visible, and add a link to it from your Header menu.`);
  };
  const setTitle = (title: string) => {
    if (!isCustom(body)) return;
    record(`${body}:title`);
    setPages((p) => p && p[body] ? { ...p, [body]: { ...p[body], draft: { ...p[body].draft, title } } } : p);
    setAdded((a) => a.map((x) => (x.kind === body ? { ...x, title } : x)));
    if (title.trim()) schedule(body);
  };
  const deletePage = async () => {
    if (!isCustom(body)) return;
    const name = pages?.[body]?.draft.title || body.slice(2);
    if (!(await askConfirm({ title: `Delete the page "${name}"?`, message: "Customers won't find it any more and menu links to it will stop working. This can't be undone.", confirmLabel: "Delete page", danger: true }))) return;
    try {
      window.clearTimeout(timers.current[body]); timers.current[body] = undefined;
      await inflight.current[body];
      await call(`/store/pages/${body}`, { method: "DELETE", storeId: id });
      const gone = body;
      setBody("home"); setSelected(null);
      setPages((p) => { if (!p) return p; const { [gone]: _drop, ...rest } = p; void _drop; return rest as Pages; });
      setStatus((st) => { const { [gone]: _drop, ...rest } = st; void _drop; return rest; });
      setAdded((a) => a.filter((x) => x.kind !== gone));
      setNotice(`Deleted the page "${name}".`);
    } catch (e) { setError((e as Error).message); }
  };

  const pick = (sid: string) => { setSelected(sid); tell({ type: "select", id: sid, scroll: true }); };

  if (loadErr || stores.error) return <Center><p className="text-magenta-600">{loadErr || stores.error}</p><a href={dash(`/store/${id}/brand`)} className="mt-3 font-semibold underline">Back to the dashboard</a></Center>;
  if (!pages || !bodyPage || !store || !design) return <Center><Spinner className="h-6 w-6" /><p className="mt-3 text-sm text-ink-500">Opening the site editor…</p></Center>;

  const anyStatus = (v: Status) => Object.values(status).includes(v);
  const saveLabel = anyStatus("conflict") ? "Changed elsewhere" : anyStatus("error") ? "Not saved" : busy ? "Saving…" : unpublished ? "Draft saved" : "Published";

  return (
    <LinkOptions.Provider value={links}>
    <div className="flex h-dvh flex-col bg-ink-100 text-ink-900">
      {confirmDialog}
      {/* ---------- top bar ---------- */}
      <header className="flex h-14 shrink-0 items-center gap-3 border-b border-ink-200 bg-white px-3">
        <a href={dash(`/store/${id}/brand`)} className="flex items-center gap-2 rounded-lg px-2 py-1.5 text-sm font-semibold text-ink-600 hover:bg-ink-100 hover:text-ink-900" title="Back to the dashboard">
          <span aria-hidden>←</span><span className="hidden sm:inline"><Logo /></span>
        </a>
        <div className="min-w-0">
          <p className="truncate text-sm font-bold">{store.name} <span className="font-normal text-ink-400">· Site editor</span></p>
          <p className={`text-xs ${saveLabel === "Not saved" || saveLabel === "Changed elsewhere" ? "text-magenta-600" : "text-ink-500"}`} aria-live="polite">{saveLabel}</p>
        </div>
        <label className="ml-2 hidden items-center gap-2 lg:flex">
          <span className="text-xs font-semibold text-ink-500">Editing</span>
          <select value={body} onChange={(e) => (e.target.value === NEW_PAGE ? (setSelected(NEW_PAGE), setShowHistory(false)) : openPage(e.target.value as PageKind))}
            aria-label="Page to edit" className="h-9 max-w-[200px] rounded-xl border border-ink-200 bg-white px-2 text-sm font-semibold focus:border-ink-900 focus:outline-none">
            <optgroup label="Every store has">
              {FIXED_BODIES.map(([k, t]) => <option key={k} value={k}>{t}</option>)}
            </optgroup>
            <optgroup label="Your pages">
              {added.map((a) => <option key={a.kind} value={a.kind}>{a.title}{a.published ? "" : " (not published)"}</option>)}
              {canEdit && added.length < MAX_PAGES && <option value={NEW_PAGE}>＋ Add a page…</option>}
            </optgroup>
          </select>
        </label>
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
          {error ? <>{error}{anyStatus("conflict") && <>
            <button onClick={() => window.location.reload()} className="ml-2 font-semibold underline">Load their changes</button>
            <button onClick={keepMine} className="ml-3 font-semibold underline">Keep mine</button>
          </>}</>
            : !canEdit ? <>You can look around, but only the store owner or a manager can change the site.</>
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
          <div className="mb-3 grid grid-cols-3 gap-1.5">
            {([[PRESETS, "🧩", "Layouts"], [LIBRARY, "📚", "Saved"], [SHARE, "📦", "Import / export"]] as const).map(([k, icon, label]) => (
              <button key={k} type="button" onClick={() => { setSelected(k); setShowHistory(false); }} aria-pressed={selected === k}
                className={`flex flex-col items-center gap-0.5 rounded-xl border px-1 py-2 text-center text-[11px] font-semibold leading-tight ${selected === k ? "border-blue-600 bg-blue-50 text-blue-900" : "border-ink-200 text-ink-700 hover:bg-ink-50"}`}>
                <span aria-hidden className="text-base">{icon}</span>{label}
              </button>
            ))}
          </div>
          {isCustom(body) && (
            <button type="button" onClick={() => setSelected(PAGE_SETTINGS)} aria-pressed={selected === PAGE_SETTINGS}
              className={`mb-3 flex w-full items-center gap-2 rounded-xl border px-3 py-2.5 text-left text-sm font-semibold ${selected === PAGE_SETTINGS ? "border-blue-600 bg-blue-50 text-blue-900" : "border-ink-200 hover:bg-ink-50"}`}>
              <span aria-hidden>📄</span><span className="flex-1">Page settings</span>
            </button>
          )}
          <SectionList layout={pages.layout.draft.sections} body={bodyPage.draft.sections} bodyKind={body} bodyTitle={bodyTitle} bodyTypes={bodyTypes(body)}
            selected={selected} onPage={src ? onPage : null} canEdit={canEdit}
            onPick={pick} onMove={move} onToggle={(k, sid) => update(k, sid, (x) => ({ ...x, hidden: !x.hidden }))}
            onAdd={addSection} cannotAdd={(g, t) => { const k: PageKind = g === "body" ? body : "layout"; return cannotAdd(k, t, pages[k].draft); }} />
          <p className="px-2 text-xs leading-relaxed text-ink-400">Drag sections to reorder them. Click one here or on the page to change it.</p>
        </nav>

        {/* ---------- preview ---------- */}
        <main className="flex min-w-0 flex-1 justify-center overflow-hidden p-3">
          <div className={`h-full overflow-hidden rounded-xl bg-white shadow-sm ring-1 ring-ink-200 transition-all ${device === "mobile" ? "w-[390px]" : "w-full"}`}>
            {src ? <iframe key={path} ref={frame} src={src} title="Preview of your store" className="h-full w-full" />
              : !path ? <Center><p className="max-w-sm text-sm text-ink-500">{body === "product"
                  ? "Publish a product to see the product page here. You can still change its sections on the left."
                  : "Add a category to a product to see the category page here. You can still change its sections on the left."}</p></Center>
              : <Center><Spinner className="h-6 w-6" /></Center>}
          </div>
        </main>

        {/* ---------- settings ---------- */}
        <aside className="w-80 shrink-0 overflow-y-auto border-l border-ink-200 bg-white" aria-label="Section settings">
          {showHistory ? (
            <HistoryPanel storeId={id} canEdit={canEdit} onRestore={restore} onClose={() => setShowHistory(false)} onDiscard={canEdit && unpublished ? discard : undefined} />
          ) : selected === NEW_PAGE ? (
            <NewPagePanel count={added.length} onCreate={createPage} onCancel={() => setSelected(null)} />
          ) : selected === PAGE_SETTINGS && isCustom(body) ? (
            <PagePanel kind={body} title={bodyPage.draft.title ?? ""} published={!!added.find((a) => a.kind === body)?.published} slug={body.slice(2)}
              storeUrl={storefrontUrl(store.slug)} disabled={!canEdit} onTitle={setTitle} onDelete={deletePage} />
          ) : selected === PRESETS ? (
            <PresetsPanel kind={body} title={bodyTitle} doc={bodyPage.draft} canEdit={canEdit} onApply={applyLayout} onClose={() => setSelected(null)} />
          ) : selected === LIBRARY ? (
            <LibraryPanel items={library} error={libError} canEdit={canEdit} toSave={toSave} pageTitle={bodyTitle}
              cannotUse={(t) => (t === "announcement" ? cannotAdd("layout", t, pages.layout.draft) : cannotAdd(body, t, bodyPage.draft))}
              onSave={saveToLibrary} onCancelSave={() => setToSave(null)} onInsert={insertSaved} onRename={renameSaved} onDelete={deleteSaved} onClose={() => { setToSave(null); setSelected(null); }} />
          ) : selected === SHARE ? (
            <SharePanel storeId={id} canEdit={canEdit} storeName={store.name} flush={flush} onImported={() => window.location.reload()} onClose={() => setSelected(null)} />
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
                    {SAVEABLE.includes(current.s.type) && <button className={btn} onClick={() => startSave(current.kind, current.s.id)} title="Keep a copy in your library to use on other pages">Save for reuse</button>}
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
    </LinkOptions.Provider>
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
      {s.type === "gallery" && <BlocksEditor s={s} store={store} design={design} storeId={storeId} disabled={disabled} onChange={onChange} />}
      {def.fields.length > 0 && (
        <fieldset disabled={disabled} className="space-y-5 border-t border-ink-100 p-5 disabled:opacity-60">
          {def.fields.map((f) => <FieldInput key={f.key} f={f} value={settings[f.key] ?? null} store={store} design={design} storeId={storeId} onChange={(v) => setField(f.key, v)} />)}
          {custom && (
            <button type="button" onClick={() => onChange((cur) => ({ ...cur, settings: {} }) as Section)} className="text-xs font-semibold text-ink-500 underline-offset-4 hover:text-ink-900 hover:underline">
              {def.fields.some((f) => "inherit" in f && f.inherit) ? "Reset this section to the theme" : "Clear all settings"}
            </button>
          )}
        </fieldset>
      )}
      {s.type !== "gallery" && <BlocksEditor s={s} store={store} design={design} storeId={storeId} disabled={disabled} onChange={onChange} />}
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
  const options = useContext(LinkOptions);
  const listId = useMemo(() => `links-${Math.random().toString(36).slice(2, 8)}`, []);
  const ok = (v: string) => !v || (f.kind === "video" ? !!videoEmbed(v) : LINK_OK.test(v));
  const bad = !ok(text.trim());
  return (
    <label className="block">
      <span className="mb-1.5 block text-sm font-semibold text-ink-800">{f.label}</span>
      {f.kind === "link" && <datalist id={listId}>{options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}</datalist>}
      <input value={text} maxLength={f.kind === "video" ? 300 : 500} aria-invalid={bad || undefined} list={f.kind === "link" ? listId : undefined}
        placeholder={f.kind === "video" ? "https://www.youtube.com/watch?v=…" : "/products/… or https://…"}
        onChange={(e) => { const v = e.target.value; setText(v); if (ok(v.trim())) onChange(v.trim() || null); }}
        className={`w-full rounded-xl border bg-white px-3 py-2.5 text-sm placeholder:text-ink-400 focus:outline-none ${bad ? "border-magenta-600" : "border-ink-200 focus:border-ink-900"}`} />
      <span className={`mt-1 block text-xs ${bad ? "text-magenta-600" : "text-ink-500"}`}>
        {bad ? (f.kind === "video" ? "That isn't a YouTube or Vimeo link. It won't be saved until it is." : "Use a page in your store (starting with /), https://, mailto: or tel:. It won't be saved until it's valid.")
          : f.hint ?? (f.kind === "link" ? "Pick one of your pages from the list, or type /products/…, or an https:// address." : "")}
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
  const [photo, setPhoto] = useState<string | null>(null);
  if (!spec) return null;
  const def = BLOCK_DEFS[spec.type];
  const blocks = s.blocks ?? [];
  const setBlocks = (change: (b: Block[]) => Block[]) => onChange((cur) => ({ ...cur, blocks: change(cur.blocks ?? []) }) as Section);
  const newBlockId = (used: Set<string>) => { let bid = ""; do bid = `${spec.type}-${Math.random().toString(36).slice(2, 7)}`; while (used.has(bid)); return bid; };

  // A gallery is a grid of photos: add many at once, drag to reorder, click one for its caption and link.
  if (spec.type === "image") {
    // Photos without an image (left by older editors or seed data) never show on the storefront, so they are hidden here and dropped on the next change.
    const hasUrl = (b: Block) => !!(b.settings as Record<string, unknown> | undefined)?.image_url;
    const real = blocks.filter(hasUrl);
    const setPhotos = (change: (b: Block[]) => Block[]) => setBlocks((x) => change(x.filter(hasUrl)));
    const photos = real.map((b) => { const st = (b.settings ?? {}) as Record<string, string | null | undefined>; return { id: b.id, url: st.image_url ?? null, caption: st.caption ?? null }; });
    const patch = (id: string, change: Record<string, string | null>) => setPhotos((x) => x.map((y) => (y.id === id ? { ...y, settings: { ...(y.settings ?? {}), ...change } } as Block : y)));
    return (
      <fieldset disabled={disabled} className="border-t border-ink-100 p-5 disabled:opacity-60">
        <p className="mb-3 flex items-baseline justify-between text-sm font-bold">Photos<span className="text-xs font-normal text-ink-400">{real.length}/{spec.max}</span></p>
        <PhotoGrid photos={photos} max={spec.max} storeId={storeId} disabled={disabled} selected={photo} onSelect={setPhoto}
          onAdd={(urls) => setPhotos((x) => {
            const used = new Set(x.map((b) => b.id));
            const add = urls.slice(0, Math.max(spec.max - x.length, 0)).map((url) => { const id = newBlockId(used); used.add(id); return { id, type: "image", settings: { image_url: url } } as Block; });
            return [...x, ...add];
          })}
          onMove={(from, to) => setPhotos((x) => { const n = [...x]; const [m] = n.splice(from, 1); n.splice(to, 0, m); return n; })}
          onRemove={(id) => setPhotos((x) => x.filter((y) => y.id !== id))}
          onReplace={(id, url) => patch(id, { image_url: url })}
          detail={(id) => {
            const st = (real.find((b) => b.id === id)?.settings ?? {}) as Record<string, string | null | undefined>;
            return BLOCK_DEFS.image.fields.filter((f) => f.key !== "image_url").map((f) => (
              <FieldInput key={`${id}-${f.key}`} f={f} value={st[f.key] ?? null} store={store} design={design} storeId={storeId} onChange={(v) => patch(id, { [f.key]: v === "" ? null : v })} />
            ));
          }} />
        {real.length === 0 && <p className="mt-2 text-xs text-ink-400">The gallery isn&apos;t shown until it has a photo.</p>}
      </fieldset>
    );
  }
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

function NewPagePanel({ count, onCreate, onCancel }: { count: number; onCreate: (title: string) => Promise<void>; onCancel: () => void }) {
  const [title, setTitle] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const go = async (t: string) => {
    if (!t.trim()) return;
    setBusy(true); setErr("");
    try { await onCreate(t.trim()); } catch (e) { setErr((e as Error).message); } finally { setBusy(false); }
  };
  return (
    <div className="p-5">
      <p className="text-base font-bold">Add a page</p>
      <p className="mt-1 text-sm text-ink-500">A page of its own, such as About us, Delivery or Returns. You&apos;ll build it from sections, like the home page.</p>
      <form onSubmit={(e) => { e.preventDefault(); go(title); }} className="mt-4">
        <label className="block">
          <span className="mb-1.5 block text-sm font-semibold text-ink-800">Page name</span>
          <input autoFocus value={title} onChange={(e) => setTitle(e.target.value)} maxLength={80} placeholder="About us"
            className="w-full rounded-xl border border-ink-200 px-3 py-2.5 text-sm focus:border-ink-900 focus:outline-none" />
        </label>
        <div className="mt-3 flex flex-wrap gap-1.5">
          {["About us", "Contact", "Delivery", "Returns", "FAQ"].map((t) => (
            <button key={t} type="button" onClick={() => setTitle(t)} className="rounded-full border border-ink-200 px-3 py-1 text-xs font-semibold text-ink-600 hover:border-ink-900 hover:text-ink-900">{t}</button>
          ))}
        </div>
        {err && <p className="mt-3 text-sm text-magenta-600" role="alert">{err}</p>}
        <div className="mt-5 flex items-center gap-2">
          <button disabled={busy || !title.trim()} className="inline-flex items-center gap-2 rounded-xl bg-ink-900 px-4 py-2 text-sm font-bold text-white hover:bg-ink-700 disabled:opacity-40">{busy && <Spinner />}Create page</button>
          <button type="button" onClick={onCancel} className="rounded-xl px-3 py-2 text-sm font-semibold text-ink-600 hover:bg-ink-100">Cancel</button>
        </div>
      </form>
      <p className="mt-6 text-xs text-ink-400">{count} of {MAX_PAGES} pages used.</p>
    </div>
  );
}

function PagePanel({ title, published, slug, storeUrl, disabled, onTitle, onDelete }: {
  kind: PageKind; title: string; published: boolean; slug: string; storeUrl: string; disabled: boolean;
  onTitle: (t: string) => void; onDelete: () => void;
}) {
  const address = `/pages/${slug}`;
  return (
    <div className="p-5">
      <p className="text-base font-bold">Page settings</p>
      <label className="mt-4 block">
        <span className="mb-1.5 block text-sm font-semibold text-ink-800">Page name</span>
        <input value={title} disabled={disabled} maxLength={80} onChange={(e) => onTitle(e.target.value)}
          className="w-full rounded-xl border border-ink-200 px-3 py-2.5 text-sm focus:border-ink-900 focus:outline-none disabled:bg-ink-50" />
        <span className={`mt-1 block text-xs ${title.trim() ? "text-ink-500" : "text-magenta-600"}`}>{title.trim() ? "Shown as the page heading and in the browser tab." : "A page needs a name. It won't be saved until it has one."}</span>
      </label>
      <div className="mt-5">
        <span className="mb-1.5 block text-sm font-semibold text-ink-800">Address</span>
        <p className="rounded-xl bg-ink-50 px-3 py-2.5 font-mono text-sm">{address}</p>
        <p className="mt-1 text-xs text-ink-500">{published
          ? <>Live. <a className="font-semibold underline" href={`${storeUrl.replace(/\/$/, "")}${address}`} target="_blank" rel="noreferrer">Open it ↗</a></>
          : "Not published yet: customers can't see it until you press Publish."}</p>
      </div>
      <p className="mt-5 rounded-xl bg-ink-50 p-3 text-xs leading-relaxed text-ink-600">To let customers find this page, select <b>Header</b> or <b>Footer</b> on the left and add a link to <b>{address}</b>.</p>
      {!disabled && (
        <button onClick={onDelete} className="mt-6 rounded-xl px-3 py-2 text-sm font-semibold text-magenta-600 hover:bg-magenta-600/10">Delete this page</button>
      )}
    </div>
  );
}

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
