/**
 * Site editor page documents (mirrors app/schemas/pages.py).
 *
 * A page is an ordered list of sections. Every setting is optional: an empty setting means "use the
 * store's theme", so the default documents draw every store exactly as it looked before the editor.
 */
import type { BannerHeight, BannerLayout, HeaderDisplay, Store } from "./api";
import { SERVER_API } from "./api";
import type { Design } from "./design";

type Opt<T> = T | null | undefined;

export type SectionSettings = {
  announcement: { text?: Opt<string>; tone?: Opt<"brand" | "dark"> };
  header: { style?: Opt<Design["sections"]["header"]>; show?: Opt<HeaderDisplay> };
  main: Record<string, never>;
  footer: { style?: Opt<Design["sections"]["footer"]> };
  banner: {
    image_url?: Opt<string>; title?: Opt<string>; subtitle?: Opt<string>; cta?: Opt<string>;
    layout?: Opt<BannerLayout>; height?: Opt<BannerHeight>; align?: Opt<"left" | "center">; shade?: Opt<"dark" | "light" | "none">;
  };
  products: { intro?: Opt<Design["sections"]["intro"]>; card?: Opt<Design["sections"]["card"]>; grid?: Opt<Design["sections"]["grid"]> };
  rich_text: { heading?: Opt<string>; body?: Opt<string>; button?: Opt<string>; link?: Opt<string>; align?: Opt<"left" | "center">; mobile_align?: Opt<"left" | "center">; tone?: Opt<Tone> };
  image_text: { image_url?: Opt<string>; heading?: Opt<string>; body?: Opt<string>; button?: Opt<string>; link?: Opt<string>; image_side?: Opt<"left" | "right">; tone?: Opt<Tone> };
  gallery: { heading?: Opt<string>; columns?: Opt<"2" | "3" | "4">; mobile_columns?: Opt<"1" | "2">; shape?: Opt<"square" | "portrait" | "landscape"> };
  testimonials: { heading?: Opt<string>; tone?: Opt<Tone> };
  faq: { heading?: Opt<string>; tone?: Opt<Tone> };
  video: { heading?: Opt<string>; url?: Opt<string>; caption?: Opt<string> };
  contact: { heading?: Opt<string>; body?: Opt<string>; phone?: Opt<string>; whatsapp?: Opt<string>; email?: Opt<string>; address?: Opt<string>; hours?: Opt<string>; tone?: Opt<Tone> };
  product_main: { image_side?: Opt<"left" | "right">; back_link?: Opt<"show" | "hide">; description?: Opt<"below" | "beside"> };
  related: { heading?: Opt<string>; count?: Opt<"4" | "8"> };
  collection_header: { align?: Opt<"left" | "center">; tone?: Opt<Tone>; text?: Opt<string> };
};
export type Tone = "plain" | "soft" | "brand";

/** Repeatable items inside a section (gallery images, testimonials, questions). */
export type BlockSettings = {
  image: { image_url?: Opt<string>; caption?: Opt<string>; link?: Opt<string> };
  quote: { quote?: Opt<string>; name?: Opt<string>; detail?: Opt<string> };
  question: { question?: Opt<string>; answer?: Opt<string> };
  link: { label?: Opt<string>; link?: Opt<string> };
};
export type BlockType = keyof BlockSettings;
export type Block<T extends BlockType = BlockType> = { [K in T]: { id: string; type: K; settings?: BlockSettings[K] } }[T];
/** Which item type each section holds, and how many at most (same limits as the server). */
export const BLOCKS: Partial<Record<SectionType, { type: BlockType; max: number }>> = {
  gallery: { type: "image", max: 12 }, testimonials: { type: "quote", max: 12 }, faq: { type: "question", max: 20 },
  header: { type: "link", max: 8 }, footer: { type: "link", max: 12 },
};

/** Menu links with both a label and a link (half-filled ones aren't shown). */
export function menuLinks(s: Section): { id: string; label: string; link: string }[] {
  return (s.blocks ?? []).flatMap((b) => (b.type === "link" && b.settings?.label && b.settings?.link ? [{ id: b.id, label: b.settings.label, link: b.settings.link }] : []));
}
/** A link inside the store gets the store's address prefix; outside links stay as they are. */
export const storeHref = (link: string, prefix: string) => (link.startsWith("/") ? `${prefix}${link}` : link);
export type SectionType = keyof SectionSettings;
export type Section<T extends SectionType = SectionType> = { [K in T]: { id: string; type: K; hidden?: boolean; show_on?: Device | null; settings?: SectionSettings[K]; blocks?: Block[] } }[T];
/** Where a section shows: null = every screen. Phones are below 768px wide. */
export type Device = "desktop" | "mobile";
/** Fixed pages, plus pages the seller adds ("p:about"). */
export type FixedKind = "layout" | "home" | "product" | "collection";
export type PageKind = FixedKind | `p:${string}`;
export const isCustom = (k: string): k is `p:${string}` => k.startsWith("p:");
/** Site-wide look set in the site editor (layout page only). Empty values follow Brand and theme. */
export type PageStyles = { primary?: string | null; tokens?: Partial<Record<keyof import("./design").Tokens, string | number | null>> };
export type PageDoc = { version: number; sections: Section[]; styles?: PageStyles | null; title?: string | null };

const doc = (sections: [string, SectionType][]): PageDoc => ({ version: 1, sections: sections.map(([id, type]) => ({ id, type }) as Section) });
export const DEFAULT_PAGES: Record<FixedKind, PageDoc> = {
  layout: doc([["announcement", "announcement"], ["header", "header"], ["main", "main"], ["footer", "footer"]]),
  home: doc([["banner", "banner"], ["products", "products"]]),
  product: doc([["product", "product_main"]]),
  collection: doc([["heading", "collection_header"], ["products", "products"]]),
};

/** The published page for this store. Any failure falls back to the defaults: a page problem never takes a store down. */
export async function loadPage(kind: FixedKind, ctx: { host: string; slug: string | null }, draft?: string | null): Promise<PageDoc> {
  return (await fetchPage(kind, ctx, draft)) ?? DEFAULT_PAGES[kind];
}

/** A page the seller added, or null when there's no such page (or it isn't published yet). */
export async function loadCustomPage(name: string, ctx: { host: string; slug: string | null }, draft?: string | null): Promise<PageDoc | null> {
  if (!/^[a-z0-9](?:[a-z0-9-]{0,38}[a-z0-9])?$/.test(name)) return null;
  return fetchPage(`p:${name}`, ctx, draft);
}

async function fetchPage(kind: PageKind, ctx: { host: string; slug: string | null }, draft?: string | null): Promise<PageDoc | null> {
  try {
    const headers: Record<string, string> = ctx.slug ? { "X-Store-Slug": ctx.slug } : { "X-Store-Host": ctx.host };
    if (draft) headers["X-Page-Draft"] = draft; // the editor's preview: unpublished changes
    const options = draft ? { headers, cache: "no-store" as const } : { headers, next: { revalidate: 30 } };
    const r = await fetch(`${SERVER_API}/v1/public/pages/${kind}`, options);
    const d = r.ok ? ((await r.json()) as PageDoc) : null;
    return d && Array.isArray(d.sections) ? d : null;
  } catch {
    return null;
  }
}

/** Only the settings that are set: those win over the theme. */
const set = <T extends object>(o: T | undefined) =>
  Object.fromEntries(Object.entries(o ?? {}).filter(([, v]) => v !== null && v !== undefined && v !== "")) as Partial<T>;

/** The design with one section's own choices on top. */
export function designFor(design: Design, s: Section): Design {
  const o = set(s.settings as Record<string, unknown>);
  const sec = { ...design.sections };
  if (s.type === "header" && o.style) sec.header = o.style as Design["sections"]["header"];
  if (s.type === "footer" && o.style) sec.footer = o.style as Design["sections"]["footer"];
  if (s.type === "products") Object.assign(sec, set({ intro: o.intro, card: o.card, grid: o.grid }) as Partial<Design["sections"]>);
  return { ...design, sections: sec };
}

/** The store with one section's own choices on top (header display, banner content). */
export function storeFor(store: Store, s: Section): Store {
  if (s.type === "header") {
    const o = set(s.settings);
    return o.show ? { ...store, theme: { ...store.theme, header: o.show } } : store;
  }
  if (s.type === "banner") {
    const o = set(s.settings);
    return {
      ...store,
      theme: {
        ...store.theme,
        ...(o.image_url && { banner_url: o.image_url }), ...(o.title && { banner_title: o.title }),
        ...(o.subtitle && { banner_subtitle: o.subtitle }), ...(o.cta && { banner_cta: o.cta }),
        ...(o.layout && { banner_layout: o.layout }), ...(o.height && { banner_height: o.height }),
        ...(o.align && { banner_align: o.align }), ...(o.shade && { banner_shade: o.shade }),
      },
    };
  }
  return store;
}

/** YouTube or Vimeo link → privacy-friendly embed address, or null. Same patterns the server accepts. */
export function videoEmbed(url?: string | null): string | null {
  if (!url) return null;
  const yt = url.match(/^https:\/\/(?:www\.|m\.)?(?:youtube\.com\/(?:watch\?v=|shorts\/|embed\/)|youtu\.be\/)([\w-]{11})/);
  if (yt) return `https://www.youtube-nocookie.com/embed/${yt[1]}?rel=0`;
  const vm = url.match(/^https:\/\/(?:www\.)?vimeo\.com\/(\d{6,12})/);
  if (vm) return `https://player.vimeo.com/video/${vm[1]}?dnt=1`;
  return null;
}
