"use client";
import { useState } from "react";
import type { Metric, Point } from "@/lib/insights";

const METRICS: { key: Metric; label: string }[] = [
  { key: "visits", label: "Visits" }, { key: "readers", label: "Readers" }, { key: "views", label: "Page views" }, { key: "reads", label: "Reads" },
];
const niceMax = (n: number) => {
  if (n <= 4) return 4;
  const p = 10 ** Math.floor(Math.log10(n));
  return [1, 2, 3, 4, 6, 8, 10].map((k) => k * p).find((k) => k >= n && k % 2 === 0) ?? 10 * p;
};

export function TrendChart({ points, bucket }: { points: Point[]; bucket: "day" | "month" }) {
  const [metric, setMetric] = useState<Metric>("visits");
  const [hot, setHot] = useState<number | null>(null);
  const max = niceMax(Math.max(...points.map((p) => p[metric]), 0));
  const fmt = (d: string, long = false) =>
    new Date(`${d}T00:00:00Z`).toLocaleDateString("en-GB", { timeZone: "UTC", ...(bucket === "day" ? { day: "numeric", month: "short" } : long ? { month: "long", year: "numeric" } : { month: "short" }) });
  const label = METRICS.find((m) => m.key === metric)!.label;
  const every = bucket === "month" && points.length <= 13 ? 1 : Math.ceil(points.length / 6);
  const h = hot === null ? null : points[hot];

  return (
    <section className="rounded-xl border rule p-5 md:p-6" aria-label={`${label} over time`}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-semibold">{label} per {bucket}</h2>
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Choose what to chart">
          {METRICS.map((m) => (
            <button key={m.key} type="button" aria-pressed={metric === m.key} onClick={() => setMetric(m.key)}
              className={`rounded-full border px-3 py-1.5 text-xs transition-colors ${metric === m.key ? "border-orange text-soft" : "rule text-muted hover:text-soft"}`}>
              {m.label}
            </button>
          ))}
        </div>
      </div>
      <div className="relative mt-8 flex gap-3">
        <div className="flex h-52 w-8 shrink-0 flex-col justify-between text-right text-[11px] leading-none text-muted tabular-nums" aria-hidden>
          <span>{max.toLocaleString()}</span><span>{(max / 2).toLocaleString()}</span><span>0</span>
        </div>
        <div className="min-w-0 flex-1">
          <div className="relative h-52" onMouseLeave={() => setHot(null)}>
            {[0, 50, 100].map((t) => <div key={t} className="absolute inset-x-0 border-t rule" style={{ top: `${t}%` }} />)}
            <div className="absolute inset-0 flex">
              {points.map((p, i) => (
                <button key={p.d} type="button" onMouseEnter={() => setHot(i)} onFocus={() => setHot(i)} onBlur={() => setHot(null)} onClick={() => setHot(i)}
                  aria-label={`${fmt(p.d, true)}: ${p[metric]} ${label.toLowerCase()}`}
                  className="flex h-full min-w-0 flex-1 cursor-default items-end justify-center px-px outline-offset-2">
                  <span className={`chart-bar block w-full max-w-7 rounded-t-[4px] ${hot !== null && hot !== i ? "opacity-50" : ""}`}
                    style={{ height: p[metric] ? `max(3px, ${(p[metric] / max) * 100}%)` : 0 }} />
                </button>
              ))}
            </div>
            {h && hot !== null && (
              <div className="pointer-events-none absolute -top-2 z-10 w-40 rounded-lg border rule bg-ink p-3 text-xs shadow-xl"
                style={hot < points.length / 2
                  ? { left: `calc(${((hot + 1) / points.length) * 100}% + 6px)` }
                  : { right: `calc(${((points.length - hot) / points.length) * 100}% + 6px)` }}>
                <div className="font-semibold">{fmt(h.d, true)}</div>
                {METRICS.map((m) => (
                  <div key={m.key} className={`mt-1 flex justify-between ${m.key === metric ? "text-soft" : "text-muted"}`}>
                    <span>{m.label}</span><span className="tabular-nums">{h[m.key].toLocaleString()}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
          <div className="mt-2 flex text-[11px] text-muted" aria-hidden>
            {points.map((p, i) => <span key={p.d} className="min-w-0 flex-1 overflow-visible whitespace-nowrap text-center">{i % every === 0 ? <span className="inline-block -mx-6">{fmt(p.d)}</span> : null}</span>)}
          </div>
        </div>
      </div>
    </section>
  );
}
