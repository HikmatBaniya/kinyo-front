import { headers } from "next/headers";

/** Which store this request is for, set by the middleware. */
export async function getStoreCtx() {
  const h = await headers();
  const slug = h.get("x-store-slug");
  return { slug, host: h.get("x-store-host") ?? "", prefix: slug ? `/s/${slug}` : "" };
}
export type StoreCtx = Awaited<ReturnType<typeof getStoreCtx>>;
