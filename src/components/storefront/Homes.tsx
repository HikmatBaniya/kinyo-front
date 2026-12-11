import { Product, Store, Template, formatPrice, mediaUrl } from "@/lib/api";
import ProductCard from "./Cards";

type P = {
  store: Store; products: Product[]; q?: string; template: Template; prefix: string;
  toolbar?: React.ReactNode; narrowed?: boolean; total?: number; // filters: bar to show, whether any is applied, matching count
};

const Empty = ({ q, prefix, narrowed }: { q?: string; prefix: string; narrowed?: boolean }) => (
  <div className="py-24 text-center">
    <p className="font-display text-xl font-semibold">{q ? "Nothing matches that search" : narrowed ? "Nothing matches these filters" : "Products are coming soon"}</p>
    {(q || narrowed) && <a href={`${prefix}/`} className="mt-2 inline-block text-sm font-medium underline">Show all products</a>}
  </div>
);

function Market({ store, products, q, template, prefix, toolbar, narrowed, total }: P) {
  const n = total ?? products.length;
  return (
    <>
      <div className={`${toolbar ? "mb-4" : "mb-8"} flex flex-wrap items-end justify-between gap-2`}>
        <h1 className="text-4xl font-bold" style={{ color: "var(--brand)" }}>{q ? `Results for “${q}”` : "All products"}</h1>
        <p className="text-sm text-ink-500">{n} {n === 1 ? "item" : "items"}{q && <> · <a href={`${prefix}/`} className="font-medium underline">Clear search</a></>}</p>
      </div>
      {toolbar}
      {!products.length ? <Empty q={q} prefix={prefix} narrowed={narrowed} /> : (
        <ul className="grid grid-cols-2 gap-x-5 gap-y-9 md:grid-cols-3 lg:grid-cols-4">
          {products.map((p) => <li key={p.id}><ProductCard p={p} template={template} currency={store.currency} prefix={prefix} /></li>)}
        </ul>
      )}
    </>
  );
}

function Boutique({ store, products, q, template, prefix, toolbar, narrowed }: P) {
  const plain = !q && !narrowed;
  const hero = plain ? products[0] : undefined;
  const rest = plain ? products.slice(1) : products;
  return (
    <>
      {hero && (
        <a href={`${prefix}/products/${hero.slug}`} className="group mb-16 grid items-center gap-8 md:grid-cols-[1.2fr_1fr]">
          <div className="aspect-[4/5] overflow-hidden bg-ink-100 md:aspect-[5/6]">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {hero.images[0] && <img src={mediaUrl(hero.images[0])} alt={hero.title} className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-[1.03]" />}
          </div>
          <div className="md:pr-10">
            <p className="text-sm text-ink-500">Featured</p>
            <h1 className="mt-2 font-[family-name:var(--font-serif-face)] text-4xl leading-tight md:text-5xl">{hero.title}</h1>
            <p className="tnum mt-4 text-lg">{formatPrice(Math.min(...hero.variants.map((v) => Number(v.price))), store.currency)}</p>
            <span className="mt-6 inline-block border-b-2 pb-0.5 text-sm font-semibold" style={{ borderColor: "var(--brand)", color: "var(--brand)" }}>Shop this piece</span>
          </div>
        </a>
      )}
      <h2 className={`${toolbar ? "mb-5" : "mb-8"} text-center font-[family-name:var(--font-serif-face)] text-2xl`}>{q ? `Results for “${q}”` : "The collection"}</h2>
      {q && <p className="-mt-3 mb-8 text-center text-sm text-ink-500">{products.length} {products.length === 1 ? "item" : "items"} · <a href={`${prefix}/`} className="font-medium underline">Clear search</a></p>}
      {toolbar}
      {!rest.length && !hero ? <Empty q={q} prefix={prefix} narrowed={narrowed} /> : (
        <ul className="grid grid-cols-2 gap-x-8 gap-y-14 md:grid-cols-3">
          {rest.map((p) => <li key={p.id}><ProductCard p={p} template={template} currency={store.currency} prefix={prefix} /></li>)}
        </ul>
      )}
    </>
  );
}

function Bazaar({ store, products, q, template, prefix, toolbar, narrowed, total }: P) {
  const n = total ?? products.length;
  return (
    <>
      <div className="mb-8 rounded-md border-2 border-ink-900 px-6 py-8" style={{ background: "var(--brand)" }}>
        <h1 className="font-display text-4xl font-extrabold text-white md:text-5xl">{q ? `Results for “${q}”` : `Everything at ${store.name}`}</h1>
        <p className="mt-2 text-white/80">{n} {n === 1 ? "item" : "items"}{q ? <> · <a href={`${prefix}/`} className="underline">Clear search</a></> : " · pay cash when it arrives"}</p>
      </div>
      {toolbar}
      {!products.length ? <Empty q={q} prefix={prefix} narrowed={narrowed} /> : (
        <ul className="grid grid-cols-2 gap-4 md:grid-cols-4 lg:grid-cols-5">
          {products.map((p) => <li key={p.id} className="flex"><div className="w-full"><ProductCard p={p} template={template} currency={store.currency} prefix={prefix} /></div></li>)}
        </ul>
      )}
    </>
  );
}

/** Optional homepage banner set in Brand and theme. Hidden while searching. */
function Banner({ store, template }: { store: Store; template: Template }) {
  const t = store.theme;
  if (!t.banner_url) return null;
  const text = !!(t.banner_title || t.banner_subtitle || t.banner_cta);
  const shape = template === "bazaar" ? "rounded-md border-2 border-ink-900" : template === "boutique" ? "rounded-none" : "rounded-3xl";
  return (
    <section className={`relative mb-10 overflow-hidden ${shape}`}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={mediaUrl(t.banner_url)} alt={t.banner_title || store.name} className="aspect-[16/9] w-full object-cover sm:aspect-[3/1]" />
      {text && (
        <div className="absolute inset-0 flex flex-col justify-end bg-gradient-to-t from-black/65 via-black/25 to-transparent p-5 text-white sm:p-10">
          {t.banner_title && <h2 className={`max-w-2xl text-2xl font-extrabold leading-tight sm:text-5xl ${template === "boutique" ? "font-[family-name:var(--font-serif-face)] font-normal" : "font-display"}`}>{t.banner_title}</h2>}
          {t.banner_subtitle && <p className="mt-2 max-w-xl text-sm text-white/90 sm:text-lg">{t.banner_subtitle}</p>}
          {t.banner_cta && <a href="#products" className="mt-4 w-fit rounded-full bg-white px-5 py-2.5 text-sm font-bold shadow-lg transition hover:scale-[1.03]" style={{ color: "var(--brand)" }}>{t.banner_cta}</a>}
        </div>
      )}
    </section>
  );
}

export default function Home(props: P) {
  const body = props.template === "boutique" ? <Boutique {...props} /> : props.template === "bazaar" ? <Bazaar {...props} /> : <Market {...props} />;
  return <>{!props.q && !props.narrowed && <Banner store={props.store} template={props.template} />}<div id="products" className="scroll-mt-24">{body}</div></>;
}
