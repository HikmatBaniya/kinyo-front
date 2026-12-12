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
};
export type SectionType = keyof SectionSettings;
export type Section<T extends SectionType = SectionType> = { [K in T]: { id: string; type: K; hidden?: boolean; settings?: SectionSettings[K] } }[T];
export type PageKind = "layout" | "home";
export type PageDoc = { version: number; sections: Section[] };

const doc = (sections: [string, SectionType][]): PageDoc => ({ version: 1, sections: sections.map(([id, type]) => ({ id, type }) as Section) });
export const DEFAULT_PAGES: Record<PageKind, PageDoc> = {
  layout: doc([["announcement", "announcement"], ["header", "header"], ["main", "main"], ["footer", "footer"]]),
  home: doc([["banner", "banner"], ["products", "products"]]),
};

/** The published page for this store. Any failure falls back to the defaults: a page problem never takes a store down. */
export async function loadPage(kind: PageKind, ctx: { host: string; slug: string | null }, draft?: string | null): Promise<PageDoc> {
  try {
    const headers: Record<string, string> = ctx.slug ? { "X-Store-Slug": ctx.slug } : { "X-Store-Host": ctx.host };
    if (draft) headers["X-Page-Draft"] = draft; // the editor's preview: unpublished changes
    const r = await fetch(`${SERVER_API}/v1/public/pages/${kind}`, { headers, cache: "no-store" });
    const d = r.ok ? ((await r.json()) as PageDoc) : null;
    return d && Array.isArray(d.sections) ? d : DEFAULT_PAGES[kind];
  } catch {
    return DEFAULT_PAGES[kind];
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
