"use client";
import { ReactNode, useCallback, useRef, useState } from "react";

type Opts = { title: string; message?: ReactNode; confirmLabel?: string; cancelLabel?: string; danger?: boolean };

/** Promise-based replacement for window.confirm. Render `dialog` once; `await ask({...})` resolves true/false. */
export function useConfirm() {
  const [opts, setOpts] = useState<Opts | null>(null);
  const resolver = useRef<(v: boolean) => void>(undefined);
  const ask = useCallback((o: Opts) => new Promise<boolean>((res) => { resolver.current = res; setOpts(o); }), []);
  const close = (v: boolean) => { resolver.current?.(v); resolver.current = undefined; setOpts(null); };
  const dialog = opts && (
    <div className="fixed inset-0 z-[110] flex items-end justify-center sm:items-center sm:p-4" role="alertdialog" aria-modal="true" aria-labelledby="confirm-title" onKeyDown={(e) => e.key === "Escape" && close(false)}>
      <button type="button" aria-label="Close" onClick={() => close(false)} className="dialog-fade absolute inset-0 cursor-default bg-ink-950/55 backdrop-blur-sm" />
      <div className="dialog-pop relative w-full max-w-md rounded-t-3xl bg-white p-6 shadow-2xl sm:rounded-3xl">
        <div className="flex gap-4">
          <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-lg font-bold ${opts.danger ? "bg-magenta-600/10 text-magenta-600" : "bg-marigold-500/15 text-marigold-600"}`}>!</div>
          <div className="min-w-0">
            <h2 id="confirm-title" className="font-display text-lg font-bold text-ink-900">{opts.title}</h2>
            {opts.message && <div className="mt-1.5 text-sm text-ink-600">{opts.message}</div>}
          </div>
        </div>
        <div className="mt-6 flex justify-end gap-2">
          <button type="button" onClick={() => close(false)} className="rounded-xl border border-ink-200 px-4 py-2.5 text-sm font-semibold text-ink-700 hover:bg-ink-50">{opts.cancelLabel ?? "Go back"}</button>
          <button type="button" autoFocus onClick={() => close(true)} className={`rounded-xl px-4 py-2.5 text-sm font-semibold text-white ${opts.danger ? "bg-magenta-600 hover:bg-magenta-700" : "bg-ink-900 hover:bg-ink-800"}`}>{opts.confirmLabel ?? "Confirm"}</button>
        </div>
      </div>
    </div>
  );
  return { ask, dialog };
}
