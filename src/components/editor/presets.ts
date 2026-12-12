/**
 * Ready-made page layouts. Applying one replaces a page's sections with a starting point the seller then
 * edits. The page's own content (the product list, the product details) is never replaced: a preset only
 * says where it sits among the other sections.
 */
import type { BlockType, PageDoc, PageKind, Section, SectionType } from "@/lib/pages";
import { isCustom } from "@/lib/pages";
import { newId } from "./schema";

type Item = { type: BlockType; settings: Record<string, unknown> };
export type PresetSection = { type: SectionType; settings?: Record<string, unknown>; blocks?: Item[] };
export type Preset = { id: string; name: string; about: string; sections: PresetSection[] };

/** Sections that are the page itself: a preset keeps the seller's existing one (and its settings). */
const KEEP: SectionType[] = ["products", "product_main"];

const q = (question: string, answer: string): Item => ({ type: "question", settings: { question, answer } });
const quote = (text: string, name: string, detail: string): Item => ({ type: "quote", settings: { quote: text, name, detail } });
const DELIVERY: Item[] = [
  q("How long does delivery take?", "Usually 1 to 3 days inside the valley, and 3 to 7 days outside it."),
  q("How do I pay?", "Pay with cash when your order arrives. There is nothing to pay online."),
  q("Can I return something?", "Yes. If it isn't right, tell us within 3 days and we will arrange an exchange or refund."),
];

export const PRESETS: Record<"home" | "product" | "collection" | "page", Preset[]> = {
  home: [
    { id: "classic", name: "Classic shop", about: "A banner and your products. The simplest start.", sections: [{ type: "banner" }, { type: "products" }] },
    { id: "story", name: "Story first", about: "Introduce yourself, then show what you sell.", sections: [
      { type: "banner" },
      { type: "image_text", settings: { heading: "Made with care", body: "Tell customers who makes your products, where, and why it matters to you.", tone: "soft" } },
      { type: "products" },
      { type: "testimonials", settings: { heading: "What customers say" }, blocks: [quote("Lovely quality and fast delivery. I will order again.", "A happy customer", "Kathmandu")] },
      { type: "contact", settings: { heading: "Get in touch", body: "Questions about an order or a product? We are happy to help." } },
    ] },
    { id: "trust", name: "Build trust", about: "Answers and reviews close to the products, for first-time buyers.", sections: [
      { type: "banner" },
      { type: "products" },
      { type: "testimonials", settings: { heading: "What customers say" }, blocks: [quote("Exactly as shown in the photos. Thank you!", "A happy customer", "Lalitpur")] },
      { type: "faq", settings: { heading: "Before you order" }, blocks: DELIVERY },
      { type: "contact", settings: { heading: "Talk to us", tone: "soft" } },
    ] },
    { id: "sale", name: "Sale spotlight", about: "A loud offer first, then products and the details.", sections: [
      { type: "banner", settings: { layout: "full", height: "medium", align: "center" } },
      { type: "rich_text", settings: { heading: "Festival offers", body: "Our best prices of the season, for a short time only.", align: "center", tone: "brand" } },
      { type: "products" },
      { type: "faq", settings: { heading: "Good to know" }, blocks: DELIVERY.slice(0, 2) },
    ] },
    { id: "products", name: "Just products", about: "No banner. Customers go straight to your products.", sections: [{ type: "products" }] },
  ],
  product: [
    { id: "standard", name: "Standard", about: "The product, then more from the same category.", sections: [{ type: "product_main" }, { type: "related" }] },
    { id: "delivery", name: "With delivery answers", about: "Answers the questions that stop people from ordering.", sections: [
      { type: "product_main" }, { type: "faq", settings: { heading: "Delivery and returns" }, blocks: DELIVERY }, { type: "related" },
    ] },
    { id: "proof", name: "With reviews", about: "A few customer words under the product.", sections: [
      { type: "product_main" }, { type: "testimonials", settings: { heading: "Customers love it" }, blocks: [quote("Exactly as shown in the photos. Thank you!", "A happy customer", "Bhaktapur")] }, { type: "related" },
    ] },
    { id: "photo", name: "Photos first", about: "Large photos, with the description under them.", sections: [
      { type: "product_main", settings: { description: "below" } }, { type: "related", settings: { count: "8" } },
    ] },
  ],
  collection: [
    { id: "standard", name: "Standard", about: "The category name and its products.", sections: [{ type: "collection_header" }, { type: "products" }] },
    { id: "banner", name: "With a banner", about: "A picture above the category name.", sections: [
      { type: "banner" }, { type: "collection_header", settings: { align: "center", tone: "soft" } }, { type: "products" },
    ] },
    { id: "guide", name: "With a short guide", about: "Some helpful words after the products.", sections: [
      { type: "collection_header" }, { type: "products" }, { type: "rich_text", settings: { heading: "How to choose", body: "Share a few tips that help customers pick the right one for them." } },
    ] },
  ],
  page: [
    { id: "about", name: "About us", about: "Your story, a photo and a few kind words.", sections: [
      { type: "rich_text", settings: { heading: "About us", body: "Tell customers who you are, what you make and why you started.", align: "center" } },
      { type: "image_text", settings: { heading: "How we make it", body: "Show your workshop, your team or your best product, and tell its story." } },
      { type: "testimonials", settings: { heading: "What customers say" }, blocks: [quote("Lovely quality and fast delivery. I will order again.", "A happy customer", "Kathmandu")] },
    ] },
    { id: "contact", name: "Contact us", about: "Phone, WhatsApp and email, with common questions.", sections: [
      { type: "rich_text", settings: { heading: "Contact us", body: "We usually reply within a few hours.", align: "center" } },
      { type: "contact", settings: { heading: "Reach us", tone: "soft" } },
      { type: "faq", settings: { heading: "Common questions" }, blocks: DELIVERY.slice(0, 2) },
    ] },
    { id: "delivery", name: "Delivery and returns", about: "The rules customers look for before they order.", sections: [
      { type: "rich_text", settings: { heading: "Delivery and returns", body: "Everything about how your order reaches you, and what to do if something is wrong." } },
      { type: "faq", settings: { heading: "Questions" }, blocks: DELIVERY },
    ] },
    { id: "gallery", name: "Photo gallery", about: "A page of photos with a short introduction.", sections: [
      { type: "rich_text", settings: { heading: "Gallery", body: "A look at our work.", align: "center" } },
      { type: "gallery", settings: { columns: "3" } },
    ] },
    { id: "blank", name: "Blank page", about: "One text section to start from.", sections: [{ type: "rich_text", settings: { body: "Write something about this page here." } }] },
  ],
};

export const presetsFor = (kind: PageKind): Preset[] => PRESETS[isCustom(kind) ? "page" : (kind as "home" | "product" | "collection")] ?? [];

/** The page's sections after applying a preset. The seller's own products / product details section stays as it is. */
export function applyPreset(kind: PageKind, doc: PageDoc, preset: Preset): Section[] {
  const keep = new Map(doc.sections.filter((s) => KEEP.includes(s.type)).map((s) => [s.type, s]));
  const used: PageDoc = { ...doc, sections: [] };
  const out: Section[] = [];
  for (const p of preset.sections) {
    let s = KEEP.includes(p.type) ? keep.get(p.type) : undefined;
    if (!s) {
      const id = newId(p.type, used);
      s = { id, type: p.type, settings: { ...(p.settings ?? {}) },
        ...(p.blocks ? { blocks: p.blocks.map((b, n) => ({ id: `${b.type}-${n + 1}`, type: b.type, settings: { ...b.settings } })) } : {}) } as Section;
    }
    out.push(s);
    used.sections.push(s);
  }
  void kind;
  return out;
}

/** How many of the seller's sections a preset would replace (the page's own content is never replaced). */
export const replacedBy = (doc: PageDoc) => doc.sections.filter((s) => !KEEP.includes(s.type)).length;
