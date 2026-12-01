import { NextRequest, NextResponse } from "next/server";

const API = process.env.API_URL ?? "http://localhost:8000";

type Resolution = { kind: "dashboard" | "marketing" | "storefront" | "not_found" };

/** Tenant resolution (proposal 3.4.1): Host header -> route group. */
async function resolve(host: string): Promise<Resolution> {
  try {
    const r = await fetch(`${API}/v1/public/resolve?host=${encodeURIComponent(host)}`, {
      next: { revalidate: 15 },
    });
    if (r.ok) return r.json();
  } catch {}
  return { kind: "not_found" };
}

export async function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;
  if (pathname.startsWith("/_next") || /\.[a-z0-9]+$/i.test(pathname)) return NextResponse.next();

  const host = (req.headers.get("host") ?? "").toLowerCase();
  const bare = host.split(":")[0];
  // Internal route groups are not reachable by URL directly.
  if (/^\/(s|d|m)(\/|$)/.test(pathname)) return rewrite(req, "/s/not-found-page", host);

  const { kind } = await resolve(bare);
  const prefix = { dashboard: "/d", marketing: "/m", storefront: "/s", not_found: "" }[kind];
  if (!prefix) return rewrite(req, "/s/not-found-page", host);
  return rewrite(req, `${prefix}${pathname === "/" ? "" : pathname}`, host);
}

function rewrite(req: NextRequest, to: string, host: string) {
  const url = req.nextUrl.clone();
  url.pathname = to;
  const headers = new Headers(req.headers);
  headers.set("x-store-host", host);
  return NextResponse.rewrite(url, { request: { headers } });
}

export const config = { matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"] };
