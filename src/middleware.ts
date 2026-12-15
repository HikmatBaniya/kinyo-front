import { NextRequest, NextResponse } from "next/server";

const API = process.env.API_URL ?? "http://localhost:8765";
const PATH_MODE = process.env.NEXT_PUBLIC_ROUTING === "path";

type Resolution = { kind: "dashboard" | "marketing" | "storefront" | "not_found" };

/** Subdomain mode: ask the API which app a Host belongs to (proposal 3.4.1). */
async function resolve(host: string): Promise<Resolution> {
  try {
    const r = await fetch(`${API}/v1/public/resolve?host=${encodeURIComponent(host)}`, { next: { revalidate: 15 } });
    if (r.ok) return r.json();
  } catch {}
  return { kind: "not_found" };
}

export async function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;
  if (pathname.startsWith("/_next") || /\.[a-z0-9]+$/i.test(pathname)) return NextResponse.next();

  const host = (req.headers.get("host") ?? "").toLowerCase();
  // Internal route groups are not reachable by URL directly.
  if (/^\/(sf|dash|mkt)(\/|$)/.test(pathname)) return rewrite(req, "/sf/not-found-page", { host });

  // Provider callbacks and older links may include an internal `/dash` segment
  // after the public `/app` prefix. Normalize both public path-mode forms here.
  if (pathname === "/app" || pathname.startsWith("/app/")) {
    const internalPath = pathname.startsWith("/app/dash/") ? pathname.slice(4) : `/dash${pathname.slice(4)}`;
    return rewrite(req, internalPath, { host });
  }

  if (PATH_MODE) {
    if (pathname === "/") return rewrite(req, "/mkt", { host });
    if (pathname === "/privacy" || pathname === "/terms") return rewrite(req, `/mkt${pathname}`, { host });
    const m = pathname.match(/^\/s\/([a-z0-9-]+)(\/.*)?$/);
    if (m) return rewrite(req, `/sf${m[2] ?? ""}`, { host, slug: m[1] });
    return rewrite(req, "/sf/not-found-page", { host });
  }

  const { kind } = await resolve(host.split(":")[0]);
  const prefix = { dashboard: "/dash", marketing: "/mkt", storefront: "/sf", not_found: "" }[kind];
  if (!prefix) return rewrite(req, "/sf/not-found-page", { host });
  return rewrite(req, `${prefix}${pathname === "/" ? "" : pathname}`, { host });
}

function rewrite(req: NextRequest, to: string, ctx: { host: string; slug?: string }) {
  const url = req.nextUrl.clone();
  url.pathname = to;
  const headers = new Headers(req.headers);
  headers.set("x-store-host", ctx.host);
  headers.delete("x-store-slug"); // never trust a client-sent value
  if (ctx.slug) headers.set("x-store-slug", ctx.slug);
  // Dashboard "preview before applying": ?kinyo_preview=<template>&kinyo_color=<hex>. Changes the look only; nothing is saved.
  headers.delete("x-preview");
  const tpl = req.nextUrl.searchParams.get("kinyo_preview");
  if (tpl && /^[a-z]{2,20}$/.test(tpl)) {
    const color = req.nextUrl.searchParams.get("kinyo_color") ?? "";
    headers.set("x-preview", JSON.stringify({ template: tpl, color: /^#[0-9a-fA-F]{6}$/.test(color) ? color : null }));
  }
  // Site editor preview: ?kinyo_draft=<token> shows unpublished pages. The API checks the token belongs to this store.
  headers.delete("x-page-draft");
  const draft = req.nextUrl.searchParams.get("kinyo_draft");
  if (draft && /^[\w.-]{20,2000}$/.test(draft)) headers.set("x-page-draft", draft);
  return NextResponse.rewrite(url, { request: { headers } });
}

export const config = { matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"] };
