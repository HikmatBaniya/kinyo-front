import { StorefrontCardProduct, Store, formatPrice, mediaUrl, optimizedMediaSrcSet } from "@/lib/api";
import { CardVariant, Design, GridVariant, headingFont, headingWeight, isSerif } from "@/lib/design";
import ProductCard from "./Cards";
import { HeartButton } from "./Wishlist";
import SectionFrame from "./SectionFrame";
import { CONTENT, hasContent } from "./ContentSections";
import { DEFAULT_PAGES, PageDoc, designFor, storeFor } from "@/lib/pages";

type P = {
  store: Store; products: StorefrontCardProduct[]; q?: string; design: Design; prefix: string;
  toolbar?: React.ReactNode; narrowed?: boolean; total?: number; // filters: bar to show, whether any is applied, matching count
};

const Empty = ({ q, prefix, narrowed }: { q?: string; prefix: string; narrowed?: boolean }) => (
  <div className="py-16 text-center sm:py-24">
    <p className="font-display text-xl font-semibold">{q ? "Nothing matches that search" : narrowed ? "Nothing matches these filters" : "Products are coming soon"}</p>
    {(q || narrowed) && <a href={`${prefix}/`} className="mt-2 inline-block text-sm font-medium underline">Show all products</a>}
  </div>
);

const count = (n: number) => `${n} ${n === 1 ? "item" : "items"}`;

/* ------------------------------------------------------------------ grid */
const GRID: Record<GridVariant, string> = {
  comfortable: "grid grid-cols-2 gap-x-3 gap-y-7 sm:gap-x-5 sm:gap-y-9 md:grid-cols-3 lg:grid-cols-4",
  airy: "grid grid-cols-2 gap-x-4 gap-y-9 sm:gap-x-8 sm:gap-y-14 md:grid-cols-3",
  dense: "grid grid-cols-2 gap-2.5 sm:gap-4 md:grid-cols-4 lg:grid-cols-5",
  large: "grid grid-cols-1 gap-x-8 gap-y-8 sm:gap-y-12 sm:grid-cols-2 lg:grid-cols-3",
};
/** Boxed cards stretch to the tallest card in their row. */
const STRETCH: Record<CardVariant, boolean> = { standard: false, editorial: false, bold: true, framed: true, overlay: false };

export function Grid({ products, store, design, prefix }: { products: StorefrontCardProduct[]; store: Store; design: Design; prefix: string }) {
  const stretch = STRETCH[design.sections.card];
  return (
    <ul className={GRID[design.sections.grid]}>
      {products.map((p, i) => {
        const card = <ProductCard p={p} design={design} currency={store.currency} prefix={prefix} priority={i < 2} />;
        return stretch ? <li key={p.id} className="flex"><div className="w-full">{card}</div></li> : <li key={p.id}>{card}</li>;
      })}
    </ul>
  );
}

/* ----------------------------------------------------------------- intros */
/** Plain heading with the item count. */
function TitleIntro({ products, q, design, prefix, toolbar, narrowed, total, store }: P) {
  const n = total ?? products.length;
  return (
    <>
      <div className={`${toolbar ? "mb-4" : "mb-5 sm:mb-8"} flex flex-wrap items-end justify-between gap-x-2 gap-y-1`}>
        <h1 className={`${headingFont()} text-[1.75rem] font-bold leading-tight sm:text-4xl`} style={{ color: "var(--brand-ink)" }}>{q ? `Results for “${q}”` : "All products"}</h1>
        <p className="text-sm text-ink-500">{count(n)}{q && <> · <a href={`${prefix}/`} className="font-medium underline">Clear search</a></>}</p>
      </div>
      {toolbar}
      {!products.length ? <Empty q={q} prefix={prefix} narrowed={narrowed} /> : <Grid products={products} store={store} design={design} prefix={prefix} />}
    </>
  );
}

/** First product as a large editorial feature, then a centred collection heading. */
function FeaturedIntro({ store, products, q, design, prefix, toolbar, narrowed }: P) {
  const plain = !q && !narrowed;
  const hero = plain ? products[0] : undefined;
  const rest = plain ? products.slice(1) : products;
  const font = headingFont();
  return (
    <>
      {hero && (
        <div className="relative mb-10 sm:mb-16">
        <a href={`${prefix}/products/${hero.slug}`} className="group grid items-center gap-5 sm:gap-8 md:grid-cols-[1.2fr_1fr]">
          <div className="-mx-4 aspect-[4/5] overflow-hidden bg-ink-100 sm:mx-0 md:aspect-[5/6]">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {hero.images[0] && <img src={mediaUrl(hero.images[0])} srcSet={optimizedMediaSrcSet(hero.images[0])} sizes="(max-width: 768px) 100vw, 60vw" alt={hero.title} loading="eager" fetchPriority="high" decoding="async" className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-[1.03]" />}
          </div>
          <div className="md:pr-10">
            <p className="text-sm text-ink-500">Featured</p>
            <h1 className={`mt-2 ${font} text-3xl leading-tight sm:text-4xl md:text-5xl`}>{hero.title}</h1>
            <p className="tnum mt-2 text-lg sm:mt-4">{formatPrice(Math.min(...hero.variants.map((v) => Number(v.price))), store.currency)}</p>
            <span className="mt-4 inline-block border-b-2 sm:mt-6 pb-0.5 text-sm font-semibold" style={{ borderColor: "var(--brand-ink)", color: "var(--brand-ink)" }}>Shop this piece</span>
          </div>
        </a>
        {/* top-left: that is the photo's corner both when it sits above the text (phone) and beside it (desktop) */}
        <HeartButton slug={hero.slug} title={hero.title} className="absolute left-0 top-3 z-10 sm:left-3" />
        </div>
      )}
      <h2 className={`${toolbar ? "mb-4 sm:mb-5" : "mb-5 sm:mb-8"} text-center ${font} text-xl sm:text-2xl`}>{q ? `Results for “${q}”` : "The collection"}</h2>
      {q && <p className="-mt-3 mb-8 text-center text-sm text-ink-500">{count(products.length)} · <a href={`${prefix}/`} className="font-medium underline">Clear search</a></p>}
      {toolbar}
      {!rest.length && !hero ? <Empty q={q} prefix={prefix} narrowed={narrowed} /> : <Grid products={rest} store={store} design={design} prefix={prefix} />}
    </>
  );
}

/** Brand-coloured block with the store name. */
function BlockIntro({ store, products, q, design, prefix, toolbar, narrowed, total }: P) {
  const n = total ?? products.length;
  const outlined = design.tokens.frame === "outlined";
  return (
    <>
      <div className={`mb-6 px-5 py-6 sm:mb-8 sm:px-6 sm:py-8 ${outlined ? "rounded-md border-2 border-ink-900" : design.tokens.frame === "soft" ? "rounded-3xl" : ""}`} style={{ background: "var(--brand)", color: "var(--on-brand)" }}>
        <h1 className={`${headingFont()} text-3xl font-extrabold leading-tight sm:text-4xl md:text-5xl`}>{q ? `Results for “${q}”` : `Everything at ${store.name}`}</h1>
        <p className="mt-2 opacity-80">{count(n)}{q ? <> · <a href={`${prefix}/`} className="underline">Clear search</a></> : " · pay cash when it arrives"}</p>
      </div>
      {toolbar}
      {!products.length ? <Empty q={q} prefix={prefix} narrowed={narrowed} /> : <Grid products={products} store={store} design={design} prefix={prefix} />}
    </>
  );
}

/* ----------------------------------------------------------------- banner */
const FRAME = { soft: "rounded-3xl", sharp: "rounded-none", outlined: "rounded-md border-2 border-ink-900" } as const;

/** Image height per setting: phones get a taller crop so the picture isn't a thin strip. */
const BANNER_H = {
  short: "aspect-[2/1] sm:aspect-[4/1]",
  medium: "aspect-[16/9] sm:aspect-[3/1]",
  tall: "aspect-[4/5] sm:aspect-[16/7]",
} as const;
/** Full-width banners measure against the screen, so they use heights instead of ratios. */
const FULL_H = { short: "h-[38vh] min-h-[240px] max-h-[420px]", medium: "h-[56vh] min-h-[320px] max-h-[620px]", tall: "h-[82svh] min-h-[420px]" } as const;
const SHADE = {
  dark: { left: "bg-gradient-to-t from-black/70 via-black/30 to-transparent sm:bg-gradient-to-r sm:from-black/65 sm:via-black/30", center: "bg-black/40", text: "text-white", sub: "text-white/90" },
  light: { left: "bg-gradient-to-t from-white/90 via-white/50 to-transparent sm:bg-gradient-to-r sm:from-white/85 sm:via-white/45", center: "bg-white/55", text: "text-ink-950", sub: "text-ink-700" },
  none: { left: "", center: "", text: "text-white [text-shadow:0_2px_12px_rgba(0,0,0,.45)]", sub: "text-white" },
} as const;

/** Optional homepage banner set in Brand and theme. Hidden while searching. */
export function Banner({ store, design }: { store: Store; design: Design }) {
  const t = store.theme;
  if (!t.banner_url) return null;
  const layout = t.banner_layout ?? "card";
  const height = t.banner_height ?? "medium";
  const center = (t.banner_align ?? "left") === "center";
  const shade = SHADE[t.banner_shade ?? "dark"];
  const hasText = !!(t.banner_title || t.banner_subtitle || t.banner_cta);
  const serif = isSerif(design.tokens.headingFont);
  const frame = FRAME[design.tokens.frame];
  const img = (cls: string) => (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={mediaUrl(t.banner_url!)} srcSet={optimizedMediaSrcSet(t.banner_url!)} sizes="100vw" alt={t.banner_title || store.name} loading="eager" fetchPriority="high" decoding="async" className={`w-full object-cover ${cls}`} />
  );

  // Text block. `onPhoto` = sitting on the picture (white or dark text by shade); otherwise on the page or brand colour.
  const text = (onPhoto: boolean, big = true, onBrand = false) => {
    const tone = onPhoto ? shade.text : "";
    const sub = onPhoto ? shade.sub : onBrand ? "opacity-85" : "text-ink-600";
    const btn = onPhoto && (t.banner_shade ?? "dark") === "light" || !onPhoto && !onBrand
      ? { background: "var(--brand)", color: "var(--on-brand)" } : { background: "#fff", color: "var(--brand)" };
    return (
      <div className={`flex flex-col ${center ? "items-center text-center" : "items-start"} ${tone}`}>
        {t.banner_title && <h2 className={`max-w-3xl font-extrabold leading-[1.05] ${big ? "text-[1.85rem] sm:text-5xl lg:text-6xl" : "text-2xl sm:text-4xl"} ${headingFont()} ${serif ? "font-normal" : ""}`}
          style={!onPhoto && !onBrand ? { color: "var(--brand-ink)" } : undefined}>{t.banner_title}</h2>}
        {t.banner_subtitle && <p className={`mt-2 max-w-xl text-sm sm:mt-3 sm:text-lg ${sub}`}>{t.banner_subtitle}</p>}
        {t.banner_cta && <a href="#products" className="sf-tap mt-4 w-fit rounded-full px-6 py-3 text-sm font-bold shadow-lg transition hover:scale-[1.03] sm:mt-5" style={btn}>{t.banner_cta}</a>}
      </div>
    );
  };

  if (layout === "split") return (
    <section className={`mb-8 grid overflow-hidden sm:mb-10 sm:grid-cols-2 ${frame}`} style={{ background: "var(--brand)", color: "var(--on-brand)" }}>
      <div className={`relative ${height === "short" ? "aspect-[2/1] sm:aspect-auto sm:min-h-[260px]" : height === "tall" ? "aspect-[4/5] sm:aspect-auto sm:min-h-[520px]" : "aspect-[4/3] sm:aspect-auto sm:min-h-[380px]"}`}>
        {img("absolute inset-0 h-full")}
      </div>
      {hasText && <div className={`flex flex-col justify-center p-6 sm:p-12 ${center ? "items-center" : ""}`}>{text(false, false, true)}</div>}
      {!hasText && <div className="hidden sm:block" />}
    </section>
  );

  if (layout === "below") return (
    <section className="mb-8 sm:mb-10">
      <div className={`overflow-hidden ${frame}`}>{img(BANNER_H[height])}</div>
      {hasText && <div className={`mt-4 sm:mt-6 ${center ? "mx-auto" : ""}`}>{text(false, false)}</div>}
    </section>
  );

  const full = layout === "full";
  const overlay = hasText && (
    <div className={`absolute inset-0 flex flex-col justify-end ${center ? `items-center justify-center ${shade.center}` : `sm:justify-center ${shade.left}`}`}>
      <div className={`w-full ${full ? "mx-auto max-w-6xl px-5 py-7 sm:py-12" : "p-5 sm:p-12"}`}>{text(true)}</div>
    </div>
  );
  if (full) return (
    // Breaks out of the page's centred column to span the whole screen, flush under the header.
    <section className="relative -mt-5 mb-8 ml-[calc(50%-50vw)] sm:mb-10 md:-mt-8 w-screen overflow-hidden">
      {img(`h-full ${FULL_H[height]}`)}
      {overlay}
    </section>
  );
  return (
    <section className={`relative mb-8 overflow-hidden sm:mb-10 ${frame}`}>
      {/* text on a short photo needs room on a narrow screen */}
      {img(`${BANNER_H[height]} ${hasText ? "min-h-[300px] sm:min-h-0" : ""}`)}
      {overlay}
    </section>
  );
}

/** Large centred store name and tagline, like a magazine cover. */
function StatementIntro({ store, products, q, design, prefix, toolbar, narrowed, total }: P) {
  const n = total ?? products.length;
  const plain = !q && !narrowed;
  return (
    <>
      <div className={`${plain ? "mb-9 mt-3 sm:mb-14 sm:mt-6" : "mb-6 sm:mb-8"} text-center`}>
        {plain && <p className="mb-4 text-xs font-semibold uppercase tracking-[0.25em] text-ink-500">Welcome to</p>}
        <h1 className={`${headingFont()} ${headingWeight(design.tokens)} mx-auto max-w-3xl break-words text-[2.6rem] leading-[1.05] sm:text-5xl md:text-7xl`} style={{ color: "var(--brand-ink)" }}>{q ? `Results for “${q}”` : store.name}</h1>
        <p className="mt-4 text-sm text-ink-500">{count(n)}{q && <> · <a href={`${prefix}/`} className="font-medium underline">Clear search</a></>}</p>
      </div>
      {toolbar}
      {!products.length ? <Empty q={q} prefix={prefix} narrowed={narrowed} /> : <Grid products={products} store={store} design={design} prefix={prefix} />}
    </>
  );
}

const INTRO = { title: TitleIntro, featured: FeaturedIntro, block: BlockIntro, statement: StatementIntro } as const;

/** The home page, drawn section by section from its page document (defaults = the theme's own look). */
export default function Home({ page = DEFAULT_PAGES.home, ...props }: P & { page?: PageDoc }) {
  const plain = !props.q && !props.narrowed;
  return (
    <>
      {page.sections.map((s, at) => {
        if (s.hidden) return null;
        if (s.type === "banner") {
          const store = storeFor(props.store, s);
          return plain && store.theme.banner_url ? <SectionFrame key={s.id} s={s}><Banner store={store} design={props.design} /></SectionFrame> : null;
        }
        if (s.type === "products") {
          const design = designFor(props.design, s);
          const Intro = INTRO[design.sections.intro];
          // room before whatever follows the list (text, gallery...), which the content sections don't add above themselves
          const more = plain && page.sections.slice(at + 1).some((n) => !n.hidden && CONTENT[n.type] && hasContent(n));
          return <SectionFrame key={s.id} s={s}><div id="products" className={`scroll-mt-24 ${more ? "mb-10 sm:mb-16" : ""}`}><Intro {...props} design={design} /></div></SectionFrame>;
        }
        const Content = CONTENT[s.type];
        // Content sections are for browsing: like the banner, they step aside while customers search or filter.
        if (Content) return plain && hasContent(s) ? <SectionFrame key={s.id} s={s}>{Content({ s, design: props.design, prefix: props.prefix })}</SectionFrame> : null;
        return null; // a type this version doesn't know: skip it rather than break the page
      })}
    </>
  );
}
