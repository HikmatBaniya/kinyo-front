"use client";
import { useEffect } from "react";
import { useRouter } from "next/navigation";

/**
 * Runs inside the site editor's preview frame (only when the page was opened with a draft token).
 *
 * Talks to the editor with postMessage (frame → editor also sends `key` {action: "undo" | "redo"}):
 *   frame → editor  { ns, type: "ready", sections: [{ id, type }] }   sections now on the page
 *                   { ns, type: "select", id }                        a section was clicked
 *   editor → frame  { ns, type: "select", id, scroll }                 outline this section
 *                   { ns, type: "refresh" }                            the draft changed: redraw
 * Messages are only accepted from the window that embeds this frame. Clicks never navigate or
 * buy anything here: in the editor, a click selects the section under the pointer.
 */
export const EDITOR_NS = "kinyo-editor";

const LABEL: Record<string, string> = {
  announcement: "Announcement", header: "Header", main: "Page content", footer: "Footer", banner: "Banner", products: "Products",
};

function sectionRect(el: Element): DOMRect | null {
  // Section markers use `display: contents` and have no box of their own: measure what's inside.
  let top = Infinity, left = Infinity, right = -Infinity, bottom = -Infinity;
  for (const c of Array.from(el.children)) {
    const r = c.getBoundingClientRect();
    if (!r.width && !r.height) continue;
    top = Math.min(top, r.top); left = Math.min(left, r.left); right = Math.max(right, r.right); bottom = Math.max(bottom, r.bottom);
  }
  return top === Infinity ? null : new DOMRect(left, top, right - left, bottom - top);
}

function box(color: string, z: number) {
  const d = document.createElement("div");
  Object.assign(d.style, { position: "fixed", pointerEvents: "none", zIndex: String(z), outline: `2px solid ${color}`, outlineOffset: "-2px", display: "none", transition: "all .08s" });
  const tag = document.createElement("span");
  Object.assign(tag.style, { position: "absolute", top: "0", left: "0", background: color, color: "#fff", font: "600 11px/1.6 system-ui,sans-serif", padding: "1px 8px", borderBottomRightRadius: "6px", whiteSpace: "nowrap" });
  d.appendChild(tag);
  document.body.appendChild(d);
  return { d, tag };
}

export default function EditorBridge() {
  const router = useRouter();

  useEffect(() => {
    if (window.parent === window) return; // opened on its own, not inside the editor
    const post = (m: object) => window.parent.postMessage({ ns: EDITOR_NS, ...m }, "*"); // nothing secret is sent
    const hover = box("#f5a623", 2147483646);
    const chosen = box("#2563eb", 2147483647);
    let selected: string | null = null;
    let hovered: string | null = null;

    const find = (id: string | null) => (id ? document.querySelector(`[data-section-id="${CSS.escape(id)}"]`) : null);
    const place = (b: { d: HTMLDivElement; tag: HTMLSpanElement }, id: string | null) => {
      const el = find(id);
      const r = el && sectionRect(el);
      if (!el || !r) { b.d.style.display = "none"; return; }
      Object.assign(b.d.style, { display: "block", top: `${r.top}px`, left: `${r.left}px`, width: `${r.width}px`, height: `${r.height}px` });
      b.tag.textContent = LABEL[el.getAttribute("data-section-type") ?? ""] ?? "Section";
    };
    const redraw = () => { place(chosen, selected); place(hover, hovered && hovered !== selected ? hovered : null); };
    const announce = () => post({
      type: "ready",
      sections: Array.from(document.querySelectorAll("[data-section-id]")).map((e) => ({ id: e.getAttribute("data-section-id"), type: e.getAttribute("data-section-type") })),
    });
    const sectionAt = (t: EventTarget | null) => (t instanceof Element ? t.closest("[data-section-id]") : null);

    const onMove = (e: MouseEvent) => {
      // the innermost marker wins, so "Products" inside "Page content" is picked over the page itself
      const id = sectionAt(e.target)?.getAttribute("data-section-id") ?? null;
      if (id !== hovered) { hovered = id; redraw(); }
    };
    const onLeave = () => { hovered = null; redraw(); };
    const onClick = (e: MouseEvent) => {
      e.preventDefault(); e.stopPropagation();
      const id = sectionAt(e.target)?.getAttribute("data-section-id");
      if (id) { selected = id; redraw(); post({ type: "select", id }); }
    };
    const block = (e: Event) => { e.preventDefault(); e.stopPropagation(); };
    const onMessage = (e: MessageEvent) => {
      if (e.source !== window.parent || e.data?.ns !== EDITOR_NS) return;
      if (e.data.type === "select") {
        selected = typeof e.data.id === "string" ? e.data.id : null;
        if (e.data.scroll) find(selected)?.firstElementChild?.scrollIntoView({ behavior: "smooth", block: "center" });
        redraw();
      } else if (e.data.type === "refresh") {
        router.refresh(); // re-renders the server page with the new draft; scroll position is kept
      }
    };

    // Redraw outlines when the page re-renders, scrolls or resizes; tell the editor what's on the page.
    let t = 0;
    const observer = new MutationObserver(() => { clearTimeout(t); t = window.setTimeout(() => { redraw(); announce(); }, 60); });
    observer.observe(document.body, { childList: true, subtree: true });
    // Undo and redo still work after clicking in the preview (focus is then inside this frame).
    const onKey = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey) || e.altKey) return;
      const t = e.target as HTMLElement | null;
      if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) return;
      const k = e.key.toLowerCase();
      const action = k === "z" && !e.shiftKey ? "undo" : (k === "z" && e.shiftKey) || k === "y" ? "redo" : null;
      if (action) { e.preventDefault(); post({ type: "key", action }); }
    };
    document.addEventListener("keydown", onKey, true);
    document.addEventListener("mousemove", onMove, true);
    document.addEventListener("mouseleave", onLeave);
    document.addEventListener("click", onClick, true);
    document.addEventListener("submit", block, true);
    window.addEventListener("scroll", redraw, true);
    window.addEventListener("resize", redraw);
    window.addEventListener("message", onMessage);
    announce();
    return () => {
      observer.disconnect(); clearTimeout(t);
      document.removeEventListener("keydown", onKey, true);
      document.removeEventListener("mousemove", onMove, true);
      document.removeEventListener("mouseleave", onLeave);
      document.removeEventListener("click", onClick, true);
      document.removeEventListener("submit", block, true);
      window.removeEventListener("scroll", redraw, true);
      window.removeEventListener("resize", redraw);
      window.removeEventListener("message", onMessage);
      hover.d.remove(); chosen.d.remove();
    };
  }, [router]);

  return null;
}
