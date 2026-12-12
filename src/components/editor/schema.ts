/**
 * What the editor shows for each section type: its name, what it does, and its settings.
 * Every field can be left empty, which means "use the store's theme" (Brand and theme).
 * Keep in step with app/schemas/pages.py: the server refuses anything not listed there.
 */
import type { MyStore } from "@/lib/api";
import type { Design } from "@/lib/design";
import type { SectionType } from "@/lib/pages";

export type Field =
  | { key: string; label: string; kind: "text"; max: number; multiline?: boolean; inherit: (s: MyStore) => string; hint?: string }
  | { key: string; label: string; kind: "choice"; options: [string, string][]; inherit: (s: MyStore, d: Design) => string | undefined; hint?: string }
  | { key: string; label: string; kind: "image"; inherit: (s: MyStore) => string | null | undefined };

export type SectionDef = { label: string; about: string; icon: string; canHide: boolean; fields: Field[] };

const name = (options: [string, string][], v?: string | null) => options.find(([k]) => k === v)?.[1] ?? v ?? "";

export const SECTIONS: Record<SectionType, SectionDef> = {
  announcement: {
    label: "Announcement", icon: "📣", canHide: true,
    about: "A thin bar across the top of every page. Good for offers and delivery news.",
    fields: [
      { key: "text", label: "Message", kind: "text", max: 160, inherit: (s) => s.theme.tagline ?? "", hint: "Empty uses the tagline from Brand and theme. With no message the bar isn't shown." },
      { key: "tone", label: "Colour", kind: "choice", options: [["brand", "Brand colour"], ["dark", "Dark"]], inherit: (_s, d) => d.tokens.announce },
    ],
  },
  header: {
    label: "Header", icon: "🧭", canHide: true,
    about: "Your logo or name, search, order tracking and the cart, on every page.",
    fields: [
      { key: "style", label: "Style", kind: "choice", options: [["classic", "Classic"], ["centered", "Centred logo"], ["bar", "Brand bar"], ["minimal", "Minimal"]], inherit: (_s, d) => d.sections.header },
      { key: "show", label: "Show", kind: "choice", options: [["both", "Logo and name"], ["logo", "Logo only"], ["name", "Name only"]], inherit: (s) => s.theme.header ?? "both" },
    ],
  },
  main: {
    label: "Page content", icon: "📄", canHide: false,
    about: "Where each page's own content goes: the home page sections below, a product, the cart. It can't be removed.",
    fields: [],
  },
  footer: {
    label: "Footer", icon: "🔻", canHide: true,
    about: "The bottom of every page, with order tracking and your store name.",
    fields: [
      { key: "style", label: "Style", kind: "choice", options: [["simple", "Simple"], ["brand", "Brand colour"]], inherit: (_s, d) => d.sections.footer },
    ],
  },
  banner: {
    label: "Banner", icon: "🖼️", canHide: true,
    about: "A large picture at the top of the home page. Hidden while customers search or filter.",
    fields: [
      { key: "image_url", label: "Image", kind: "image", inherit: (s) => s.theme.banner_url },
      { key: "title", label: "Headline", kind: "text", max: 80, inherit: (s) => s.theme.banner_title ?? "" },
      { key: "subtitle", label: "Subtext", kind: "text", max: 160, multiline: true, inherit: (s) => s.theme.banner_subtitle ?? "" },
      { key: "cta", label: "Button text", kind: "text", max: 30, inherit: (s) => s.theme.banner_cta ?? "" },
      { key: "layout", label: "Layout", kind: "choice", options: [["card", "Card"], ["full", "Full width"], ["split", "Split"], ["below", "Text below"]], inherit: (s) => s.theme.banner_layout ?? "card" },
      { key: "height", label: "Height", kind: "choice", options: [["short", "Short"], ["medium", "Medium"], ["tall", "Tall"]], inherit: (s) => s.theme.banner_height ?? "medium" },
      { key: "align", label: "Text position", kind: "choice", options: [["left", "Left"], ["center", "Centre"]], inherit: (s) => s.theme.banner_align ?? "left" },
      { key: "shade", label: "Shade over photo", kind: "choice", options: [["dark", "Dark"], ["light", "Light"], ["none", "None"]], inherit: (s) => s.theme.banner_shade ?? "dark", hint: "Used by the Card and Full width layouts." },
    ],
  },
  products: {
    label: "Products", icon: "🛍️", canHide: false,
    about: "Your product list with its heading, filters and sorting. Every home page has one.",
    fields: [
      { key: "intro", label: "Heading style", kind: "choice", options: [["title", "Title"], ["featured", "Featured product"], ["block", "Colour block"], ["statement", "Big statement"]], inherit: (_s, d) => d.sections.intro },
      { key: "card", label: "Product cards", kind: "choice", options: [["standard", "Standard"], ["editorial", "Editorial"], ["bold", "Bold"], ["framed", "Framed"], ["overlay", "Overlay"]], inherit: (_s, d) => d.sections.card },
      { key: "grid", label: "Grid", kind: "choice", options: [["comfortable", "Comfortable"], ["airy", "Airy"], ["dense", "Dense"], ["large", "Large"]], inherit: (_s, d) => d.sections.grid },
    ],
  },
};

/** "Theme: Classic" style label for a choice field's empty value. */
export const inheritLabel = (f: Extract<Field, { kind: "choice" }>, s: MyStore, d: Design) => `Theme default (${name(f.options, f.inherit(s, d)) || "none"})`;
