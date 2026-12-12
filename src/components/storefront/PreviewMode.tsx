"use client";
import { useEffect } from "react";

/**
 * Keeps a template preview going while the owner clicks around inside it: every in-store link
 * and search form carries the preview parameters, and checkout is blocked so no real order is
 * placed from a preview.
 */
export default function PreviewMode({ template, color }: { template: string; color: string | null }) {
  useEffect(() => {
    const click = (e: MouseEvent) => {
      const a = (e.target as HTMLElement).closest("a");
      if (!a || a.target === "_blank" || e.defaultPrevented) return;
      const url = new URL(a.href, location.href);
      if (url.origin !== location.origin) return;
      e.preventDefault();
      e.stopPropagation();
      url.searchParams.set("kinyo_preview", template);
      if (color) url.searchParams.set("kinyo_color", color);
      location.href = url.toString();
    };
    const submit = (e: SubmitEvent) => {
      const form = e.target as HTMLFormElement;
      if (form.hasAttribute("action")) { // a native navigation, like search
        for (const [k, v] of [["kinyo_preview", template], ["kinyo_color", color]] as const) {
          if (!v || form.querySelector(`input[name="${k}"]`)) continue;
          const i = document.createElement("input"); i.type = "hidden"; i.name = k; i.value = v; form.appendChild(i);
        }
        return;
      }
      if (!location.pathname.endsWith("/checkout")) return; // filters and the like handle themselves
      e.preventDefault(); e.stopPropagation();
      alert("This is a preview. Apply the template to use your store normally.");
    };
    document.addEventListener("click", click, true);
    document.addEventListener("submit", submit, true);
    return () => { document.removeEventListener("click", click, true); document.removeEventListener("submit", submit, true); };
  }, [template, color]);
  return null;
}
