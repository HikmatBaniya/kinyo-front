"use client";
import { useEffect } from "react";
import { setToken, takeNext } from "@/lib/client";
import { dash } from "@/lib/routes";
import { Spinner } from "@/components/ui";

/** Google sign-in lands here with #token=... or #error=... (the fragment never reaches a server). */
export default function AuthCallback() {
  useEffect(() => {
    const p = new URLSearchParams(window.location.hash.slice(1));
    window.history.replaceState(null, "", window.location.pathname); // drop the token from the address bar
    const token = p.get("token");
    if (token) { setToken(token); window.location.replace(takeNext() ?? dash("/")); return; }
    const error = p.get("error") ?? "Google sign-in failed. Please try again.";
    window.location.replace(`${dash("/login")}?error=${encodeURIComponent(error)}`);
  }, []);
  return (
    <div className="grid min-h-dvh place-items-center bg-ink-50 text-ink-600">
      <p className="inline-flex items-center gap-2 text-sm font-semibold"><Spinner /> Signing you in…</p>
    </div>
  );
}
