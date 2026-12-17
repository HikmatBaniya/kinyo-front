/**
 * Storefront pieces for the site editor's extra pages (M7, M8): the header menu and footer links,
 * the product page sections and the category page heading. Server components.
 */
import Gallery from "@/components/Gallery";
import VariantPicker from "@/components/VariantPicker";
import { Product, StorefrontCardProduct, Store, storefront } from "@/lib/api";
import { Design, headingFont, headingWeight } from "@/lib/design";
import { PageDoc, Section, designFor, menuLinks, storeFor, storeHref } from "@/lib/pages";
import { Banner, Grid } from "./Homes";
import { CONTENT, hasContent } from "./ContentSections";
import SectionFrame from "./SectionFrame";
import { WishlistToggle } from "./Wishlist";

const external = (link: string) => /^https:\/\//.test(link);
const linkProps = (link: string) => (external(link) ? { target: "_blank", rel: "noopener noreferrer" } : {});

/* ------------------------------------------------------------------ menus */
/** The header's menu, as a row under the header. Scrolls sideways on phones instead of wrapping. */
export function MenuBar({ s, prefix }: { s: Section; prefix: string }) {
  const links = menuLinks(s);
  if (!links.length) return null;
  return (
    <nav aria-label="Main menu" className="border-b border-ink-100 bg-surface">
      <ul className="mx-auto flex max-w-6xl gap-1 overflow-x-auto px-3 py-1.5 text-sm font-semibold [scrollbar-width:none]">
        {links.map((l) => (
          <li key={l.id} className="shrink-0">
            <a href={storeHref(l.link, prefix)} {...linkProps(l.link)} className="sf-tap block whitespace-nowrap rounded-full px-3 py-1.5 text-ink-700 hover:bg-ink-100 hover:text-ink-900">
              {l.label}{external(l.link) && <span aria-hidden className="text-ink-400"> ↗</span>}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}

/** Footer links, on a row above the footer's own line. */
export function FooterLinks({ s, prefix, onBrand }: { s: Section; prefix: string; onBrand?: boolean }) {
  const links = menuLinks(s);
  if (!links.length) return null;
  return (
    <nav aria-label="Footer" className={onBrand ? "" : "border-t border-ink-100 bg-surface"}>
      <ul className={`mx-auto flex max-w-6xl flex-wrap gap-x-6 gap-y-2 px-5 ${onBrand ? "pb-2 pt-8" : "py-5"} justify-center text-sm sm:justify-start`}>
        {links.map((l) => (
          <li key={l.id}>
            <a href={storeHref(l.link, prefix)} {...linkProps(l.link)} className={onBrand ? "font-semibold opacity-90 hover:opacity-100 hover:underline" : "font-semibold text-ink-700 hover:text-ink-900 hover:underline"}>{l.label}</a>
          </li>
        ))}
      </ul>
    </nav>
  );
}

/* --------------------------------------------------- sections on any page */
/** Banner and content sections, which can go on every page. Null for anything else. */
export function SharedSection({ s, store, design, prefix }: { s: Section; store: Store; design: Design; prefix: string }) {
  if (s.type === "banner") {
    const st = storeFor(store, s);
    return st.theme.banner_url ? <SectionFrame s={s}><Banner store={st} design={design} /></SectionFrame> : null;
  }
  const Content = CONTENT[s.type];
  return Content && hasContent(s) ? <SectionFrame s={s}>{Content({ s, design, prefix })}</SectionFrame> : null;
}

/* ---------------------------------------------------------- product page */
export async function ProductPageBody({ page, store, product: p, design, prefix, ctx }: {
  page: PageDoc; store: Store; product: Product; design: Design; prefix: string; ctx: { host: string; slug: string | null; draft?: string | null };
}) {
  return (
    <>
      {page.sections.map((s) => {
        if (s.hidden) return null;
        if (s.type === "product_main") return <SectionFrame key={s.id} s={s}><ProductMain s={s} store={store} p={p} design={design} prefix={prefix} /></SectionFrame>;
        if (s.type === "related") return <SectionFrame key={s.id} s={s}><Related s={s} store={store} p={p} design={design} prefix={prefix} ctx={ctx} /></SectionFrame>;
        // a little room between the product and anything around it
        return <div key={s.id} className="mt-12 first:mt-0"><SharedSection s={s} store={store} design={design} prefix={prefix} /></div>;
      })}
    </>
  );
}

function ProductMain({ s, store, p, prefix }: { s: Extract<Section, { type: "product_main" }>; store: Store; p: Product; design: Design; prefix: string }) {
  // With no settings this is exactly the product page from before the editor.
  const o = s.settings ?? {};
  const right = o.image_side === "right";
  const below = o.description === "below";
  const gallery = <Gallery images={p.images} title={p.title} />;
  return (
    <>
      {o.back_link !== "hide" && <a href={`${prefix}/`} className="mb-6 hidden text-sm font-medium text-ink-600 hover:text-ink-900 md:inline-block">‹ All products</a>}
      <div className={`relative grid gap-5 md:gap-10 ${right ? "md:grid-cols-[1fr_1.1fr]" : "md:grid-cols-[1.1fr_1fr]"}`}>
        {o.back_link !== "hide" && (
          <a href={`${prefix}/`} aria-label="All products" className="sf-tap absolute left-0 top-3 z-10 grid h-9 w-9 place-items-center rounded-full bg-white/90 text-ink-900 shadow-md backdrop-blur md:hidden">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="m15 18-6-6 6-6" /></svg>
          </a>
        )}
        {right ? <div className="md:order-2">{gallery}</div> : gallery}
        <div className="md:pt-4">
          <h1 className="text-2xl font-bold leading-tight sm:text-4xl">{p.title}</h1>
          {p.short_description && <p className="mt-1.5 text-base text-ink-600 sm:mt-2 sm:text-lg">{p.short_description}</p>}
          <div className="mt-3 sm:mt-5"><VariantPicker variants={p.variants} currency={store.currency} /></div>
          <div className="mt-4"><WishlistToggle slug={p.slug} title={p.title} /></div>
          {!below && p.description && <p className="mt-6 max-w-prose whitespace-pre-line border-t border-ink-100 pt-5 text-[15px] leading-relaxed sm:mt-8 sm:pt-6 sm:text-base text-ink-700">{p.description}</p>}
        </div>
      </div>
      {below && p.description && <p className="mt-8 max-w-3xl whitespace-pre-line border-t border-ink-100 pt-6 text-[15px] leading-relaxed sm:mt-10 sm:pt-8 sm:text-base text-ink-700">{p.description}</p>}
    </>
  );
}

async function Related({ s, store, p, design, prefix, ctx }: {
  s: Extract<Section, { type: "related" }>; store: Store; p: Product; design: Design; prefix: string; ctx: { host: string; slug: string | null; draft?: string | null };
}) {
  const o = s.settings ?? {};
  const count = Number(o.count ?? "4");
  // Same category when the product has one, otherwise the newest products.
  let category = "";
  if (p.collection_ids?.length) {
    const cols = await storefront<{ id: string; slug: string }[]>("/collections", ctx);
    category = cols?.find((c) => p.collection_ids.includes(c.id))?.slug ?? "";
  }
  const list = await storefront<StorefrontCardProduct[]>(`/products/cards?limit=${count + 1}${category ? `&collection=${encodeURIComponent(category)}` : ""}`, ctx);
  const items = (list ?? []).filter((x) => x.id !== p.id).slice(0, count);
  if (!items.length) return null;
  return (
    <section className="mb-8 mt-10 border-t border-ink-100 pt-8 sm:mb-12 sm:mt-12 sm:pt-10">
      <h2 className={`${headingFont()} ${headingWeight(design.tokens)} mb-4 text-xl sm:mb-6 sm:text-3xl`} style={{ color: "var(--brand-ink)" }}>{o.heading || "You may also like"}</h2>
      <Grid products={items} store={store} design={designFor(design, s)} prefix={prefix} />
    </section>
  );
}

/* --------------------------------------------------------- category page */
export function CollectionPageBody({ page, store, title, products, design, prefix }: {
  page: PageDoc; store: Store; title: string; products: StorefrontCardProduct[]; design: Design; prefix: string;
}) {
  return (
    <>
      {page.sections.map((s) => {
        if (s.hidden) return null;
        if (s.type === "collection_header") return <SectionFrame key={s.id} s={s}><CollectionHeader s={s} title={title} count={products.length} design={design} /></SectionFrame>;
        if (s.type === "products") return (
          <SectionFrame key={s.id} s={s}>
            <div className="mb-12">
              {products.length ? <Grid products={products} store={store} design={designFor(design, s)} prefix={prefix} />
                : <p className="py-20 text-center text-ink-500">Nothing in this category yet. <a href={`${prefix}/`} className="font-semibold underline">See all products</a></p>}
            </div>
          </SectionFrame>
        );
        return <SharedSection key={s.id} s={s} store={store} design={design} prefix={prefix} />;
      })}
    </>
  );
}

const TONE = {
  plain: { cls: "", style: undefined },
  soft: { cls: "rounded-3xl px-5 py-7 sm:px-10 sm:py-10", style: { background: "color-mix(in srgb, var(--brand) 7%, transparent)" } },
  brand: { cls: "rounded-3xl px-5 py-7 sm:px-10 sm:py-10", style: { background: "var(--brand)", color: "var(--on-brand)" } },
} as const;

function CollectionHeader({ s, title, count, design }: { s: Extract<Section, { type: "collection_header" }>; title: string; count: number; design: Design }) {
  const o = s.settings ?? {};
  const t = TONE[o.tone ?? "plain"];
  const center = o.align === "center";
  return (
    <div className={`mb-6 sm:mb-8 ${t.cls} ${center ? "text-center" : ""}`} style={t.style}>
      <h1 className={`${headingFont()} ${headingWeight(design.tokens)} text-3xl sm:text-5xl`} style={o.tone === "brand" ? undefined : { color: "var(--brand-ink)" }}>{title}</h1>
      <p className={`mt-2 text-sm ${o.tone === "brand" ? "opacity-80" : "text-ink-500"}`}>{count} {count === 1 ? "item" : "items"}</p>
      {o.text && <p className={`mt-4 max-w-2xl whitespace-pre-line leading-relaxed ${center ? "mx-auto" : ""} ${o.tone === "brand" ? "opacity-90" : "text-ink-600"}`}>{o.text}</p>}
    </div>
  );
}
