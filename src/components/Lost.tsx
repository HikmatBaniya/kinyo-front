"use client";

import { useEffect, useState } from "react";

/** Shows the address the visitor actually typed (the server only sees the internal rewritten path). */
export function LostPath({ className = "" }: { className?: string }) {
  const [path, setPath] = useState<string | null>(null);
  useEffect(() => setPath(decodeURIComponent(window.location.pathname)), []);
  if (!path || path === "/") return null;
  return (
    <code className={`inline-block max-w-full truncate rounded-lg px-2.5 py-1 font-mono text-[13px] ${className}`}>{path}</code>
  );
}

/** Goes back when there is somewhere to go back to, otherwise to `fallback`. */
export function BackButton({ fallback, className = "", children = "Go back" }: { fallback: string; className?: string; children?: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={() => (window.history.length > 1 && document.referrer ? window.history.back() : window.location.assign(fallback))}
      className={className}
    >
      <svg viewBox="0 0 20 20" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M12.5 4.5 7 10l5.5 5.5" /></svg>
      {children}
    </button>
  );
}
