import { headers } from "next/headers";

/** Which store this request is for, set by the middleware. */
export async function getStoreCtx() {
  const h = await headers();
  const slug = h.get("x-store-slug");
  // The site editor's preview token rides along, so the draft styles show on every page of the preview.
  return { slug, host: h.get("x-store-host") ?? "", prefix: slug ? `/s/${slug}` : "", draft: h.get("x-page-draft") };
}
/** Template preview requested by the dashboard (see middleware), or null. */
export async function getPreview(): Promise<{ template: string; color: string | null } | null> {
  const raw = (await headers()).get("x-preview");
  try { return raw ? JSON.parse(raw) : null; } catch { return null; }
}

/** Site editor preview token (see middleware), or null. */
export async function getDraftToken(): Promise<string | null> {
  return (await headers()).get("x-page-draft");
}

export type StoreCtx = Awaited<ReturnType<typeof getStoreCtx>>;
