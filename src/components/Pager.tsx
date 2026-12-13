"use client";
import { useEffect, useState } from "react";

/** Client-side paging over a list. Resets to page 1 whenever `resetKey` changes. */
export function usePager<T>(rows: T[], resetKey: unknown = null, initialSize = 10) {
  const [page, setPage] = useState(1);
  const [size, setSize] = useState(initialSize);
  useEffect(() => setPage(1), [resetKey, size]);
  const pages = Math.max(1, Math.ceil(rows.length / size));
  const cur = Math.min(page, pages);
  return { page: cur, pages, size, setPage, setSize, total: rows.length, slice: rows.slice((cur - 1) * size, cur * size) };
}

type Props = { page: number; pages: number; size: number; total: number; setPage: (n: number) => void; setSize: (n: number) => void; hasMore?: boolean; onMore?: () => void; busy?: boolean };

export default function Pager({ page, pages, size, total, setPage, setSize, hasMore, onMore, busy }: Props) {
  if (!total) return null;
  const last = page >= pages;
  const btn = "rounded-lg border border-ink-200 px-3 py-1.5 font-medium hover:bg-ink-50 disabled:opacity-40";
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-ink-100 px-5 py-3 text-sm text-ink-600">
      <div className="flex items-center gap-2">
        <span>Showing {(page - 1) * size + 1}–{Math.min(page * size, total)} of {total}{hasMore ? "+" : ""}</span>
        <select value={size} onChange={(e) => setSize(Number(e.target.value))} aria-label="Rows per page" className="h-8 rounded-lg border border-ink-200 bg-white px-2 text-xs">
          {[10, 25, 50, 100].map((n) => <option key={n} value={n}>{n} / page</option>)}
        </select>
      </div>
      <div className="flex items-center gap-1">
        <button type="button" disabled={page <= 1} onClick={() => setPage(page - 1)} className={btn}>Prev</button>
        <span className="px-2 tabular-nums">{page} / {pages}{hasMore ? "+" : ""}</span>
        <button type="button" disabled={busy || (last && !hasMore)} onClick={() => { if (last && hasMore) { onMore?.(); setPage(page + 1); } else setPage(page + 1); }} className={btn}>{busy ? "Loading…" : "Next"}</button>
      </div>
    </div>
  );
}
