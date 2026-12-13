/**
 * Storefront design system.
 *
 * A storefront's look is built from two layers:
 *   - tokens: small visual settings (fonts, colours, corners, image shape, buttons)
 *   - sections: which design each part of the page uses (header, intro, product card, grid, footer)
 * A template is a named, tested combination of both. The owner picks a template and
 * may override single values on top of it (theme.design); everything else follows the
 * template, so improving a template improves every store that uses it.
 *
 * Shared by server and client code: keep this file free of React, next/font and "use client".
 * Keep the option lists in step with kinyo-backend/app/schemas (DesignTokens, DesignSections, TEMPLATES).
 */

/* ------------------------------------------------------------------ tokens */
/** Font families. Heading and body each pick one. */
export type Font = "display" | "sans" | "serif" | "elegant" | "classic" | "grotesk" | "rounded" | "condensed" | "mono";
/** Light pages with dark text, or dark pages with light text. */
export type Scheme = "light" | "dark";
/** Outline of large blocks such as the homepage banner. */
export type Frame = "soft" | "sharp" | "outlined";
/** Shape of small controls such as filter chips. */
export type Controls = "pill" | "boxed";
/** Background of the announcement bar above the header. */
export type Announce = "brand" | "dark";
/** Shape of product photos in the grid. */
export type ImageShape = "portrait" | "tall" | "square" | "landscape";
/** Corners of main buttons (add to cart, checkout). */
export type ButtonShape = "rounded" | "pill" | "square";

export type Tokens = {
  headingFont: Font;
  bodyFont: Font;
  scheme: Scheme;
  page: string; // page background colour
  accent: string; // badges, price tags, cart count
  radius: number; // base corner radius in px for panels and inputs (--r)
  frame: Frame;
  controls: Controls;
  announce: Announce;
  image: ImageShape;
  button: ButtonShape;
};

/* ---------------------------------------------------------------- sections */
export type HeaderVariant = "classic" | "centered" | "bar" | "minimal";
/** What sits above the product grid on the homepage. */
export type IntroVariant = "title" | "featured" | "block" | "statement";
export type CardVariant = "standard" | "editorial" | "bold" | "framed" | "overlay";
export type GridVariant = "comfortable" | "airy" | "dense" | "large";
export type FooterVariant = "simple" | "brand";

export type Sections = { header: HeaderVariant; intro: IntroVariant; card: CardVariant; grid: GridVariant; footer: FooterVariant };

export type Design = { tokens: Tokens; sections: Sections };

/** Every allowed value, for validation and for the customisation controls. */
export const OPTIONS = {
  font: ["display", "sans", "serif", "elegant", "classic", "grotesk", "rounded", "condensed", "mono"],
  scheme: ["light", "dark"],
  frame: ["soft", "sharp", "outlined"],
  controls: ["pill", "boxed"],
  announce: ["brand", "dark"],
  image: ["portrait", "tall", "square", "landscape"],
  button: ["rounded", "pill", "square"],
  header: ["classic", "centered", "bar", "minimal"],
  intro: ["title", "featured", "block", "statement"],
  card: ["standard", "editorial", "bold", "framed", "overlay"],
  grid: ["comfortable", "airy", "dense", "large"],
  footer: ["simple", "brand"],
} as const;

/* ------------------------------------------------------------------- fonts */
/** Local font stacks keep builds independent of Google Fonts availability. */
export const FONT_STACK: Record<Font, string> = {
  display: "'Arial Rounded MT Bold', 'Trebuchet MS', system-ui, sans-serif",
  sans: "'Segoe UI', Arial, system-ui, sans-serif",
  serif: "Georgia, 'Times New Roman', serif",
  elegant: "'Palatino Linotype', 'Book Antiqua', Georgia, serif",
  classic: "Georgia, 'Times New Roman', serif",
  grotesk: "'Segoe UI', Arial, system-ui, sans-serif",
  rounded: "'Trebuchet MS', 'Segoe UI', sans-serif",
  condensed: "'Arial Narrow', Impact, sans-serif",
  mono: "'Cascadia Code', Consolas, ui-monospace, monospace",
};
export const FONT_LABEL: Record<Font, string> = {
  display: "Bricolage", sans: "Hanken", serif: "Fraunces", elegant: "Cormorant", classic: "Playfair",
  grotesk: "Space Grotesk", rounded: "Nunito", condensed: "Oswald", mono: "JetBrains Mono",
};
/** Serif faces look best at lighter weights for large text. */
export const isSerif = (f: Font) => f === "serif" || f === "elegant" || f === "classic";

/* --------------------------------------------------------------- templates */
export type Group = "fashion" | "food" | "crafts" | "tech" | "beauty" | "general";
export const GROUPS: Record<Group, string> = {
  fashion: "Fashion and lifestyle", food: "Food and grocery", crafts: "Crafts and local",
  tech: "Electronics and tech", beauty: "Beauty and wellness", general: "General and minimal",
};

type TemplateDef = { name: string; blurb: string; group: Group; design: Design };

/** Shared defaults; each template states only what makes it different. */
const BASE: Design = {
  tokens: { headingFont: "display", bodyFont: "sans", scheme: "light", page: "#ffffff", accent: "#f2a900", radius: 12, frame: "soft", controls: "pill", announce: "brand", image: "portrait", button: "rounded" },
  sections: { header: "classic", intro: "title", card: "standard", grid: "comfortable", footer: "simple" },
};
const t = (name: string, blurb: string, group: Group, tokens: Partial<Tokens>, sections: Partial<Sections>): TemplateDef =>
  ({ name, blurb, group, design: { tokens: { ...BASE.tokens, ...tokens }, sections: { ...BASE.sections, ...sections } } });

export const TEMPLATES = {
  // The original three. They must keep rendering exactly as they always have.
  market: t("Market", "Clean grid. Fits any catalogue.", "general", {}, {}),
  boutique: t("Boutique", "Airy and editorial. Strong product photos.", "general",
    { headingFont: "serif", page: "#fbfaf8", radius: 0, frame: "sharp", image: "tall" },
    { header: "centered", intro: "featured", card: "editorial", grid: "airy" }),
  bazaar: t("Bazaar", "Bold and dense. Deals first.", "food",
    { page: "#f6f7fb", radius: 6, frame: "outlined", controls: "boxed", announce: "dark", image: "square" },
    { header: "bar", intro: "block", card: "bold", grid: "dense" }),

  // Fashion and lifestyle
  atelier: t("Atelier", "Quiet luxury. Big photos, fine serif type.", "fashion",
    { headingFont: "elegant", page: "#f7f4ef", radius: 0, frame: "sharp", announce: "dark", image: "tall", button: "square" },
    { header: "centered", intro: "statement", card: "editorial", grid: "airy" }),
  thread: t("Thread", "Streetwear. Dark, loud and confident.", "fashion",
    { headingFont: "condensed", bodyFont: "grotesk", scheme: "dark", page: "#0c0c0e", accent: "#d7ff3a", radius: 0, frame: "sharp", controls: "boxed", image: "portrait", button: "square" },
    { header: "minimal", intro: "block", card: "overlay", grid: "comfortable", footer: "brand" }),
  bloom: t("Bloom", "Soft and friendly. Rounded shapes, pastel page.", "fashion",
    { headingFont: "rounded", bodyFont: "rounded", page: "#fff7f9", accent: "#ff8fab", radius: 20, image: "square", button: "pill" },
    { header: "centered", intro: "statement", card: "framed", grid: "comfortable" }),

  // Food and grocery
  harvest: t("Harvest", "Fresh market. Bright, rounded and quick to shop.", "food",
    { headingFont: "rounded", page: "#f6faf3", accent: "#ffb703", radius: 14, image: "square", button: "pill" },
    { intro: "block", card: "framed", grid: "dense", footer: "brand" }),
  spice: t("Spice", "Warm and earthy. Made for kitchens and cafés.", "food",
    { headingFont: "classic", page: "#fbf5ec", accent: "#e07a2e", radius: 8, controls: "boxed", announce: "dark" },
    { intro: "featured", card: "standard", footer: "brand" }),

  // Crafts and local
  himal: t("Himal", "Heritage feel. Framed products, warm paper tones.", "crafts",
    { headingFont: "classic", page: "#f5efe6", accent: "#c8553d", radius: 4, frame: "outlined", controls: "boxed", announce: "dark", image: "tall" },
    { header: "centered", intro: "block", card: "framed", footer: "brand" }),
  kiln: t("Kiln", "Handmade and minimal. Lots of calm space.", "crafts",
    { headingFont: "elegant", page: "#f3efe9", radius: 2, frame: "sharp", image: "square", button: "square" },
    { header: "minimal", intro: "statement", card: "editorial", grid: "airy" }),

  // Electronics and tech
  circuit: t("Circuit", "Dark and techy. Specs and prices up front.", "tech",
    { headingFont: "grotesk", bodyFont: "grotesk", scheme: "dark", page: "#0b0f17", accent: "#22d3ee", radius: 10, controls: "boxed", image: "square" },
    { card: "framed" }),
  grid: t("Grid", "Clean and precise. Many products at a glance.", "tech",
    { headingFont: "grotesk", radius: 4, frame: "sharp", controls: "boxed", image: "square", button: "square" },
    { card: "framed", grid: "dense" }),

  // Beauty and wellness
  glow: t("Glow", "Soft luxury. Gentle colours and elegant type.", "beauty",
    { headingFont: "elegant", page: "#fdf8f4", accent: "#e8a598", radius: 16, image: "tall", button: "pill" },
    { header: "centered", intro: "featured", grid: "airy", footer: "brand" }),
  pure: t("Pure", "Clinical and calm. White space, large photos.", "beauty",
    { headingFont: "grotesk", radius: 0, frame: "sharp", image: "square", button: "square" },
    { header: "minimal", intro: "statement", grid: "large" }),

  // General and minimal
  mono: t("Mono", "Black and white. Typewriter type, sharp lines.", "general",
    { headingFont: "mono", bodyFont: "mono", accent: "#14183a", radius: 0, frame: "outlined", controls: "boxed", announce: "dark", image: "square", button: "square" },
    { header: "minimal", card: "framed" }),
  pop: t("Pop", "Bright and playful. Chunky outlines, big buttons.", "general",
    { headingFont: "rounded", page: "#fffbea", accent: "#ff5c8a", radius: 18, frame: "outlined", announce: "brand", image: "square", button: "pill" },
    { header: "bar", intro: "block", card: "bold", grid: "dense", footer: "brand" }),
} satisfies Record<string, TemplateDef>;

export type TemplateId = keyof typeof TEMPLATES;
export const DEFAULT_TEMPLATE: TemplateId = "market";
export const TEMPLATE_IDS = Object.keys(TEMPLATES) as TemplateId[];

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

/* ------------------------------------------------------------------ colour */
function rgb(hex: string): [number, number, number] | null {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return null;
  const n = parseInt(m[1], 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
function luminance(hex: string) {
  const c = rgb(hex);
  if (!c) return 0;
  const [r, g, b] = c.map((v) => { const s = v / 255; return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
/** WCAG contrast ratio between two hex colours, 1 to 21. */
export function contrast(a: string, b: string) {
  const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
}
const DARK_TEXT = "#14183a";
const LIGHT_TEXT = "#f2f3f8";
/** Text colour that reads on the given background. */
export const readableOn = (bg: string) => (contrast(bg, "#ffffff") >= 3 ? "#ffffff" : DARK_TEXT);

/** Ink scale for dark pages: the light scale turned upside down. */
const DARK_INK: Record<string, string> = {
  950: "#f7f7fa", 900: LIGHT_TEXT, 800: "#e4e6f0", 700: "#cfd2e2", 600: "#aeb2c8", 500: "#8d91aa",
  400: "#6e728a", 300: "#4a4e63", 200: "#33374a", 100: "#232636", 50: "#181a26",
};

/**
 * Brand colour for text on the page. When it would be hard to read (under 4.5:1), it is moved
 * towards the page's text colour in small steps, so it stays recognisably the brand's hue.
 */
function brandInk(brand: string, page: string, pageText: string, min = 4.5) {
  for (let step = 0; step <= 10; step++) {
    const c = mix(brand, pageText, step / 10);
    if (contrast(c, page) >= min) return c;
  }
  return pageText;
}

/** CSS variables a storefront wrapper sets. Every storefront component reads its colours, corners and fonts from these. */
export function designVars(d: Design, brandColour: string): Record<string, string> {
  const k = d.tokens;
  const brand = rgb(brandColour) ? brandColour : DARK_TEXT;
  const dark = k.scheme === "dark";
  const pageText = dark ? LIGHT_TEXT : DARK_TEXT;
  const v: Record<string, string> = {
    "--brand": brand,
    // On dark pages a dark brand colour lifted just to 4.5:1 reads as dull grey next to white text, so aim higher there.
    "--brand-ink": brandInk(brand, k.page, pageText, dark ? 10 : 4.5),
    "--on-brand": readableOn(brand),
    "--accent": k.accent,
    "--on-accent": readableOn(k.accent),
    "--r": `${k.radius}px`,
    "--btn-r": k.button === "pill" ? "999px" : k.button === "square" ? "0px" : `${k.radius}px`,
    "--sf-head": FONT_STACK[k.headingFont],
    "--sf-body": FONT_STACK[k.bodyFont],
    "--sf-page": k.page,
  };
  if (dark) {
    v["--color-surface"] = mix(k.page, "#ffffff", 0.06); // a step lighter than the page
    for (const [step, c] of Object.entries(DARK_INK)) v[`--color-ink-${step}`] = c;
    // Status colours: light text on deep tints, so notices stay readable on dark pages.
    Object.assign(v, {
      "--color-leaf-600": "#4ade80", "--color-leaf-100": "#10301f",
      "--color-magenta-600": "#f472b6", "--color-magenta-100": "#3a1024",
      "--color-marigold-600": "#fbbf24", "--color-marigold-100": "#3a2c05",
    });
  }
  return v;
}

/** Blend two hex colours; amount is the share of b. */
function mix(a: string, b: string, amount: number) {
  const x = rgb(a), y = rgb(b);
  if (!x || !y) return a;
  return "#" + x.map((c, i) => Math.round(c + (y[i] - c) * amount).toString(16).padStart(2, "0")).join("");
}

/* ------------------------------------------------------------- class helpers */
/** Class for headings. Inside .sf, globals.css maps .font-display to the template's heading font. */
export const headingFont = () => "font-display";
/** Weight that suits the heading font at large sizes. */
export const headingWeight = (t: Tokens) => (isSerif(t.headingFont) ? "font-semibold tracking-tight" : "font-extrabold");

export const IMAGE: Record<ImageShape, string> = { portrait: "aspect-[4/5]", tall: "aspect-[3/4]", square: "aspect-square", landscape: "aspect-[4/3]" };
