/**
 * What the editor shows for each section type: its name, what it does, and its settings.
 * Every field can be left empty, which means "use the store's theme" (Brand and theme).
 * Keep in step with app/schemas/pages.py: the server refuses anything not listed there.
 */
import type { MyStore } from "@/lib/api";
import type { Design } from "@/lib/design";
import { isCustom } from "@/lib/pages";
import type { BlockType, FixedKind, PageDoc, PageKind, Section, SectionType } from "@/lib/pages";

export type Field =
  | { key: string; label: string; kind: "text"; max: number; multiline?: boolean; inherit?: (s: MyStore) => string; hint?: string; placeholder?: string }
  | { key: string; label: string; kind: "link"; hint?: string }
  | { key: string; label: string; kind: "video"; hint?: string }
  | { key: string; label: string; kind: "choice"; options: [string, string][]; inherit?: (s: MyStore, d: Design) => string | undefined; default?: string; empty?: string; hint?: string }
  | { key: string; label: string; kind: "image"; inherit?: (s: MyStore) => string | null | undefined };

export type SectionDef = { label: string; about: string; icon: string; canHide: boolean; fields: Field[] };

const ALIGN: [string, string][] = [["left", "Left"], ["center", "Centre"]];
const TONES: [string, string][] = [["plain", "Page colour"], ["soft", "Light tint"], ["brand", "Brand colour"]];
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
  product_main: {
    label: "Product details", icon: "🛍", canHide: false,
    about: "The product itself: photos, name, price, options and Add to cart. Every product page has it.",
    fields: [
      { key: "image_side", label: "Photos on the", kind: "choice", options: [["left", "Left"], ["right", "Right"]], default: "left" },
      { key: "description", label: "Description", kind: "choice", options: [["beside", "Beside the price"], ["below", "Below, full width"]], default: "beside" },
      { key: "back_link", label: "\u2039 All products link", kind: "choice", options: [["show", "Show"], ["hide", "Hide"]], default: "show" },
    ],
  },
  related: {
    label: "More products", icon: "🧺", canHide: true,
    about: "Other products from the same category (or your newest ones), under the product.",
    fields: [
      { key: "heading", label: "Heading", kind: "text", max: 120, placeholder: "You may also like" },
      { key: "count", label: "How many", kind: "choice", options: [["4", "4"], ["8", "8"]], default: "4" },
    ],
  },
  collection_header: {
    label: "Category heading", icon: "🏷", canHide: true,
    about: "The category's name and number of items, at the top of every category page.",
    fields: [
      { key: "text", label: "Text under the name", kind: "text", max: 600, multiline: true, hint: "Shown on every category page." },
      { key: "align", label: "Alignment", kind: "choice", options: ALIGN, default: "left" },
      { key: "tone", label: "Background", kind: "choice", options: TONES, default: "plain" },
    ],
  },
  rich_text: {
    label: "Text", icon: "📝", canHide: true,
    about: "A heading and a few paragraphs: your story, a promise, delivery details.",
    fields: [
      { key: "heading", label: "Heading", kind: "text", max: 120 },
      { key: "body", label: "Text", kind: "text", max: 3000, multiline: true, hint: "Leave a blank line between paragraphs." },
      { key: "button", label: "Button text", kind: "text", max: 30, hint: "Shown only with a link." },
      { key: "link", label: "Button link", kind: "link" },
      { key: "align", label: "Alignment", kind: "choice", options: ALIGN, default: "left" },
      { key: "mobile_align", label: "Alignment on phones", kind: "choice", options: ALIGN, empty: "Same as above" },
      { key: "tone", label: "Background", kind: "choice", options: TONES, default: "plain" },
    ],
  },
  image_text: {
    label: "Image with text", icon: "🪟", canHide: true,
    about: "A photo beside a heading and text. Good for how things are made or who you are.",
    fields: [
      { key: "image_url", label: "Image", kind: "image" },
      { key: "heading", label: "Heading", kind: "text", max: 120 },
      { key: "body", label: "Text", kind: "text", max: 2000, multiline: true },
      { key: "button", label: "Button text", kind: "text", max: 30, hint: "Shown only with a link." },
      { key: "link", label: "Button link", kind: "link" },
      { key: "image_side", label: "Image on the", kind: "choice", options: [["left", "Left"], ["right", "Right"]], default: "left" },
      { key: "tone", label: "Background", kind: "choice", options: TONES, default: "plain" },
    ],
  },
  gallery: {
    label: "Gallery", icon: "🖼", canHide: true,
    about: "A grid of photos, each with an optional caption and link.",
    fields: [
      { key: "heading", label: "Heading", kind: "text", max: 120 },
      { key: "columns", label: "Columns", kind: "choice", options: [["2", "2"], ["3", "3"], ["4", "4"]], default: "3" },
      { key: "mobile_columns", label: "Columns on phones", kind: "choice", options: [["1", "1"], ["2", "2"]], default: "2" },
      { key: "shape", label: "Photo shape", kind: "choice", options: [["square", "Square"], ["portrait", "Portrait"], ["landscape", "Landscape"]], default: "square" },
    ],
  },
  testimonials: {
    label: "Testimonials", icon: "💬", canHide: true,
    about: "What customers say about you, in their words.",
    fields: [
      { key: "heading", label: "Heading", kind: "text", max: 120 },
      { key: "tone", label: "Background", kind: "choice", options: TONES, default: "plain" },
    ],
  },
  faq: {
    label: "Questions", icon: "❓", canHide: true,
    about: "Frequently asked questions that open and close: delivery, payment, returns.",
    fields: [
      { key: "heading", label: "Heading", kind: "text", max: 120 },
      { key: "tone", label: "Background", kind: "choice", options: TONES, default: "plain" },
    ],
  },
  video: {
    label: "Video", icon: "▶️", canHide: true,
    about: "A YouTube or Vimeo video, played on your page.",
    fields: [
      { key: "heading", label: "Heading", kind: "text", max: 120 },
      { key: "url", label: "Video link", kind: "video", hint: "Paste a YouTube or Vimeo link." },
      { key: "caption", label: "Caption", kind: "text", max: 300 },
    ],
  },
  contact: {
    label: "Contact", icon: "📞", canHide: true,
    about: "Phone, WhatsApp and email buttons, with your address and opening hours.",
    fields: [
      { key: "heading", label: "Heading", kind: "text", max: 120 },
      { key: "body", label: "Text", kind: "text", max: 600, multiline: true },
      { key: "phone", label: "Phone", kind: "text", max: 20, placeholder: "+977 98XXXXXXXX" },
      { key: "whatsapp", label: "WhatsApp number", kind: "text", max: 20, placeholder: "+977 98XXXXXXXX", hint: "With the country code." },
      { key: "email", label: "Email", kind: "text", max: 120, placeholder: "you@example.com" },
      { key: "address", label: "Address", kind: "text", max: 300, multiline: true },
      { key: "hours", label: "Opening hours", kind: "text", max: 200, multiline: true, placeholder: "Sun–Fri, 10am–7pm" },
      { key: "tone", label: "Background", kind: "choice", options: TONES, default: "soft" },
    ],
  },
};

/** Fields of the repeatable items inside gallery, testimonials and questions. */
export const BLOCK_DEFS: Record<BlockType, { label: string; title: (b: Record<string, unknown>) => string; fields: Field[] }> = {
  image: { label: "Photo", title: (b) => String(b.caption || "Photo"), fields: [
    { key: "image_url", label: "Image", kind: "image" },
    { key: "caption", label: "Caption", kind: "text", max: 120 },
    { key: "link", label: "Link", kind: "link" },
  ] },
  quote: { label: "Testimonial", title: (b) => String(b.name || b.quote || "Testimonial"), fields: [
    { key: "quote", label: "What they said", kind: "text", max: 600, multiline: true },
    { key: "name", label: "Name", kind: "text", max: 80 },
    { key: "detail", label: "Detail", kind: "text", max: 80, placeholder: "Kathmandu, or what they bought" },
  ] },
  link: { label: "Link", title: (b) => String(b.label || "Link"), fields: [
    { key: "label", label: "Label", kind: "text", max: 40, placeholder: "About us" },
    { key: "link", label: "Goes to", kind: "link" },
  ] },
  question: { label: "Question", title: (b) => String(b.question || "Question"), fields: [
    { key: "question", label: "Question", kind: "text", max: 200 },
    { key: "answer", label: "Answer", kind: "text", max: 1500, multiline: true },
  ] },
};

/** What a new section starts with, so it shows something right away. Everything can be edited or cleared. */
export const STARTER: Partial<Record<SectionType, { settings?: Record<string, unknown>; blocks?: { type: BlockType; settings: Record<string, unknown> }[] }>> = {
  rich_text: { settings: { heading: "About our shop", body: "Tell customers who you are, what you make and why they'll love it." } },
  image_text: { settings: { heading: "Made with care", body: "Show a photo of your workshop, your team or your best product, and tell its story." } },
  gallery: { settings: { heading: "Gallery" } },
  testimonials: { settings: { heading: "What customers say" }, blocks: [
    { type: "quote", settings: { quote: "Lovely quality and fast delivery. I'll order again.", name: "A happy customer", detail: "Kathmandu" } },
  ] },
  faq: { settings: { heading: "Questions" }, blocks: [
    { type: "question", settings: { question: "How do I pay?", answer: "Pay with cash when your order arrives." } },
    { type: "question", settings: { question: "How long does delivery take?", answer: "Usually 1 to 3 days inside the valley." } },
  ] },
  video: { settings: { heading: "Watch" } },
  contact: { settings: { heading: "Get in touch", body: "Questions about an order or a product? We're happy to help." } },
};

/** Label for a choice field's empty value: the theme's choice, or the section's own default. */
export const inheritLabel = (f: Extract<Field, { kind: "choice" }>, s: MyStore, d: Design) =>
  f.empty ? f.empty : f.inherit ? `Theme default (${name(f.options, f.inherit(s, d)) || "none"})` : `Default (${name(f.options, f.default) || "none"})`;

/* ---------------- page rules (same as KINDS in app/schemas/pages.py) ---------------- */

export const MAX_SECTIONS = 40;
const CONTENT: SectionType[] = ["rich_text", "image_text", "gallery", "testimonials", "faq", "video", "contact"];
type Rules = { allowed: SectionType[]; once: SectionType[]; required: SectionType[] };
/** Same rules as the server (KINDS in app/schemas/pages.py). */
const RULES: Record<FixedKind | "page", Rules> = {
  layout: { allowed: ["announcement", "header", "footer", "main"], once: ["main", "header", "footer"], required: ["main"] },
  home: { allowed: ["banner", "products", ...CONTENT], once: ["products"], required: ["products"] },
  product: { allowed: ["product_main", "related", ...CONTENT], once: ["product_main", "related"], required: ["product_main"] },
  collection: { allowed: ["collection_header", "products", "banner", ...CONTENT], once: ["collection_header", "products"], required: ["products"] },
  page: { allowed: ["banner", ...CONTENT], once: [], required: [] },
};
export const rulesFor = (kind: PageKind): Rules => RULES[isCustom(kind) ? "page" : kind];
/** What the Add section menu offers on each page, in menu order. */
export const bodyTypes = (kind: PageKind): SectionType[] =>
  [...CONTENT, ...rulesFor(kind).allowed.filter((t) => !CONTENT.includes(t))].filter((t) => rulesFor(kind).allowed.includes(t));


/** Why `type` can't be added to this page, or null if it can. */
export function cannotAdd(kind: PageKind, type: SectionType, doc: PageDoc): string | null {
  const r = rulesFor(kind);
  if (!r.allowed.includes(type)) return "Not on this page";
  if (r.once.includes(type) && doc.sections.some((s) => s.type === type)) return "Already on the page";
  if (doc.sections.length >= MAX_SECTIONS) return `A page can have up to ${MAX_SECTIONS} sections`;
  return null;
}
export const canRemove = (kind: PageKind, s: Section) => !rulesFor(kind).required.includes(s.type);
export const canDuplicate = (kind: PageKind, s: Section, doc: PageDoc) => !cannotAdd(kind, s.type, doc);

/** A fresh id that matches the server's pattern ^[a-z0-9_-]{1,24}$ and isn't used yet. */
export function newId(type: SectionType, doc: PageDoc): string {
  const used = new Set(doc.sections.map((s) => s.id));
  for (;;) {
    const id = `${type.slice(0, 12)}-${Math.random().toString(36).slice(2, 7)}`;
    if (!used.has(id)) return id;
  }
}

/** Which page a new section of this type goes on, for each group of the list. */
/** The three groups in the section list: top and bottom of every page (layout), and the page itself. */
export type Group = "top" | "body" | "bottom";

