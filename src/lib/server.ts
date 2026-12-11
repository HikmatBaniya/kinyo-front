import { headers } from "next/headers";

/** Which store this request is for, set by the middleware. */
export async function getStoreCtx() {
  const h = await headers();
  const slug = h.get("x-store-slug");
  return { slug, host: h.get("x-store-host") ?? "", prefix: slug ? `/s/${slug}` : "" };
}
/** Template preview requested by the dashboard (see middleware), or null. */
export async function getPreview(): Promise<{ template: string; color: string | null } | null> {
  const raw = (await headers()).get("x-preview");
  try { return raw ? JSON.parse(raw) : null; } catch { return null; }
}

export type StoreCtx = Awaited<ReturnType<typeof getStoreCtx>>;
