/**
 * Storefront design system.
 *
 * A storefront's look is built from two layers:
 *   - tokens: small visual settings (fonts, colours, corners, control shape)
 *   - sections: which design each part of the page uses (header, intro, product card, grid)
 * A template is a named, tested combination of both. The owner picks a template and
 * may override single values on top of it (theme.design); everything else follows the
 * template, so improving a template improves every store that uses it.
 *
 * Shared by server and client code: keep this file free of React and "use client".
 */

/* ------------------------------------------------------------------ tokens */
export type HeadingFont = "display" | "serif";
/** Outline of large blocks such as the homepage banner. */
export type Frame = "soft" | "sharp" | "outlined";
/** Shape of small controls such as filter chips. */
export type Controls = "pill" | "boxed";
/** Background of the announcement bar above the header. */
export type Announce = "brand" | "dark";

export type Tokens = {
  headingFont: HeadingFont;
  page: string; // page background colour
  radius: number; // base corner radius in px, used by cart, checkout and buttons (--r)
  frame: Frame;
  controls: Controls;
  announce: Announce;
};

/* ---------------------------------------------------------------- sections */
export type HeaderVariant = "classic" | "centered" | "bar";
/** What sits above the product grid on the homepage. */
export type IntroVariant = "title" | "featured" | "block";
export type CardVariant = "standard" | "editorial" | "bold";
export type GridVariant = "comfortable" | "airy" | "dense";

export type Sections = { header: HeaderVariant; intro: IntroVariant; card: CardVariant; grid: GridVariant };

export type Design = { tokens: Tokens; sections: Sections };

/** Every allowed value, for validation and for the customisation controls later on. */
export const OPTIONS = {
  headingFont: ["display", "serif"],
  frame: ["soft", "sharp", "outlined"],
  controls: ["pill", "boxed"],
  announce: ["brand", "dark"],
  header: ["classic", "centered", "bar"],
  intro: ["title", "featured", "block"],
  card: ["standard", "editorial", "bold"],
  grid: ["comfortable", "airy", "dense"],
} as const;

/* --------------------------------------------------------------- templates */
type TemplateDef = { name: string; blurb: string; design: Design };

export const TEMPLATES = {
  market: {
    name: "Market",
    blurb: "Clean grid. Fits any catalogue.",
    design: {
      tokens: { headingFont: "display", page: "#ffffff", radius: 12, frame: "soft", controls: "pill", announce: "brand" },
      sections: { header: "classic", intro: "title", card: "standard", grid: "comfortable" },
    },
  },
  boutique: {
    name: "Boutique",
    blurb: "Airy and editorial. Strong product photos.",
    design: {
      tokens: { headingFont: "serif", page: "#fbfaf8", radius: 0, frame: "sharp", controls: "pill", announce: "brand" },
      sections: { header: "centered", intro: "featured", card: "editorial", grid: "airy" },
    },
  },
  bazaar: {
    name: "Bazaar",
    blurb: "Bold and dense. Many products.",
    design: {
      tokens: { headingFont: "display", page: "#f6f7fb", radius: 6, frame: "outlined", controls: "boxed", announce: "dark" },
      sections: { header: "bar", intro: "block", card: "bold", grid: "dense" },
    },
  },
} satisfies Record<string, TemplateDef>;

export type TemplateId = keyof typeof TEMPLATES;
export const DEFAULT_TEMPLATE: TemplateId = "market";

export function isTemplate(id: unknown): id is TemplateId {
  return typeof id === "string" && Object.prototype.hasOwnProperty.call(TEMPLATES, id);
}

/** Owner's changes on top of a template; only what they changed is stored. */
export type DesignOverrides = { tokens?: Partial<Tokens>; sections?: Partial<Sections> };

/** The design a store actually renders with: its template, plus any overrides. Unknown templates fall back to the default. */
export function resolveDesign(theme: { template?: string; design?: DesignOverrides | null }): Design {
  const base = TEMPLATES[isTemplate(theme.template) ? theme.template : DEFAULT_TEMPLATE].design;
  const o = theme.design ?? {};
  return { tokens: { ...base.tokens, ...o.tokens }, sections: { ...base.sections, ...o.sections } };
}

/* ------------------------------------------------------------- class helpers */
/** Font family class for headings, per the heading font token. */
export const headingFont = (t: Tokens) => (t.headingFont === "serif" ? "font-[family-name:var(--font-serif-face)]" : "font-display");
