import type { Section } from "@/lib/pages";

/**
 * Marks a section on the page so the site editor can find, outline and select it.
 * `display: contents` keeps it out of layout: sticky headers and full-width banners behave as before.
 */
export default function SectionFrame({ s, children }: { s: Section; children: React.ReactNode }) {
  // "Phones only" / "computers only": the md breakpoint (768px) splits phones from tablets and computers.
  const show = s.show_on === "desktop" ? "hidden md:contents" : s.show_on === "mobile" ? "contents md:hidden" : "contents";
  return <div className={show} data-section-id={s.id} data-section-type={s.type}>{children}</div>;
}
