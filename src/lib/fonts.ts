/** Storefront font selection uses local system stacks and never needs a network font fetch. */
import type { Design } from "./design";

/** Variable classes for the fonts one design uses. */
export const designFontClasses = (d: Design) => { void d; return ""; };

/** Every extra font, for pages that preview many templates at once (the template picker). */
export const allFontClasses = "";
