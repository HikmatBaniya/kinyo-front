"use client";
import { useEffect, useRef, useState } from "react";
import type { PageKind, Section, SectionType } from "@/lib/pages";
import { Group, SECTIONS } from "./schema";
import SectionIcon from "./SectionIcon";

type Row = { kind: PageKind; s: Section; index: number; fixed?: boolean };
type Drag = { kind: PageKind; index: number } | null;

/**
 * The editor's list of sections, in page order, in three groups. Sections are dragged within
 * their own page: layout sections (announcement, header, footer) can move between the top and
 * bottom of every page; the page's own sections stay inside that page.
 */
export default function SectionList({ layout, body, bodyKind, bodyTitle, bodyTypes, selected, onPage, canEdit, onPick, onMove, onToggle, onAdd, cannotAdd }: {
  layout: Section[]; body: Section[]; bodyKind: PageKind; bodyTitle: string; bodyTypes: SectionType[];
  selected: string | null; onPage: Set<string> | null; canEdit: boolean;
  onPick: (id: string) => void;
  onMove: (kind: PageKind, from: number, to: number) => void; // `to` is the index in the list after removing `from`
  onToggle: (kind: PageKind, id: string) => void;
  onAdd: (group: Group, type: SectionType) => void;
  cannotAdd: (group: Group, type: SectionType) => string | null;
}) {
  const [drag, setDrag] = useState<Drag>(null);
  const [drop, setDrop] = useState<{ kind: PageKind; at: number } | null>(null); // insertion point, as an index into the original list

  const mainAt = layout.findIndex((s) => s.type === "main");
  const groups: { key: Group; title: string; rows: Row[] }[] = [
    { key: "top", title: "Top of every page", rows: layout.slice(0, mainAt).map((s, i) => ({ kind: "layout", s, index: i })) },
    { key: "body", title: bodyTitle, rows: body.map((s, i) => ({ kind: bodyKind, s, index: i })) },
    { key: "bottom", title: "Bottom of every page", rows: layout.slice(mainAt + 1).map((s, i) => ({ kind: "layout", s, index: mainAt + 1 + i })) },
  ];

  const finish = () => {
    if (drag && drop && drop.kind === drag.kind) {
      const to = drop.at > drag.index ? drop.at - 1 : drop.at;
      if (to !== drag.index) onMove(drag.kind, drag.index, to);
    }
    setDrag(null); setDrop(null);
  };
  const over = (e: React.DragEvent, row: Row) => {
    if (!drag || drag.kind !== row.kind) return;
    e.preventDefault();
    const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
    setDrop({ kind: row.kind, at: e.clientY < r.top + r.height / 2 ? row.index : row.index + 1 });
  };
  // Dropping on the empty end of the top or bottom group (for layout sections).
  const overEnd = (e: React.DragEvent, g: Group) => {
    if (!drag || drag.kind !== "layout" || g === "body") return;
    e.preventDefault();
    setDrop({ kind: "layout", at: g === "top" ? mainAt : layout.length });
  };

  return (
    <div onDragEnd={() => { setDrag(null); setDrop(null); }}>
      {groups.map((g) => (
        <div key={g.key} className="mb-4">
          <p className="px-2 pb-1.5 text-[11px] font-bold uppercase tracking-wider text-ink-400">{g.title}</p>
          <ul className="space-y-0.5" onDragOver={(e) => overEnd(e, g.key)} onDrop={(e) => { e.preventDefault(); finish(); }}>
            {g.key === "body" && mainAt >= 0 && (
              <Item row={{ kind: "layout", s: layout[mainAt], index: mainAt, fixed: true }} selected={selected} onPage={onPage} canEdit={false}
                onPick={onPick} onToggle={onToggle} dropLine={null} nestedHint
                onDragStart={() => {}} onDragOver={(e) => drag?.kind === "layout" && over(e, { kind: "layout", s: layout[mainAt], index: mainAt })} />
            )}
            {g.rows.map((row) => (
              <Item key={row.s.id} row={row} selected={selected} onPage={onPage} canEdit={canEdit} nested={g.key === "body"}
                onPick={onPick} onToggle={onToggle}
                dropLine={drop && drop.kind === row.kind ? (drop.at === row.index ? "before" : drop.at === row.index + 1 ? "after" : null) : null}
                dragging={drag?.kind === row.kind && drag.index === row.index}
                onDragStart={() => setDrag({ kind: row.kind, index: row.index })} onDragOver={(e) => over(e, row)} />
            ))}
            {g.rows.length === 0 && <li className={`rounded-lg border border-dashed px-2 py-2 text-xs ${drop?.kind === "layout" && drag && g.key !== "body" ? "border-ink-900 text-ink-700" : "border-ink-200 text-ink-400"}`}>Nothing here yet</li>}
          </ul>
          {canEdit && <AddButton group={g.key} types={g.key === "body" ? bodyTypes : g.key === "top" ? ["announcement", "header"] : ["announcement", "footer"]} onAdd={onAdd} cannotAdd={cannotAdd} />}
        </div>
      ))}
    </div>
  );
}

function Item({ row, selected, onPage, canEdit, nested, nestedHint, dragging, dropLine, onPick, onToggle, onDragStart, onDragOver }: {
  row: Row; selected: string | null; onPage: Set<string> | null; canEdit: boolean; nested?: boolean; nestedHint?: boolean; dragging?: boolean;
  dropLine: "before" | "after" | null;
  onPick: (id: string) => void; onToggle: (kind: PageKind, id: string) => void;
  onDragStart: () => void; onDragOver: (e: React.DragEvent) => void;
}) {
  const { s, kind } = row;
  const def = SECTIONS[s.type];
  const on = selected === s.id;
  const movable = canEdit && !row.fixed;
  return (
    <li draggable={movable} onDragStart={(e) => { e.dataTransfer.effectAllowed = "move"; e.dataTransfer.setData("text/plain", s.id); onDragStart(); }} onDragOver={onDragOver}
      className={`group relative ${dragging ? "opacity-40" : ""}`}>
      {dropLine && <span className={`pointer-events-none absolute inset-x-1 z-10 h-0.5 rounded bg-marigold-500 ${dropLine === "before" ? "-top-0.5" : "-bottom-0.5"}`} aria-hidden />}
      <div className={`flex items-center rounded-lg ${on ? "bg-ink-900 text-white" : "hover:bg-ink-100"} ${s.hidden ? "opacity-55" : ""}`}>
        {movable
          ? <span className={`cursor-grab px-1 text-xs ${on ? "text-white/60" : "text-ink-300"} opacity-0 group-hover:opacity-100`} aria-hidden title="Drag to move">⋮⋮</span>
          : <span className="w-[18px]" aria-hidden />}
        <button onClick={() => onPick(s.id)} aria-current={on || undefined}
          className={`flex min-w-0 flex-1 items-center gap-2 py-1.5 pr-1 text-left text-sm ${nested ? "pl-4" : ""}`}>
          <span className="grid w-5 place-items-center"><SectionIcon type={s.type} className={on ? "text-white" : "text-ink-500"} /></span>
          <span className="min-w-0 flex-1 truncate font-medium">{def?.label ?? s.type}
            {detail(s) && <span className={`ml-1.5 font-normal ${on ? "text-white/60" : "text-ink-400"}`}>{detail(s)}</span>}</span>
          {!s.hidden && s.show_on && <span title={s.show_on === "mobile" ? "Phones only" : "Computers only"} aria-label={s.show_on === "mobile" ? "Phones only" : "Computers only"} className="text-xs">{s.show_on === "mobile" ? "📱" : "🖥"}</span>}
          {s.hidden ? <span className="text-[10px] font-semibold uppercase">Hidden</span>
            : onPage && !onPage.has(s.id) && s.type !== "main" && <span className="text-[10px] font-semibold uppercase opacity-60" title="Not showing: nothing to show yet">Empty</span>}
          {nestedHint && <span className="text-[10px] font-semibold uppercase opacity-50">Fixed</span>}
        </button>
        {canEdit && def?.canHide && (
          <button onClick={() => onToggle(kind, s.id)} aria-label={s.hidden ? `Show ${def.label}` : `Hide ${def.label}`} title={s.hidden ? "Show" : "Hide"}
            className={`mr-1 rounded p-1 text-xs opacity-0 group-hover:opacity-100 focus:opacity-100 ${on ? "hover:bg-white/15" : "hover:bg-ink-200"}`}>
            {s.hidden ? <EyeOff /> : <Eye />}
          </button>
        )}
      </div>
    </li>
  );
}

function AddButton({ group, types, onAdd, cannotAdd }: { group: Group; types: SectionType[]; onAdd: (g: Group, t: SectionType) => void; cannotAdd: (g: Group, t: SectionType) => string | null }) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const menu = useRef<HTMLDivElement>(null);
  useEffect(() => { if (open) menu.current?.scrollIntoView({ block: "nearest", behavior: "smooth" }); }, [open]);
  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("mousedown", close); document.addEventListener("keydown", esc);
    return () => { document.removeEventListener("mousedown", close); document.removeEventListener("keydown", esc); };
  }, [open]);
  return (
    <div ref={box} className="relative mt-1">
      <button onClick={() => setOpen((o) => !o)} aria-expanded={open}
        className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-sm font-semibold text-ink-500 hover:bg-ink-100 hover:text-ink-900">
        <span className="grid w-5 place-items-center" aria-hidden><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M12 5v14M5 12h14" /></svg></span>Add section
      </button>
      {open && (
        <div ref={menu} role="menu" className="absolute left-0 right-0 top-full z-20 mt-1 rounded-xl border border-ink-200 bg-white p-1.5 shadow-xl">
          {types.map((t) => {
            const why = cannotAdd(group, t);
            const def = SECTIONS[t];
            return (
              <button key={t} role="menuitem" disabled={!!why} onClick={() => { onAdd(group, t); setOpen(false); }}
                className="group/item flex w-full items-start gap-3 rounded-lg p-2 text-left hover:bg-ink-50 focus-visible:bg-ink-50 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-45 disabled:hover:bg-transparent">
                <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-ink-100 text-ink-700 group-hover/item:bg-white"><SectionIcon type={t} size={17} /></span>
                <span className="min-w-0 pt-0.5"><span className="block text-sm font-semibold text-ink-900">{def.label}</span>
                  <span className="block text-xs leading-snug text-ink-500">{why ?? def.about}</span></span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

/** A short hint that tells two sections of the same type apart, such as a banner's headline. */
function detail(s: Section): string {
  const o = (s.settings ?? {}) as Record<string, unknown>;
  if ((s.type === "header" || s.type === "footer") && s.blocks?.length) return `· ${s.blocks.length} link${s.blocks.length === 1 ? "" : "s"}`;
  const v = s.type === "banner" ? o.title : s.type === "announcement" ? o.text : o.heading;
  return typeof v === "string" && v ? `· ${v}` : "";
}

const Eye = () => <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z" /><circle cx="12" cy="12" r="3" /></svg>;
const EyeOff = () => <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden><path d="M3 3l18 18M10.6 5.1A10.6 10.6 0 0 1 12 5c6.4 0 10 7 10 7a17 17 0 0 1-3.2 4M6.6 6.6A17 17 0 0 0 2 12s3.6 7 10 7a9.7 9.7 0 0 0 5.4-1.6M9.9 9.9a3 3 0 0 0 4.2 4.2" /></svg>;
