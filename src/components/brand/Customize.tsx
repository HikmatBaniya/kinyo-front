"use client";
import { useEffect, useState } from "react";
import { mediaUrl } from "@/lib/api";
import {
  Design, DesignOverrides, FONT_LABEL, FONT_STACK, Font, OPTIONS, Sections, TEMPLATES, TemplateId, Tokens,
} from "@/lib/design";
import { allFontClasses } from "@/lib/fonts";

/* ------------------------------------------------------------------ labels */
const LABEL: Record<string, string> = {
  light: "Light", dark: "Dark",
  soft: "Soft", sharp: "Sharp", outlined: "Outlined",
  pill: "Pill", boxed: "Boxed", rounded: "Rounded", square: "Square",
  brand: "Brand colour",
  portrait: "Portrait", tall: "Tall", landscape: "Wide",
  classic: "Classic", centered: "Centred", bar: "Colour bar", minimal: "Minimal",
  title: "Simple title", featured: "Featured product", block: "Colour block", statement: "Big store name",
  standard: "Standard", editorial: "Editorial", bold: "Bold", framed: "Framed", overlay: "Overlay",
  comfortable: "3 across", airy: "2 across, roomy", dense: "4 across", large: "2 across, big",
  simple: "Simple",
};
const ANNOUNCE_LABEL = { brand: "Brand colour", dark: "Dark" } as const;

/** Page colours that suit each scheme (free colour choice could make text unreadable). */
const PAGES: Record<"light" | "dark", string[]> = {
  light: ["#ffffff", "#f6f7fb", "#faf7f2", "#f4efe6", "#fdf2f6", "#f1f7f1", "#fffbea", "#f0f6ff"],
  dark: ["#0c0c0e", "#0f1230", "#111827", "#1a1410", "#0d1f17", "#1c1024"],
};
const ACCENTS = ["#f2a900", "#ff5a5f", "#22c55e", "#38bdf8", "#a78bfa", "#f97316", "#14183a", "#ffffff"];

/* ----------------------------------------------------------- overrides */
/**
 * Set one value. A value equal to the template's own is removed, so only real changes are kept
 * and a store keeps following its template for everything it hasn't changed.
 */
export function withToken<K extends keyof Tokens>(o: DesignOverrides, template: TemplateId, k: K, v: Tokens[K]): DesignOverrides {
  const tokens = { ...o.tokens };
  if (TEMPLATES[template].design.tokens[k] === v) delete tokens[k]; else tokens[k] = v;
  return clean({ ...o, tokens });
}
export function withSection<K extends keyof Sections>(o: DesignOverrides, template: TemplateId, k: K, v: Sections[K]): DesignOverrides {
  const sections = { ...o.sections };
  if (TEMPLATES[template].design.sections[k] === v) delete sections[k]; else sections[k] = v;
  return clean({ ...o, sections });
}
function clean(o: DesignOverrides): DesignOverrides {
  const r: DesignOverrides = {};
  if (o.tokens && Object.keys(o.tokens).length) r.tokens = o.tokens;
  if (o.sections && Object.keys(o.sections).length) r.sections = o.sections;
  return r;
}
export const changeCount = (o: DesignOverrides) => Object.keys(o.tokens ?? {}).length + Object.keys(o.sections ?? {}).length;

/* ------------------------------------------------------------- the panel */
type Props = { template: TemplateId; design: Design; overrides: DesignOverrides; onChange: (o: DesignOverrides) => void; logoColours: string[] };

/** Fine-tune the chosen template: fonts, colours, shapes and layout. */
export default function Customize({ template, design: d, overrides: o, onChange, logoColours }: Props) {
  const k = d.tokens, s = d.sections;
  const tok = <K extends keyof Tokens>(key: K, v: Tokens[K]) => onChange(withToken(o, template, key, v));
  const sec = <K extends keyof Sections>(key: K, v: Sections[K]) => onChange(withSection(o, template, key, v));
  const changedT = (key: keyof Tokens) => !!o.tokens && key in o.tokens;
  const changedS = (key: keyof Sections) => !!o.sections && key in o.sections;
  const scheme = (v: "light" | "dark") => {
    // A scheme needs a page colour that suits it; keep the template's own when it does.
    const base = TEMPLATES[template].design.tokens;
    const page = base.scheme === v ? base.page : PAGES[v][0];
    onChange(withToken(withToken(o, template, "scheme", v), template, "page", page));
  };

  return (
    <div className={`space-y-6 ${allFontClasses}`}>
      <Group title="Fonts">
        <div className="grid gap-4 sm:grid-cols-2">
          <FontPick label="Headings" value={k.headingFont} changed={changedT("headingFont")} onChange={(v) => tok("headingFont", v)} sample="Winter collection" />
          <FontPick label="Body text" value={k.bodyFont} changed={changedT("bodyFont")} onChange={(v) => tok("bodyFont", v)} sample="Handmade in the hills" />
        </div>
      </Group>

      <Group title="Colours">
        <Row label="Page style" changed={changedT("scheme")}>
          <Seg value={k.scheme} options={OPTIONS.scheme} onChange={scheme} />
        </Row>
        <Row label="Page background" changed={changedT("page")}>
          <Swatches value={k.page} colours={PAGES[k.scheme]} onChange={(v) => tok("page", v)} />
        </Row>
        <Row label="Accent" hint="Badges, price tags, cart count" changed={changedT("accent")}>
          <Swatches value={k.accent} colours={[...new Set([...logoColours, ...ACCENTS])]} onChange={(v) => tok("accent", v)} custom />
        </Row>
        <Row label="Announcement bar" changed={changedT("announce")}>
          <Seg value={k.announce} options={OPTIONS.announce} labels={ANNOUNCE_LABEL} onChange={(v) => tok("announce", v)} />
        </Row>
      </Group>

      <Group title="Shapes">
        <Row label="Corners" changed={changedT("radius")}>
          <div className="flex items-center gap-3">
            <input type="range" min={0} max={24} step={2} value={k.radius} onChange={(e) => tok("radius", Number(e.target.value))} aria-label="Corner roundness" className="w-40 accent-ink-900" />
            <span className="w-10 font-mono text-xs text-ink-500">{k.radius}px</span>
          </div>
        </Row>
        <Row label="Buttons" changed={changedT("button")}><Seg value={k.button} options={OPTIONS.button} onChange={(v) => tok("button", v)} /></Row>
        <Row label="Product photos" changed={changedT("image")}><Seg value={k.image} options={OPTIONS.image} onChange={(v) => tok("image", v)} /></Row>
        <Row label="Filter chips" changed={changedT("controls")}><Seg value={k.controls} options={OPTIONS.controls} onChange={(v) => tok("controls", v)} /></Row>
        <Row label="Banner edge" changed={changedT("frame")}><Seg value={k.frame} options={OPTIONS.frame} onChange={(v) => tok("frame", v)} /></Row>
      </Group>

      <Group title="Layout">
        <Row label="Header" changed={changedS("header")}><Seg value={s.header} options={OPTIONS.header} onChange={(v) => sec("header", v)} /></Row>
        <Row label="Above products" changed={changedS("intro")}><Seg value={s.intro} options={OPTIONS.intro} onChange={(v) => sec("intro", v)} /></Row>
        <Row label="Product cards" changed={changedS("card")}><Seg value={s.card} options={OPTIONS.card} onChange={(v) => sec("card", v)} /></Row>
        <Row label="Product grid" changed={changedS("grid")}><Seg value={s.grid} options={OPTIONS.grid} onChange={(v) => sec("grid", v)} /></Row>
        <Row label="Footer" changed={changedS("footer")}><Seg value={s.footer} options={OPTIONS.footer} onChange={(v) => sec("footer", v)} /></Row>
      </Group>
    </div>
  );
}

/* --------------------------------------------------------------- controls */
function Group({ title, children }: { title: string; children: React.ReactNode }) {
  return <div><p className="mb-3 text-xs font-bold uppercase tracking-wider text-ink-400">{title}</p><div className="space-y-3">{children}</div></div>;
}

function Row({ label, hint, changed, children }: { label: string; hint?: string; changed: boolean; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-4">
      <div className="w-40 shrink-0">
        <p className="flex items-center gap-1.5 text-sm font-medium text-ink-800">
          {label}{changed && <span className="h-1.5 w-1.5 rounded-full bg-marigold-500" title="Changed from the template" aria-label="changed" />}
        </p>
        {hint && <p className="text-xs text-ink-400">{hint}</p>}
      </div>
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
}

function Seg<T extends string>({ value, options, onChange, labels }: { value: T; options: readonly T[]; onChange: (v: T) => void; labels?: Record<string, string> }) {
  return (
    <div className="flex flex-wrap gap-1.5" role="radiogroup">
      {options.map((v) => (
        <button key={v} type="button" role="radio" aria-checked={value === v} onClick={() => onChange(v)}
          className={`rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition ${value === v ? "border-ink-900 bg-ink-900 text-white" : "border-ink-200 bg-white text-ink-700 hover:border-ink-400"}`}>
          {(labels ?? LABEL)[v] ?? v}
        </button>
      ))}
    </div>
  );
}

export function Swatches({ value, colours, onChange, custom }: { value: string; colours: string[]; onChange: (v: string) => void; custom?: boolean }) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      {colours.map((c) => (
        <button key={c} type="button" aria-label={`Use ${c}`} aria-pressed={value.toLowerCase() === c.toLowerCase()} onClick={() => onChange(c)}
          className={`h-7 w-7 rounded-full border border-ink-200 ring-offset-2 transition hover:scale-110 ${value.toLowerCase() === c.toLowerCase() ? "ring-2 ring-ink-900" : ""}`} style={{ background: c }} />
      ))}
      {custom && (
        <label className="flex items-center gap-1.5 rounded-full border border-ink-200 bg-white py-0.5 pl-0.5 pr-2.5 text-[11px] font-semibold text-ink-600">
          <input type="color" aria-label="Custom colour" value={value} onChange={(e) => onChange(e.target.value)} className="h-6 w-6 cursor-pointer rounded-full border-0 bg-transparent p-0" />
          <span className="font-mono uppercase">{value}</span>
        </label>
      )}
    </div>
  );
}

function FontPick({ label, value, onChange, changed, sample }: { label: string; value: Font; onChange: (v: Font) => void; changed: boolean; sample: string }) {
  return (
    <label className="block">
      <span className="mb-1.5 flex items-center gap-1.5 text-sm font-medium text-ink-800">
        {label}{changed && <span className="h-1.5 w-1.5 rounded-full bg-marigold-500" aria-label="changed" />}
      </span>
      <select value={value} onChange={(e) => onChange(e.target.value as Font)}
        className="w-full rounded-xl border border-ink-200 bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ink-900">
        {OPTIONS.font.map((f) => <option key={f} value={f}>{FONT_LABEL[f]}</option>)}
      </select>
      <span className="mt-2 block truncate text-lg text-ink-900" style={{ fontFamily: FONT_STACK[value] }}>{sample}</span>
    </label>
  );
}

/* ------------------------------------------------------- logo colours */
/**
 * Main colours of the logo, most prominent first: pixels are grouped into coarse colour bins, and
 * bins are ranked by size with a bonus for colourful ones (so a white background doesn't win).
 */
export function useLogoColours(logo: string | null): string[] {
  const [colours, setColours] = useState<string[]>([]);
  useEffect(() => {
    if (!logo) { setColours([]); return; }
    let live = true;
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      try {
        const n = 48, c = document.createElement("canvas"); c.width = c.height = n;
        const g = c.getContext("2d", { willReadFrequently: true })!;
        g.drawImage(img, 0, 0, n, n);
        const px = g.getImageData(0, 0, n, n).data;
        const bins = new Map<number, { r: number; g: number; b: number; n: number }>();
        for (let i = 0; i < px.length; i += 4) {
          if (px[i + 3] < 128) continue; // transparent
          const key = (px[i] >> 4) << 8 | (px[i + 1] >> 4) << 4 | (px[i + 2] >> 4);
          const e = bins.get(key) ?? { r: 0, g: 0, b: 0, n: 0 };
          e.r += px[i]; e.g += px[i + 1]; e.b += px[i + 2]; e.n++; bins.set(key, e);
        }
        const total = [...bins.values()].reduce((t, e) => t + e.n, 0);
        // Under 3% of the logo is usually edge smoothing between two colours, not a colour of its own.
        const ranked = [...bins.values()].filter((e) => e.n >= total * 0.03).map((e) => {
          const r = e.r / e.n, gg = e.g / e.n, b = e.b / e.n;
          const max = Math.max(r, gg, b), min = Math.min(r, gg, b);
          const sat = max === 0 ? 0 : (max - min) / max;
          const plain = max > 235 && sat < 0.1; // near white
          return { rgb: [r, gg, b], score: e.n * (0.3 + sat) * (plain ? 0.05 : 1) };
        }).sort((a, b) => b.score - a.score);
        const out: number[][] = [];
        for (const { rgb } of ranked) {
          if (out.every((o) => Math.hypot(o[0] - rgb[0], o[1] - rgb[1], o[2] - rgb[2]) > 60)) out.push(rgb);
          if (out.length === 4) break;
        }
        if (live) setColours(out.map((v) => "#" + v.map((x) => Math.round(x).toString(16).padStart(2, "0")).join("")));
      } catch { if (live) setColours([]); } // canvas blocked (image not shared with CORS)
    };
    img.onerror = () => live && setColours([]);
    img.src = mediaUrl(logo);
    return () => { live = false; };
  }, [logo]);
  return colours;
}
