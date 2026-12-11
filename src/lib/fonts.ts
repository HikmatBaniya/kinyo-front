/**
 * Extra storefront typefaces. Bricolage, Hanken and Fraunces come from the root layout.
 * preload is off and only the faces a store's design uses get their variable class,
 * so a store downloads just its own fonts.
 */
import { Cormorant_Garamond, JetBrains_Mono, Nunito, Oswald, Playfair_Display, Space_Grotesk } from "next/font/google";
import type { Design, Font } from "./design";

const elegant = Cormorant_Garamond({ subsets: ["latin"], weight: ["400", "500", "600", "700"], variable: "--font-elegant", preload: false, display: "swap" });
const classic = Playfair_Display({ subsets: ["latin"], variable: "--font-classic", preload: false, display: "swap" });
const grotesk = Space_Grotesk({ subsets: ["latin"], variable: "--font-grotesk", preload: false, display: "swap" });
const rounded = Nunito({ subsets: ["latin"], variable: "--font-rounded", preload: false, display: "swap" });
const condensed = Oswald({ subsets: ["latin"], variable: "--font-condensed", preload: false, display: "swap" });
const mono = JetBrains_Mono({ subsets: ["latin"], variable: "--font-mono-face", preload: false, display: "swap" });

const EXTRA: Partial<Record<Font, string>> = {
  elegant: elegant.variable, classic: classic.variable, grotesk: grotesk.variable,
  rounded: rounded.variable, condensed: condensed.variable, mono: mono.variable,
};

/** Variable classes for the fonts one design uses. */
export const designFontClasses = (d: Design) => [...new Set([d.tokens.headingFont, d.tokens.bodyFont])].map((f) => EXTRA[f] ?? "").join(" ");

/** Every extra font, for pages that preview many templates at once (the template picker). */
export const allFontClasses = Object.values(EXTRA).join(" ");
