"use client";
import { useMemo, useState } from "react";
import { PremiumTag } from "@/components/PlanSummary";
import { Empty, Panel, Skel } from "@/components/ui";
import { formatPrice } from "@/lib/api";
import { call, useLoad } from "@/lib/client";
import map from "@/lib/nepal-map.json";

type Stat = { orders: number; sales: number; customers: number; avg_order: number; share: number; cancel_rate: number | null; delivered: number };
type Loc = {
  from: string; to: string;
  provinces: (Stat & { code: string; name: string })[];
  districts: (Stat & { name: string; province: string })[];
  cities: { city: string; district: string | null; province: string | null; orders: number; sales: number }[];
  unknown: Stat & { examples: string[] };
};
type Level = "province" | "district";
type Metric = "sales" | "orders" | "customers";

// sequential marigold scale, light to dark; index 0 = no orders
const SCALE = ["#f1f2f7", "#fff1cc", "#ffd77a", "#ffc233", "#f2a900", "#b97f00"];
const PROVINCE_NAMES = Object.fromEntries(map.provinces.map((p) => [p.code, p.name]));
const fmt = (m: Metric, v: number) => (m === "sales" ? formatPrice(v) : v.toLocaleString("en-IN"));
const METRIC_LABEL: Record<Metric, string> = { sales: "Sales", orders: "Orders", customers: "Customers" };

function shade(v: number, max: number) {
  if (!v || !max) return SCALE[0];
  return SCALE[Math.min(5, 1 + Math.floor((Math.sqrt(v / max)) * 4.999))];  // sqrt so small places still show
}

/** Teaser shown on plans without Full analytics: the map outline, no data. */
function Locked() {
  return (
    <Panel className="relative overflow-hidden p-5 sm:p-6">
      <h2 className="text-base font-bold">Where your orders come from<PremiumTag /></h2>
      <svg viewBox={map.viewBox} className="mt-4 w-full opacity-40 blur-[1.5px]" aria-hidden>
        {map.districts.map((d, i) => <path key={d.name} d={d.d} fill={SCALE[(i * 7) % 5 + 1]} stroke="#fff" strokeWidth={0.8} />)}
      </svg>
      <div className="absolute inset-0 grid place-items-center p-6">
        <div className="max-w-sm rounded-2xl bg-white/95 p-5 text-center shadow-lg">
          <p className="font-display text-lg font-bold">See sales across Nepal</p>
          <p className="mt-1 text-sm text-ink-600">A map of your orders by province and district, with the top cities, customers and cancellations in each. Part of Full analytics.</p>
          <p className="mt-3 text-xs text-ink-500">Compare plans under Billing.</p>
        </div>
      </div>
    </Panel>
  );
}

export default function Locations({ storeId, qs, locked }: { storeId: string; qs: string | null; locked: boolean }) {
  const { data, error } = useLoad(() => (!locked && qs ? call<Loc>(`/store/analytics/locations?${qs}`, { storeId }) : Promise.resolve(null)), [storeId, qs, locked]);
  const [level, setLevel] = useState<Level>("district");
  const [metric, setMetric] = useState<Metric>("sales");
  const [hover, setHover] = useState<string | null>(null);
  const [picked, setPicked] = useState<string | null>(null);

  const byDistrict = useMemo(() => Object.fromEntries((data?.districts ?? []).map((d) => [d.name, d])), [data]);
  const byProvince = useMemo(() => Object.fromEntries((data?.provinces ?? []).map((p) => [p.code, p])), [data]);
  const max = useMemo(() => Math.max(0, ...(level === "district" ? data?.districts ?? [] : data?.provinces ?? []).map((x) => x[metric])), [data, level, metric]);

  if (locked) return <Locked />;
  if (error) return <Panel className="p-5 text-sm text-magenta-600">{error}</Panel>;
  if (!data) return <Panel className="p-5 sm:p-6"><Skel className="h-5 w-56" /><Skel className="mt-5 h-72 !rounded-2xl" /></Panel>;

  const placed = data.provinces.reduce((s, p) => s + p.orders, 0);
  const total = placed + data.unknown.orders;
  const focus = hover ?? picked;  // district name, or province code
  const info = focus ? (level === "district" ? byDistrict[focus] : byProvince[focus]) : null;
  const focusLabel = focus ? (level === "district" ? `${focus}, ${PROVINCE_NAMES[map.districts.find((d) => d.name === focus)?.province ?? ""]}` : `${PROVINCE_NAMES[focus]} Province`) : "";
  const pickedCities = picked && level === "district" ? data.cities.filter((c) => c.district === picked) : picked ? data.cities.filter((c) => c.province === PROVINCE_NAMES[picked]) : [];

  return (
    <Panel className="p-5 sm:p-6">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-bold">Where your orders come from</h2>
          <p className="text-xs text-ink-500">{total ? `${placed} of ${total} orders placed on the map from the city customers typed.` : "No orders in this period."}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <div role="tablist" aria-label="Map level" className="flex gap-1 rounded-xl bg-ink-100 p-1 text-sm font-semibold">
            {(["province", "district"] as Level[]).map((l) => (
              <button key={l} role="tab" aria-selected={level === l} onClick={() => { setLevel(l); setPicked(null); }}
                className={`rounded-lg px-3 py-1.5 ${level === l ? "bg-white shadow-sm" : "text-ink-500 hover:text-ink-900"}`}>{l === "province" ? "Provinces" : "Districts"}</button>
            ))}
          </div>
          <div role="tablist" aria-label="Map shows" className="flex gap-1 rounded-xl bg-ink-100 p-1 text-sm font-semibold">
            {(Object.keys(METRIC_LABEL) as Metric[]).map((m) => (
              <button key={m} role="tab" aria-selected={metric === m} onClick={() => setMetric(m)}
                className={`rounded-lg px-3 py-1.5 ${metric === m ? "bg-white shadow-sm" : "text-ink-500 hover:text-ink-900"}`}>{METRIC_LABEL[m]}</button>
            ))}
          </div>
        </div>
      </div>

      {!total ? <Empty icon="chart" title="Nothing to map yet" text="Orders show up here by the city customers enter at checkout." /> : (
        <div className="grid gap-6 xl:grid-cols-[1fr_300px]">
          <div className="relative">
            <svg viewBox={map.viewBox} className="w-full" role="img" aria-label={`Map of Nepal coloured by ${METRIC_LABEL[metric].toLowerCase()} per ${level}`} onMouseLeave={() => setHover(null)}>
              {map.districts.map((d) => {
                const v = level === "district" ? byDistrict[d.name]?.[metric] ?? 0 : byProvince[d.province]?.[metric] ?? 0;
                const key = level === "district" ? d.name : d.province;
                const on = focus === key;
                return (
                  <path key={d.name} d={d.d} fill={shade(v, max)} stroke={level === "district" ? "#fff" : shade(v, max)} strokeWidth={0.8}
                    className="cursor-pointer transition-opacity" opacity={focus && !on ? 0.55 : 1}
                    onMouseEnter={() => setHover(key)} onClick={() => setPicked(picked === key ? null : key)}>
                    <title>{level === "district" ? d.name : PROVINCE_NAMES[d.province]}: {fmt(metric, v)}</title>
                  </path>
                );
              })}
              {map.provinces.map((p) => <path key={p.code} d={p.d} fill="none" stroke="#14183a" strokeWidth={focus === p.code ? 3 : 1.6} pointerEvents="none" />)}
              {level === "province" && map.provinces.map((p) => (
                <text key={p.code} x={p.c[0]} y={p.c[1]} textAnchor="middle" fontSize="15" fontWeight="700" fill="#14183a" pointerEvents="none">{p.name}</text>
              ))}
            </svg>
            <div className="mt-2 flex items-center gap-2 text-[11px] text-ink-500">
              <span>Less</span>{SCALE.slice(1).map((c) => <span key={c} className="h-2.5 w-6 rounded-sm" style={{ background: c }} />)}<span>More {METRIC_LABEL[metric].toLowerCase()}</span>
              <span className="ml-auto">Boundaries: geoJSON-Nepal (MIT)</span>
            </div>
          </div>

          {/* side panel: hovered/picked place, else the province ranking */}
          <div className="min-w-0">
            {info || focus ? (
              <div className="rounded-2xl border border-ink-100 bg-ink-50/50 p-4">
                <p className="text-xs font-bold uppercase tracking-wider text-ink-500">{level === "district" ? "District" : "Province"}</p>
                <p className="font-display text-lg font-bold">{focusLabel}</p>
                {info ? (
                  <dl className="mt-3 grid grid-cols-2 gap-3 text-sm">
                    {([["Sales", formatPrice(info.sales)], ["Orders", info.orders], ["Customers", info.customers], ["Average order", formatPrice(info.avg_order)],
                      ["Share of sales", `${info.share}%`], ["Cancelled", info.cancel_rate == null ? "–" : `${info.cancel_rate}%`]] as const).map(([k, v]) => (
                      <div key={k}><dt className="text-xs text-ink-500">{k}</dt><dd className="tnum font-semibold">{v}</dd></div>
                    ))}
                  </dl>
                ) : <p className="mt-2 text-sm text-ink-500">No orders from here in this period.</p>}
                {pickedCities.length > 0 && (
                  <div className="mt-4 border-t border-ink-100 pt-3">
                    <p className="mb-1.5 text-xs font-bold uppercase tracking-wider text-ink-500">Cities</p>
                    <ul className="space-y-1 text-sm">{pickedCities.slice(0, 6).map((c) => <li key={c.city} className="flex justify-between gap-2"><span className="truncate">{c.city}</span><span className="tnum shrink-0 text-ink-600">{formatPrice(c.sales)}</span></li>)}</ul>
                  </div>
                )}
                {!hover && picked && <button type="button" onClick={() => setPicked(null)} className="mt-3 text-xs font-semibold text-ink-500 hover:text-ink-900">Clear selection</button>}
              </div>
            ) : (
              <>
                <p className="mb-2 text-xs font-bold uppercase tracking-wider text-ink-500">Provinces</p>
                <ul className="space-y-2.5">
                  {map.provinces.map((p) => byProvince[p.code] ?? { code: p.code, name: p.name, sales: 0, orders: 0, customers: 0, share: 0 })
                    .sort((a, b) => b[metric] - a[metric]).map((p) => (
                      <li key={p.code}>
                        <button type="button" onClick={() => { setLevel("province"); setPicked(p.code); }} className="w-full text-left text-sm">
                          <span className="flex justify-between"><span className="font-medium">{p.name}</span><span className="tnum font-semibold">{fmt(metric, p[metric])}</span></span>
                          <span className="mt-1 block h-1.5 rounded-full bg-ink-100"><span className="block h-full rounded-full bg-marigold-500" style={{ width: `${max ? (p[metric] / Math.max(...data.provinces.map((x) => x[metric]), 1)) * 100 : 0}%` }} /></span>
                        </button>
                      </li>
                    ))}
                </ul>
                <p className="mt-3 text-xs text-ink-500">Hover or tap the map for details.</p>
              </>
            )}
          </div>
        </div>
      )}

      {total > 0 && (
        <div className="mt-6 grid gap-5 border-t border-ink-100 pt-5 lg:grid-cols-2">
          <div>
            <h3 className="mb-2 text-sm font-bold">Top districts</h3>
            <table className="w-full text-sm">
              <thead className="text-xs text-ink-500"><tr><th className="py-1 text-left font-medium">District</th><th className="text-right font-medium">Orders</th><th className="text-right font-medium">Sales</th><th className="text-right font-medium">Cancelled</th></tr></thead>
              <tbody className="divide-y divide-ink-100">
                {data.districts.slice(0, 8).map((d) => (
                  <tr key={d.name} className="cursor-pointer hover:bg-ink-50" onClick={() => { setLevel("district"); setPicked(d.name); }}>
                    <td className="py-1.5"><span className="font-medium">{d.name}</span> <span className="text-xs text-ink-500">{PROVINCE_NAMES[d.province]}</span></td>
                    <td className="tnum text-right">{d.orders}</td><td className="tnum text-right">{formatPrice(d.sales)}</td>
                    <td className="tnum text-right text-ink-500">{d.cancel_rate == null ? "–" : `${d.cancel_rate}%`}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div>
            <h3 className="mb-2 text-sm font-bold">Top cities</h3>
            <ul className="divide-y divide-ink-100 text-sm">
              {data.cities.slice(0, 8).map((c) => (
                <li key={c.city} className="flex items-center justify-between gap-3 py-1.5">
                  <span className="min-w-0 truncate"><span className="font-medium">{c.city}</span> <span className="text-xs text-ink-500">{c.district ?? "not matched"}</span></span>
                  <span className="tnum shrink-0">{formatPrice(c.sales)} <span className="text-xs text-ink-500">· {c.orders}</span></span>
                </li>
              ))}
            </ul>
            {data.unknown.orders > 0 && (
              <p className="mt-3 rounded-xl bg-ink-50 px-3 py-2 text-xs text-ink-600">
                {data.unknown.orders} order{data.unknown.orders === 1 ? "" : "s"} ({formatPrice(data.unknown.sales)}) couldn&apos;t be placed on the map
                {data.unknown.examples.length > 0 && <>, from: {data.unknown.examples.join(", ")}</>}.
              </p>
            )}
          </div>
        </div>
      )}
    </Panel>
  );
}
