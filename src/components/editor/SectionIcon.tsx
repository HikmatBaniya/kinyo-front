import type { SectionType } from "@/lib/pages";

/** Stroke icons for each section type: same size, weight and baseline everywhere (emojis rendered inconsistently). */
const PATHS: Record<SectionType, string> = {
  announcement: "M3 11v2a1 1 0 0 0 1 1h2l5 4V6L6 10H4a1 1 0 0 0-1 1zM15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13",
  header: "M3 5h18v5H3zM6 7.5h4M15 7.5h3M3 14h18M3 18h12",
  main: "M6 3h9l4 4v14H6zM14 3v5h5M9 12h7M9 16h7",
  footer: "M3 6h18M3 10h12M3 14h18v5H3zM6 16.5h4M15 16.5h3",
  banner: "M3 5h18v14H3zM3 15l5-4 4 3 3-2 6 4M15.5 9.5h.01",
  products: "M5 8h14l-1 12H6zM9 8V6a3 3 0 0 1 6 0v2",
  product_main: "M3 4h8v8H3zM14 5h7M14 9h5M3 16h18M3 20h10",
  related: "M3 4h7v7H3zM14 4h7v7h-7zM3 15h7v5H3zM14 15h7v5h-7z",
  collection_header: "M3 12V4h8l10 10-8 8L3 12zM7.5 7.5h.01",
  rich_text: "M5 5h14M12 5v14M9 19h6",
  image_text: "M3 6h9v12H3zM3 15l3-3 3 3 3-2M15 8h6M15 12h6M15 16h4",
  gallery: "M3 3h8v8H3zM13 3h8v8h-8zM3 13h8v8H3zM13 13h8v8h-8z",
  testimonials: "M4 5h16v11H9l-5 4zM8 9h8M8 12h5",
  faq: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM9.5 9a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .9-1 1.6v.6M12 17h.01",
  video: "M3 5h18v14H3zM10 9l5 3-5 3z",
  contact: "M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a1 1 0 0 1-1 1A16 16 0 0 1 4 5a1 1 0 0 1 1-1z",
};

export default function SectionIcon({ type, size = 16, className = "" }: { type: SectionType | string; size?: number; className?: string }) {
  const d = PATHS[type as SectionType] ?? "M4 4h16v16H4z";
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"
      aria-hidden className={`shrink-0 ${className}`}><path d={d} /></svg>
  );
}
