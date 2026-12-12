"use client";
import { useState } from "react";
import { formatPrice } from "@/lib/api";

export type Point = { date: string; orders: number; sales: number; visitors: number };

/** Smooth area chart of daily sales with a hover readout. */
export default function SalesChart({ data }: { data: Point[] }) {
  const [hover, setHover] = useState<number | null>(null);
  const W = 640, H = 200, P = 8;
  const max = Math.max(...data.map((d) => d.sales), 1);
  const x = (i: number) => P + (i * (W - P * 2)) / Math.max(data.length - 1, 1);
  const y = (v: number) => H - P - (v / max) * (H - P * 2 - 16);
  const pts = data.map((d, i) => [x(i), y(d.sales)] as const);
  const line = pts.map(([a, b], i) => {
    if (!i) return `M${a},${b}`;
    const [pa, pb] = pts[i - 1]; const cx = (pa + a) / 2;
    return `C${cx},${pb} ${cx},${b} ${a},${b}`;
  }).join(" ");
  const h = hover !== null ? data[hover] : null;
  return (
    <div className="relative">
      <svg viewBox={`0 0 ${W} ${H}`} className="h-52 w-full" preserveAspectRatio="none" role="img" aria-label="Sales per day"
        onMouseLeave={() => setHover(null)}
        onMouseMove={(e) => { const r = e.currentTarget.getBoundingClientRect(); setHover(Math.round(((e.clientX - r.left) / r.width) * (data.length - 1))); }}>
        <defs><linearGradient id="area" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor="#F2A900" stopOpacity=".35" /><stop offset="1" stopColor="#F2A900" stopOpacity="0" /></linearGradient></defs>
        {[0.25, 0.5, 0.75].map((t) => <line key={t} x1="0" x2={W} y1={H * t} y2={H * t} stroke="#ecedf4" strokeDasharray="4 6" vectorEffect="non-scaling-stroke" />)}
        <path d={`${line} L${x(data.length - 1)},${H} L${x(0)},${H} Z`} fill="url(#area)" />
        <path d={line} fill="none" stroke="#14183a" strokeWidth="2.5" vectorEffect="non-scaling-stroke" strokeLinecap="round" />
        {hover !== null && <line x1={x(hover)} x2={x(hover)} y1="0" y2={H} stroke="#F2A900" strokeWidth="1.5" vectorEffect="non-scaling-stroke" />}
      </svg>
      {hover !== null && h && (
        <span className="pointer-events-none absolute h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white bg-marigold-500 shadow" style={{ left: `${(x(hover) / W) * 100}%`, top: `${(y(h.sales) / H) * 208}px` }} />
      )}
      <div className="mt-2 flex justify-between text-[11px] text-ink-400">
        {[data[0], data[Math.floor(data.length / 2)], data[data.length - 1]].map((d, i) => d && <span key={i}>{new Date(d.date + "T00:00").toLocaleDateString(undefined, { day: "numeric", month: "short" })}</span>)}
      </div>
      {h && (
        <div className="pointer-events-none absolute right-0 top-0 rounded-xl bg-ink-900 px-3 py-2 text-xs text-white shadow-lg">
          <p className="font-semibold">{new Date(h.date + "T00:00").toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short" })}</p>
          <p className="tnum">{formatPrice(h.sales)} · {h.orders} order{h.orders === 1 ? "" : "s"} · {h.visitors} visitor{h.visitors === 1 ? "" : "s"}</p>
        </div>
      )}
    </div>
  );
}
