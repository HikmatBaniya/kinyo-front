/**
 * Content sections a seller adds in the site editor (rich text, image with text, gallery,
 * testimonials, FAQ, video, contact). Server components: plain text only, never HTML, so nothing a
 * seller types can run as code. Colours, fonts and corners come from the store's design tokens.
 */
import { mediaUrl, optimizedMediaSrcSet } from "@/lib/api";
import { Design, headingFont, headingWeight } from "@/lib/design";
import { Section, Tone, videoEmbed } from "@/lib/pages";

type Props<T extends Section["type"]> = { s: Extract<Section, { type: T }>; design: Design; prefix: string };
const FRAME = { soft: "rounded-3xl", sharp: "rounded-none", outlined: "rounded-md border-2 border-ink-900" } as const;
const SMALL_FRAME = { soft: "rounded-2xl", sharp: "rounded-none", outlined: "rounded-md border-2 border-ink-900" } as const;

const TONE: Record<Tone, { box: string; style?: React.CSSProperties; muted: string }> = {
  plain: { box: "", muted: "text-ink-600" },
  soft: { box: "px-5 py-8 sm:px-12 sm:py-14", style: { background: "color-mix(in srgb, var(--brand) 7%, transparent)" }, muted: "text-ink-600" },
  brand: { box: "px-5 py-8 sm:px-12 sm:py-14", style: { background: "var(--brand)", color: "var(--on-brand)" }, muted: "opacity-85" },
};

/** Internal links get the store's path prefix; outside links open in a new tab. */
function href(link: string, prefix: string) {
  return link.startsWith("/") ? `${prefix}${link}` : link;
}
const external = (link: string) => /^https:\/\//.test(link);

function Heading({ text, design, center, onBrand, small }: { text?: string | null; design: Design; center?: boolean; onBrand?: boolean; small?: boolean }) {
  if (!text) return null;
  return (
    <h2 className={`${headingFont()} ${headingWeight(design.tokens)} ${small ? "text-xl sm:text-3xl" : "text-2xl sm:text-4xl"} leading-tight ${center ? "text-center" : ""}`}
      style={onBrand || design.tokens.scheme === "dark" ? undefined : { color: "var(--brand-ink)" }}>{text}</h2>
  );
}

/** Paragraphs from plain text: blank lines split paragraphs, single line breaks are kept. */
function Paragraphs({ text, className = "" }: { text?: string | null; className?: string }) {
  if (!text) return null;
  return <div className={`space-y-3 leading-relaxed ${className}`}>{text.split(/\n\s*\n/).map((p, i) => <p key={i} className="whitespace-pre-line">{p}</p>)}</div>;
}

function Button({ label, link, prefix, onBrand }: { label?: string | null; link?: string | null; prefix: string; onBrand?: boolean }) {
  if (!label || !link) return null;
  const ext = external(link);
  return (
    <a href={href(link, prefix)} {...(ext ? { target: "_blank", rel: "noopener noreferrer" } : {})}
      className="mt-6 inline-block px-6 py-3 text-sm font-bold shadow-sm transition hover:scale-[1.02]"
      style={{ borderRadius: "var(--btn-r)", ...(onBrand ? { background: "var(--on-brand)", color: "var(--brand)" } : { background: "var(--brand)", color: "var(--on-brand)" }) }}>
      {label}{ext && <span aria-hidden> ↗</span>}
    </a>
  );
}

function Shell({ tone = "plain", design, children, className = "" }: { tone?: Tone | null; design: Design; children: React.ReactNode; className?: string }) {
  const t = TONE[tone ?? "plain"];
  return <section className={`mb-10 sm:mb-16 ${t.box} ${tone && tone !== "plain" ? FRAME[design.tokens.frame] : ""} ${className}`} style={t.style}>{children}</section>;
}

/* ---------------------------------------------------------------- sections */
export function RichText({ s, design, prefix }: Props<"rich_text">) {
  const o = s.settings ?? {};
  if (!o.heading && !o.body) return null;
  // Phones can have their own alignment; computers use the main one.
  const desk = o.align ?? "left";
  const phone = o.mobile_align ?? desk;
  const align = `${phone === "center" ? "mx-auto text-center" : "text-left"} ${desk === "center" ? "sm:mx-auto sm:text-center" : "sm:mx-0 sm:text-left"}`;
  const brand = o.tone === "brand";
  return (
    <Shell tone={o.tone} design={design}>
      <div className={`max-w-3xl ${align}`}>
        <Heading text={o.heading} design={design} onBrand={brand} />
        <Paragraphs text={o.body} className={`${o.heading ? "mt-4" : ""} text-base sm:text-lg ${TONE[o.tone ?? "plain"].muted}`} />
        <Button label={o.button} link={o.link} prefix={prefix} onBrand={brand} />
      </div>
    </Shell>
  );
}

export function ImageText({ s, design, prefix }: Props<"image_text">) {
  const o = s.settings ?? {};
  if (!o.image_url && !o.heading && !o.body) return null;
  const brand = o.tone === "brand";
  return (
    <Shell tone={o.tone} design={design}>
      <div className="grid items-center gap-5 sm:gap-8 md:grid-cols-2 md:gap-12">
        {o.image_url && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={mediaUrl(o.image_url)} srcSet={optimizedMediaSrcSet(o.image_url)} sizes="(max-width: 768px) 100vw, 50vw" alt={o.heading ?? ""} loading="lazy" decoding="async"
            className={`aspect-[4/3] w-full object-cover ${SMALL_FRAME[design.tokens.frame]} ${o.image_side === "right" ? "md:order-2" : ""}`} />
        )}
        <div className={o.image_url ? "" : "md:col-span-2 max-w-3xl"}>
          <Heading text={o.heading} design={design} onBrand={brand} />
          <Paragraphs text={o.body} className={`${o.heading ? "mt-4" : ""} ${TONE[o.tone ?? "plain"].muted}`} />
          <Button label={o.button} link={o.link} prefix={prefix} onBrand={brand} />
        </div>
      </div>
    </Shell>
  );
}

const COLS = { "2": "sm:grid-cols-2", "3": "sm:grid-cols-3", "4": "sm:grid-cols-4" } as const;
const SHAPE = { square: "aspect-square", portrait: "aspect-[4/5]", landscape: "aspect-[4/3]" } as const;

export function Gallery({ s, design, prefix }: Props<"gallery">) {
  const o = s.settings ?? {};
  const items = (s.blocks ?? []).filter((b) => b.type === "image" && b.settings?.image_url) as Extract<NonNullable<typeof s.blocks>[number], { type: "image" }>[];
  if (!items.length) return null;
  return (
    <Shell design={design}>
      {o.heading && <div className="mb-6"><Heading text={o.heading} design={design} small /></div>}
      <ul className={`grid gap-3 sm:gap-4 ${o.mobile_columns === "1" ? "grid-cols-1" : "grid-cols-2"} ${COLS[o.columns ?? "3"]}`}>
        {items.map((b) => {
          const st = b.settings!;
          const body = (
            <>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={mediaUrl(st.image_url!)} srcSet={optimizedMediaSrcSet(st.image_url!)} sizes="(max-width: 768px) 50vw, 25vw" alt={st.caption ?? ""} loading="lazy" decoding="async" className={`w-full object-cover ${SHAPE[o.shape ?? "square"]} ${SMALL_FRAME[design.tokens.frame]}`} />
              {st.caption && <figcaption className="mt-2 text-sm font-medium">{st.caption}</figcaption>}
            </>
          );
          return (
            <li key={b.id}>
              {st.link ? <a href={href(st.link, prefix)} {...(external(st.link) ? { target: "_blank", rel: "noopener noreferrer" } : {})} className="block transition hover:opacity-90"><figure>{body}</figure></a> : <figure>{body}</figure>}
            </li>
          );
        })}
      </ul>
    </Shell>
  );
}

export function Testimonials({ s, design }: Props<"testimonials">) {
  const o = s.settings ?? {};
  const items = (s.blocks ?? []).filter((b) => b.type === "quote" && b.settings?.quote) as Extract<NonNullable<typeof s.blocks>[number], { type: "quote" }>[];
  if (!items.length) return null;
  const brand = o.tone === "brand";
  return (
    <Shell tone={o.tone} design={design}>
      {o.heading && <div className="mb-8"><Heading text={o.heading} design={design} center onBrand={brand} small /></div>}
      <ul className={`grid gap-4 ${items.length === 1 ? "mx-auto max-w-2xl" : items.length === 2 ? "sm:grid-cols-2" : "sm:grid-cols-2 lg:grid-cols-3"}`}>
        {items.map((b) => (
          <li key={b.id} className={`flex flex-col p-6 ${SMALL_FRAME[design.tokens.frame]} ${brand ? "bg-white/10" : "bg-surface shadow-sm ring-1 ring-ink-100"}`}>
            <span aria-hidden className="font-display text-5xl leading-none" style={brand ? undefined : { color: "var(--brand-ink)" }}>&ldquo;</span>
            <blockquote className="mt-1 flex-1 whitespace-pre-line leading-relaxed">{b.settings!.quote}</blockquote>
            {(b.settings!.name || b.settings!.detail) && (
              <p className="mt-4 text-sm"><b>{b.settings!.name}</b>{b.settings!.name && b.settings!.detail && " · "}<span className={brand ? "opacity-80" : "text-ink-500"}>{b.settings!.detail}</span></p>
            )}
          </li>
        ))}
      </ul>
    </Shell>
  );
}

export function Faq({ s, design }: Props<"faq">) {
  const o = s.settings ?? {};
  const items = (s.blocks ?? []).filter((b) => b.type === "question" && b.settings?.question) as Extract<NonNullable<typeof s.blocks>[number], { type: "question" }>[];
  if (!items.length) return null;
  const brand = o.tone === "brand";
  return (
    <Shell tone={o.tone} design={design}>
      <div className="mx-auto max-w-3xl">
        {o.heading && <div className="mb-6"><Heading text={o.heading} design={design} center onBrand={brand} small /></div>}
        <div className={`divide-y ${brand ? "divide-white/20" : "divide-ink-200"}`}>
          {items.map((b) => (
            // <details> opens and closes without any JavaScript
            <details key={b.id} className="group py-4">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-semibold [&::-webkit-details-marker]:hidden">
                {b.settings!.question}
                <span aria-hidden className="text-xl transition group-open:rotate-45">+</span>
              </summary>
              <Paragraphs text={b.settings!.answer} className={`mt-3 text-sm ${TONE[o.tone ?? "plain"].muted}`} />
            </details>
          ))}
        </div>
      </div>
    </Shell>
  );
}

export function Video({ s, design }: Props<"video">) {
  const o = s.settings ?? {};
  const src = videoEmbed(o.url);
  if (!src) return null;
  return (
    <Shell design={design}>
      {o.heading && <div className="mb-6"><Heading text={o.heading} design={design} small /></div>}
      <div className={`relative aspect-video overflow-hidden bg-ink-900 ${FRAME[design.tokens.frame]}`}>
        <iframe src={src} title={o.heading || "Video"} loading="lazy" allow="encrypted-media; picture-in-picture; fullscreen" allowFullScreen
          referrerPolicy="strict-origin-when-cross-origin" className="absolute inset-0 h-full w-full" />
      </div>
      {o.caption && <p className="mt-3 text-sm text-ink-500">{o.caption}</p>}
    </Shell>
  );
}

export function Contact({ s, design }: Props<"contact">) {
  const o = s.settings ?? {};
  const wa = o.whatsapp?.replace(/[^\d]/g, "");
  const ways = [
    o.phone && { label: "Call", value: o.phone, href: `tel:${o.phone.replace(/[^\d+]/g, "")}` },
    wa && { label: "WhatsApp", value: o.whatsapp!, href: `https://wa.me/${wa}`, ext: true },
    o.email && { label: "Email", value: o.email, href: `mailto:${o.email}` },
  ].filter(Boolean) as { label: string; value: string; href: string; ext?: boolean }[];
  if (!o.heading && !o.body && !ways.length && !o.address) return null;
  const brand = o.tone === "brand";
  const muted = TONE[o.tone ?? "plain"].muted;
  return (
    <Shell tone={o.tone} design={design}>
      <div className="grid gap-8 md:grid-cols-[1.2fr_1fr]">
        <div>
          <Heading text={o.heading} design={design} onBrand={brand} small />
          <Paragraphs text={o.body} className={`${o.heading ? "mt-3" : ""} ${muted}`} />
          {ways.length > 0 && (
            <div className="mt-6 flex flex-wrap gap-2">
              {ways.map((w) => (
                <a key={w.label} href={w.href} {...(w.ext ? { target: "_blank", rel: "noopener noreferrer" } : {})}
                  className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-bold"
                  style={{ borderRadius: "var(--btn-r)", ...(brand ? { background: "var(--on-brand)", color: "var(--brand)" } : { background: "var(--brand)", color: "var(--on-brand)" }) }}>
                  {w.label}<span className="font-normal opacity-80">{w.value}</span>
                </a>
              ))}
            </div>
          )}
        </div>
        {(o.address || o.hours) && (
          <dl className={`space-y-4 text-sm ${muted}`}>
            {o.address && <div><dt className="font-semibold uppercase tracking-wider opacity-70">Address</dt><dd className="mt-1 whitespace-pre-line text-base">{o.address}</dd></div>}
            {o.hours && <div><dt className="font-semibold uppercase tracking-wider opacity-70">Opening hours</dt><dd className="mt-1 whitespace-pre-line text-base">{o.hours}</dd></div>}
          </dl>
        )}
      </div>
    </Shell>
  );
}

/** The content sections by type, for the home page renderer. */
export const CONTENT: Partial<Record<Section["type"], (p: { s: Section; design: Design; prefix: string }) => React.ReactNode>> = {
  rich_text: (p) => <RichText {...(p as Props<"rich_text">)} />,
  image_text: (p) => <ImageText {...(p as Props<"image_text">)} />,
  gallery: (p) => <Gallery {...(p as Props<"gallery">)} />,
  testimonials: (p) => <Testimonials {...(p as Props<"testimonials">)} />,
  faq: (p) => <Faq {...(p as Props<"faq">)} />,
  video: (p) => <Video {...(p as Props<"video">)} />,
  contact: (p) => <Contact {...(p as Props<"contact">)} />,
};

/** Whether a content section has anything to show (empty ones aren't drawn, so no empty marker either). */
export function hasContent(s: Section): boolean {
  const o = (s.settings ?? {}) as Record<string, unknown>;
  switch (s.type) {
    case "rich_text": return !!(o.heading || o.body);
    case "image_text": return !!(o.image_url || o.heading || o.body);
    case "gallery": return (s.blocks ?? []).some((b) => b.type === "image" && b.settings?.image_url);
    case "testimonials": return (s.blocks ?? []).some((b) => b.type === "quote" && b.settings?.quote);
    case "faq": return (s.blocks ?? []).some((b) => b.type === "question" && b.settings?.question);
    case "video": return !!videoEmbed(o.url as string);
    case "contact": return !!(o.heading || o.body || o.phone || o.whatsapp || o.email || o.address);
    default: return false;
  }
}
