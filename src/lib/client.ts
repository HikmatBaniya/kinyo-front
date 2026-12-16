"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { ApiError, BROWSER_API, User } from "./api";
import { dash } from "./routes";

/** Run an async action at most once at a time: `run` ignores calls while one is in flight. */
export function useBusy() {
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  const run = useCallback(async <T,>(fn: () => Promise<T>): Promise<T | undefined> => {
    if (lock.current) return undefined;
    lock.current = true; setBusy(true);
    try { return await fn(); } finally { lock.current = false; setBusy(false); }
  }, []);
  return [busy, run] as const;
}

const KEY = "kinyo_token";
export const LAST_STORE = "kinyo:last-store";
export const getToken = () => (typeof window === "undefined" ? null : localStorage.getItem(KEY));
const apiCache = new Map<string, { expires: number; value: unknown }>();
const apiPending = new Map<string, Promise<unknown>>();
// Keep recent dashboard GETs available while moving between pages. Explicit
// revalidation still happens on writes, so this is a navigation cache rather
// than a long-lived source of truth.
const API_CACHE_MS = 60_000;
let apiCacheEpoch = 0;
let lastFocusRevalidation = 0;
export function revalidateApiCache() { apiCache.clear(); apiPending.clear(); apiCacheEpoch += 1; }
export const setToken = (t: string | null) => {
  revalidateApiCache();
  if (t) localStorage.setItem(KEY, t);
  else localStorage.removeItem(KEY);
};

/** When the token stops being valid (seconds since epoch), read from the JWT; null if unreadable. */
function tokenExpiry(t: string): number | null {
  try {
    const b = t.split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
    const exp = JSON.parse(atob(b.padEnd(b.length + ((4 - (b.length % 4)) % 4), "="))).exp;
    return typeof exp === "number" ? exp : null;
  } catch { return null; }
}

let signingOut = false;
/** The session ended (expired or revoked): forget the token and go to the login page, coming back here after. */
export function sessionExpired() {
  if (typeof window === "undefined" || signingOut) return;
  signingOut = true;
  setToken(null);
  const login = dash("/login");
  const here = window.location.pathname + window.location.search;
  if (!here.startsWith(login)) setNext(here);
  window.location.href = `${login}?expired=1`;
}

// Sign out the moment the token runs out, even if the page is left open and idle.
if (typeof window !== "undefined") {
  const check = () => {
    const t = getToken();
    const exp = t ? tokenExpiry(t) : null;
    if (exp !== null && exp * 1000 <= Date.now()) sessionExpired();
  };
  window.setInterval(check, 30_000);
  window.addEventListener("focus", check);
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") check(); });
  check();
}

/** Where to go after signing in (e.g. back to an invite link). Same-site paths only. */
const NEXT = "kinyo:next";
export const setNext = (path: string) => sessionStorage.setItem(NEXT, path);
export function takeNext(): string | null {
  const n = typeof window === "undefined" ? null : sessionStorage.getItem(NEXT);
  if (n) sessionStorage.removeItem(NEXT);
  return n && n.startsWith("/") && !n.startsWith("//") ? n : null;
}

export async function call<T>(path: string, opts: { method?: string; body?: unknown; storeId?: string; cache?: boolean } = {}): Promise<T> {
  const method = opts.method ?? (opts.body ? "POST" : "GET");
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  const token = getToken();
  if (token) headers.Authorization = `Bearer ${token}`;
  if (opts.storeId) headers["X-Store-Id"] = opts.storeId;
  const cacheable = method === "GET" && opts.cache !== false;
  const cacheKey = `${token ?? "anonymous"}:${opts.storeId ?? ""}:${BROWSER_API}/v1${path}`;
  const requestEpoch = apiCacheEpoch;
  if (cacheable) {
    const cached = apiCache.get(cacheKey);
    if (cached && cached.expires > Date.now()) return structuredClone(cached.value) as T;
    const pending = apiPending.get(cacheKey);
    if (pending) return structuredClone(await pending) as T;
  }
  const request = (async () => {
    const r = await fetch(`${BROWSER_API}/v1${path}`, {
      method, headers, body: opts.body ? JSON.stringify(opts.body) : undefined,
    });
    if (!r.ok) {
      // signed-in page lost its session (expired, revoked, or signed out in another tab); auth forms handle their own 401s
      if (r.status === 401 && (token || !path.startsWith("/auth/"))) sessionExpired();
      const data = await r.json().catch(() => ({}));
      const d = data.detail;
      const msg = typeof d === "string" ? d : d && typeof d.message === "string" ? d.message : Array.isArray(d) ? d.map((e: { loc: string[]; msg: string }) => `${e.loc.slice(1).join(".")}: ${e.msg}`).join("; ") : "Request failed";
      throw new ApiError(r.status, msg);
    }
    if (method !== "GET") {
      // A successful write can affect several cached views (orders, overview,
      // analytics, etc.); invalidate before storing the write response.
      revalidateApiCache();
    }
    if (r.status === 204) return undefined;
    const data = await r.json().catch(() => ({}));
    if (cacheable && requestEpoch === apiCacheEpoch) apiCache.set(cacheKey, { expires: Date.now() + API_CACHE_MS, value: data });
    return data;
  })();
  if (cacheable) apiPending.set(cacheKey, request);
  try { return structuredClone(await request) as T; }
  finally { if (apiPending.get(cacheKey) === request) apiPending.delete(cacheKey); }
}

export async function uploadImage(file: File, storeId: string): Promise<string> {
  const fd = new FormData();
  fd.append("file", file);
  const r = await fetch(`${BROWSER_API}/v1/store/uploads`, { method: "POST", headers: { Authorization: `Bearer ${getToken()}`, "X-Store-Id": storeId }, body: fd });
  if (r.status === 401) sessionExpired();
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw new ApiError(r.status, typeof data.detail === "string" ? data.detail : "Upload failed");
  return data.url as string;
}

const USER_CHANGED = "kinyo:user";

/** Tell every useUser() on the page (the sidebar, the profile page) that the account changed. */
export function userChanged(u: User) { window.dispatchEvent(new CustomEvent<User>(USER_CHANGED, { detail: u })); }

/** Loads the signed-in user or redirects to /login. Updates when userChanged() is called. */
export function useUser() {
  const [user, setUser] = useState<User | null>(null);
  useEffect(() => {
    if (!getToken()) { window.location.href = dash("/login"); return; }
    call<User>("/auth/me").then(setUser).catch(() => { setToken(null); window.location.href = dash("/login"); });
    const on = (e: Event) => setUser((e as CustomEvent<User>).detail);
    window.addEventListener(USER_CHANGED, on);
    return () => window.removeEventListener(USER_CHANGED, on);
  }, []);
  return user;
}

/** Upload a new profile photo; the server crops it square and sets it straight away. */
export async function uploadAvatar(file: File): Promise<User> {
  const fd = new FormData();
  fd.append("file", file);
  const r = await fetch(`${BROWSER_API}/v1/auth/me/avatar`, { method: "POST", headers: { Authorization: `Bearer ${getToken()}` }, body: fd });
  if (r.status === 401) sessionExpired();
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw new ApiError(r.status, typeof data.detail === "string" ? data.detail : "Upload failed");
  return data as User;
}

export function useLoad<T>(fn: () => Promise<T>, deps: unknown[] = []) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState("");
  const [tick, setTick] = useState(0);
  useEffect(() => {
    fn().then(setData).catch((e) => setError(e.message));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, tick]);
  useEffect(() => {
    const refresh = () => {
      if (document.visibilityState !== "visible" || Date.now() - lastFocusRevalidation < 5_000) return;
      lastFocusRevalidation = Date.now();
      // Do not discard cached dashboard data on every tab return. Entries have
      // a short TTL and writes invalidate them; retaining them avoids a burst
      // of duplicate requests after focusing the app.
      setTick((t) => t + 1);
    };
    window.addEventListener("focus", refresh);
    return () => window.removeEventListener("focus", refresh);
  }, []);
  return { data, error, reload: () => setTick((t) => t + 1) };
}

/** Same as uploadImage, but reports progress (0–1). Uses XHR because fetch has no upload progress. */
export function uploadImageWithProgress(file: File, storeId: string, onProgress: (p: number) => void, signal?: AbortSignal): Promise<string> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", `${BROWSER_API}/v1/store/uploads`);
    xhr.setRequestHeader("Authorization", `Bearer ${getToken()}`);
    xhr.setRequestHeader("X-Store-Id", storeId);
    xhr.upload.onprogress = (e) => { if (e.lengthComputable) onProgress(e.loaded / e.total); };
    xhr.onload = () => {
      let data: { url?: string; detail?: unknown } = {};
      try { data = JSON.parse(xhr.responseText); } catch {}
      if (xhr.status === 401) sessionExpired();
      if (xhr.status >= 200 && xhr.status < 300 && data.url) resolve(data.url);
      else reject(new ApiError(xhr.status, typeof data.detail === "string" ? data.detail : "Upload failed"));
    };
    xhr.onerror = () => reject(new ApiError(0, "Network error. Check your connection and try again."));
    xhr.onabort = () => reject(new ApiError(0, "Upload cancelled"));
    signal?.addEventListener("abort", () => xhr.abort());
    const fd = new FormData();
    fd.append("file", file);
    xhr.send(fd);
  });
}

/** Authenticated file download (e.g. the Excel export): fetches as a blob and saves it with the server's filename. */
export async function download(path: string, storeId: string, fallbackName: string): Promise<void> {
  const headers: Record<string, string> = { "X-Store-Id": storeId };
  const token = getToken();
  if (token) headers.Authorization = `Bearer ${token}`;
  const r = await fetch(`${BROWSER_API}/v1${path}`, { headers });
  if (r.status === 401 && token) sessionExpired();
  if (!r.ok) {
    const d = (await r.json().catch(() => ({}))).detail;
    throw new ApiError(r.status, typeof d === "string" ? d : d && typeof d.message === "string" ? d.message : "Download failed");
  }
  const cd = r.headers.get("Content-Disposition") ?? "";
  const star = /filename\*=UTF-8''([^;]+)/i.exec(cd)?.[1];
  const name = star ? decodeURIComponent(star) : /filename="?([^";]+)"?/i.exec(cd)?.[1] ?? fallbackName;
  const url = URL.createObjectURL(await r.blob());
  const a = Object.assign(document.createElement("a"), { href: url, download: name });
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}
