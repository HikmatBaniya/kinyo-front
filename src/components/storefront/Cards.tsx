import { Placeholder } from "@/components/ui";
import { Product, formatPrice, mediaUrl } from "@/lib/api";
import { Design, headingFont } from "@/lib/design";
import QuickAdd from "./QuickAdd";

export function summary(p: Product) {
  const prices = p.variants.map((v) => Number(v.price));
  return {
    from: prices.length > 1,
    min: Math.min(...prices),
    soldOut: p.variants.every((v) => v.track_inventory && v.on_hand - v.reserved <= 0),
  };
}

export default function ProductCard({ p, design, currency, prefix = "" }: { p: Product; design: Design; currency: string; prefix?: string }) {
  const s = summary(p);
  const variant = design.sections.card;
  const font = headingFont(design.tokens);
  const price = `${s.from ? "From " : ""}${formatPrice(s.min, currency)}`;
  const img = p.images[0] ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={mediaUrl(p.images[0])} alt={p.title} className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105" />
  ) : <Placeholder text={p.title} />;

  if (variant === "editorial")
    return (
      <a href={`${prefix}/products/${p.slug}`} className="group block text-center">
        <div className="relative aspect-[3/4] overflow-hidden bg-ink-100">{img}{s.soldOut && <span className="absolute inset-x-0 bottom-0 bg-white/90 py-1.5 text-xs font-medium">Sold out</span>}</div>
        <h2 className={`mt-4 ${font} text-lg`}>{p.title}</h2>
        <p className="tnum text-sm text-ink-500">{price}</p>
      </a>
    );

  if (variant === "bold")
    return (
      <div className="group flex flex-col overflow-hidden rounded-md border-2 border-ink-900 bg-white">
        <a href={`${prefix}/products/${p.slug}`} className="relative block aspect-square overflow-hidden bg-ink-100">{img}
          <span className="tnum absolute bottom-0 left-0 bg-marigold-500 px-3 py-1 text-sm font-extrabold text-ink-950">{price}</span>
          {s.soldOut && <span className="absolute right-2 top-2 rounded bg-ink-900 px-2 py-0.5 text-xs font-bold text-white">SOLD OUT</span>}
        </a>
        <div className="flex flex-1 flex-col justify-between gap-2 p-3">
          <h2 className={`line-clamp-2 ${font} font-bold leading-snug`}>{p.title}</h2>
          {p.variants.length === 1 && !s.soldOut ? <QuickAdd variantId={p.variants[0].id} /> : <a href={`${prefix}/products/${p.slug}`} className="rounded-md border-2 border-ink-900 py-1.5 text-center text-sm font-bold hover:bg-ink-100">{s.soldOut ? "Details" : "Choose option"}</a>}
        </div>
      </div>
    );

  return (
    <a href={`${prefix}/products/${p.slug}`} className="group block">
      <div className="relative aspect-[4/5] overflow-hidden rounded-xl bg-ink-100">{img}{s.soldOut && <span className="absolute left-3 top-3 rounded-full bg-ink-900 px-3 py-1 text-xs font-semibold text-white">Sold out</span>}</div>
      <h2 className={`mt-3 ${font} font-semibold leading-snug`}>{p.title}</h2>
      <p className="tnum text-sm text-ink-600">{price}</p>
    </a>
  );
}
