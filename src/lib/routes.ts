/**
 * Two routing modes, chosen at build time:
 *   subdomain (default): marketing at the root host, dashboard at app.<root>, each store at <slug>.<root>
 *   path (free hosting, one hostname): marketing at /, dashboard at /app, each store at /s/<slug>
 */
export const PATH_MODE = process.env.NEXT_PUBLIC_ROUTING === "path";
export const ROOT_URL = process.env.NEXT_PUBLIC_ROOT_URL ?? "http://localhost:3000"; // subdomain mode
export const APP_URL = process.env.NEXT_PUBLIC_APP_URL ?? "http://app.localhost:3000"; // subdomain mode

/** Dashboard link: dash("/login") is /app/login in path mode, /login on the app host. */
export const dash = (p = "/") => (PATH_MODE ? (p === "/" ? "/app" : `/app${p}`) : p);

/** Public address of a store, for "open store" links. Call from the browser or after hydration. */
export function storefrontUrl(slug: string): string {
  if (PATH_MODE) return `${typeof window === "undefined" ? "" : window.location.origin}/s/${slug}`;
  const u = new URL(ROOT_URL);
  return `${u.protocol}//${slug}.${u.host}`;
}
export function storefrontLabel(slug: string): string {
  if (PATH_MODE) return `${typeof window === "undefined" ? "" : window.location.host}/s/${slug}`;
  return `${slug}.${new URL(ROOT_URL).host}`;
}
export const marketingUrl = (p = "") => (PATH_MODE ? (p || "/") : `${ROOT_URL}${p}`);
export const appUrl = (p = "") => (PATH_MODE ? `/app${p}` : `${APP_URL}${p}`);
