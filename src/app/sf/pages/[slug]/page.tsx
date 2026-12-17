import type { Metadata } from "next";
import { getDraftToken, getStoreCtx } from "@/lib/server";
import StorePageNotFound from "../../not-found";
import { Store, storefront } from "@/lib/api";
import { headingFont, headingWeight, resolveDesign } from "@/lib/design";
import { loadCustomPage } from "@/lib/pages";
import { SharedSection } from "@/components/storefront/PageSections";

async function load(slug: string) {
  const ctx = await getStoreCtx();
  return { ctx, page: await loadCustomPage(slug, ctx, await getDraftToken()) };
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { page } = await load((await params).slug);
  return page ? { title: page.title ?? undefined } : { title: "Page not found", robots: { index: false } };
}

/** A page the seller added in the site editor (About, Contact, Delivery...). */
export default async function AddedPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const { ctx, page } = await load(slug);
  const store = page ? await storefront<Store>("/store", ctx) : null;
  if (!page || !store) return <StorePageNotFound />;
  const design = resolveDesign(store.theme);
  const body = page.sections.filter((s) => !s.hidden);
  return (
    <>
      <h1 className={`${headingFont()} ${headingWeight(design.tokens)} mb-6 text-3xl sm:mb-8 sm:text-5xl`} style={{ color: "var(--brand-ink)" }}>{page.title}</h1>
      {body.map((s) => <SharedSection key={s.id} s={s} store={store} design={design} prefix={ctx.prefix} />)}
      {body.length === 0 && <p className="py-16 text-ink-500">This page is empty.</p>}
    </>
  );
}
