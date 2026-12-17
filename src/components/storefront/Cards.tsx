import { Placeholder } from "@/components/ui";
import { StorefrontCardProduct, formatPrice, mediaUrl, optimizedMediaSrcSet } from "@/lib/api";
import { Design, IMAGE, headingFont } from "@/lib/design";
import QuickAdd from "./QuickAdd";
import { HeartButton } from "./Wishlist";

export function summary(p: StorefrontCardProduct) {
  const prices = p.variants.map((v) => Number(v.price));
  return {
    from: prices.length > 1,
    min: Math.min(...prices),
    soldOut: p.variants.every((v) => v.track_inventory && v.on_hand - v.reserved <= 0),
  };
}

type CardProps = { p: StorefrontCardProduct; design: Design; currency: string; prefix?: string; priority?: boolean };

/** The heart floats over the photo's top-right corner; it is a sibling of the card link, never inside it. */
export default function ProductCard(props: CardProps) {
  const inset = props.design.sections.card === "framed" ? "right-3.5 top-3.5 sm:right-5 sm:top-5" : "right-2 top-2";
  return (
    <div className="relative h-full">
      <CardBody {...props} />
      <HeartButton slug={props.p.slug} title={props.p.title} className={`absolute z-10 ${inset}`} />
    </div>
  );
}

function CardBody({ p, design, currency, prefix = "", priority = false }: CardProps) {
  const s = summary(p);
  const variant = design.sections.card;
  const font = headingFont();
  const shape = IMAGE[design.tokens.image];
  const href = `${prefix}/products/${p.slug}`;
  const price = `${s.from ? "From " : ""}${formatPrice(s.min, currency)}`;
  const img = p.images[0] ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={mediaUrl(p.images[0])} srcSet={optimizedMediaSrcSet(p.images[0])} sizes="(max-width: 768px) 50vw, (max-width: 1200px) 33vw, 25vw" alt={p.title} loading={priority ? "eager" : "lazy"} fetchPriority={priority ? "high" : "auto"} decoding="async" className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105" />
  ) : <Placeholder text={p.title} />;

  if (variant === "editorial")
    return (
      <a href={href} className="group block text-center">
        <div className={`relative ${shape} overflow-hidden bg-ink-100`}>{img}{s.soldOut && <span className="absolute inset-x-0 bottom-0 bg-surface/90 py-1.5 text-xs font-medium">Sold out</span>}</div>
        <h2 className={`mt-2.5 ${font} text-base sm:mt-4 sm:text-lg`}>{p.title}</h2>
        <p className="tnum text-sm text-ink-500">{price}</p>
      </a>
    );

  if (variant === "bold")
    return (
      <div className="group flex flex-col overflow-hidden rounded-md border-2 border-ink-900 bg-surface">
        <a href={href} className={`relative block ${shape} overflow-hidden bg-ink-100`}>{img}
          <span className="tnum absolute bottom-0 left-0 px-3 py-1 text-sm font-extrabold" style={{ background: "var(--accent)", color: "var(--on-accent)" }}>{price}</span>
          {s.soldOut && <span className="absolute left-2 top-2 rounded bg-ink-900 px-2 py-0.5 text-xs font-bold text-surface">SOLD OUT</span>}
        </a>
        <div className="flex flex-1 flex-col justify-between gap-2 p-2.5 sm:p-3">
          <h2 className={`line-clamp-2 ${font} text-sm font-bold leading-snug sm:text-base`}>{p.title}</h2>
          {p.variants.length === 1 && !s.soldOut ? <QuickAdd variantId={p.variants[0].id} /> : <a href={href} className="border-2 border-ink-900 py-2 text-center text-xs font-bold sm:py-1.5 sm:text-sm hover:bg-ink-100" style={{ borderRadius: "var(--btn-r)" }}>{s.soldOut ? "Details" : "Choose option"}</a>}
        </div>
      </div>
    );

  if (variant === "framed")
    // Photo inset in a bordered panel, with a quiet "View" cue.
    return (
      <a href={href} className="group flex h-full flex-col border border-ink-200 bg-surface p-2 transition sm:p-3 hover:border-ink-400 hover:shadow-[0_12px_30px_-18px_rgba(20,24,58,0.45)]" style={{ borderRadius: "var(--r)" }}>
        <div className={`relative ${shape} overflow-hidden bg-ink-100`} style={{ borderRadius: "calc(var(--r) * 0.6)" }}>{img}
          {s.soldOut && <span className="absolute left-2 top-2 rounded-full bg-ink-900 px-2.5 py-0.5 text-xs font-semibold text-surface">Sold out</span>}
        </div>
        <h2 className={`mt-2.5 line-clamp-2 ${font} text-sm font-semibold leading-snug sm:mt-3 sm:text-base`}>{p.title}</h2>
        <div className="mt-auto flex items-center justify-between gap-2 pt-2">
          <span className="tnum text-sm font-semibold">{price}</span>
          <span className="hidden text-xs font-semibold transition group-hover:translate-x-0.5 sm:inline" style={{ color: "var(--brand-ink)" }}>View →</span>
        </div>
      </a>
    );

  if (variant === "overlay")
    // Image only; name and price sit on a dark fade at the bottom of the photo.
    return (
      <a href={href} className={`group relative block ${shape} overflow-hidden bg-ink-100`} style={{ borderRadius: "var(--r)" }}>
        {img}
        <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 via-black/30 to-transparent p-3 pt-12 text-white sm:p-4 sm:pt-16">
          <h2 className={`line-clamp-2 ${font} text-sm font-bold uppercase sm:text-lg leading-tight tracking-wide`}>{p.title}</h2>
          <p className="tnum mt-1 text-sm text-white/85">{price}</p>
        </div>
        {s.soldOut && <span className="absolute left-3 top-3 px-2 py-0.5 text-xs font-bold uppercase" style={{ background: "var(--accent)", color: "var(--on-accent)" }}>Sold out</span>}
      </a>
    );

  return (
    <a href={href} className="group block">
      <div className={`relative ${shape} overflow-hidden bg-ink-100`} style={{ borderRadius: "var(--r)" }}>{img}{s.soldOut && <span className="absolute left-2 top-2 rounded-full bg-ink-900 px-2.5 py-0.5 text-[11px] sm:left-3 sm:top-3 sm:px-3 sm:py-1 sm:text-xs font-semibold text-surface">Sold out</span>}</div>
      <h2 className={`mt-2 line-clamp-2 ${font} text-sm font-semibold leading-snug sm:mt-3 sm:text-base`}>{p.title}</h2>
      <p className="tnum text-sm text-ink-600">{price}</p>
    </a>
  );
}
