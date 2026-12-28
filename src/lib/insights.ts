import type { SupabaseClient } from "@supabase/supabase-js";

export type Metric = "visits" | "readers" | "views" | "reads";
export type Point = { d: string } & Record<Metric, number>;
export type StoryStat = { id: string; title: string; slug: string; author: string | null; section: string | null; published_at: string; views: number; reads: number };
export type Insights = {
  since: string | null; published: number;
  totals: { readers: number; returning: number; visits: number; views: number; story_views: number; reads: number };
  series: Point[]; stories: StoryStat[];
  sources: { k: string; n: number }[]; countries: { k: string; n: number }[]; devices: { k: string; n: number }[];
};
export type Period = { key: string; label: string; from: string; to: string; scope: "month" | "year" | "all"; bucket: "day" | "month" };

export const START = "2026-12-01"; // counting began 28 December 2026
const iso = (y: number, m: number) => new Date(Date.UTC(y, m, 1)).toISOString().slice(0, 10);
export const today = () => new Date().toLocaleDateString("en-CA", { timeZone: "Africa/Nairobi" });
export const monthName = (d: string, o: Intl.DateTimeFormatOptions = { month: "long", year: "numeric" }) =>
  new Date(`${d}T00:00:00Z`).toLocaleDateString("en-GB", { ...o, timeZone: "UTC" });

/** key: "2027-03" (a month), "2027" (a year) or "all" */
export function periodOf(raw: string | undefined): Period {
  const now = today();
  const key = raw && /^(all|20\d\d|20\d\d-(0[1-9]|1[0-2]))$/.test(raw) ? raw : now.slice(0, 7);
  if (key === "all") return { key, label: "All time", from: START, to: iso(+now.slice(0, 4), +now.slice(5, 7)), scope: "all", bucket: "month" };
  if (key.length === 4) return { key, label: key, from: `${key}-01-01`, to: `${+key + 1}-01-01`, scope: "year", bucket: "month" };
  const [y, m] = key.split("-").map(Number);
  return { key, label: monthName(`${key}-01`), from: `${key}-01`, to: iso(y, m), scope: "month", bucket: "day" };
}

export async function getInsights(supabase: SupabaseClient, p: Pick<Period, "from" | "to" | "scope" | "bucket">): Promise<Insights> {
  const { data, error } = await supabase.rpc("desk_insights", { p_from: p.from, p_to: p.to, p_scope: p.scope, p_bucket: p.bucket });
  if (error) throw new Error(error.message);
  return data as Insights;
}

/** Every day or month in the period, zeros included, stopping at today. */
export function fillSeries(p: Period, series: Point[]): Point[] {
  const by = new Map(series.map((s) => [s.d, s]));
  const out: Point[] = [];
  const end = today();
  const c = new Date(`${p.from}T00:00:00Z`);
  while (true) {
    const d = c.toISOString().slice(0, 10);
    if (d >= p.to || (p.scope === "all" && d > end)) break;
    out.push(by.get(d) ?? { d, visits: 0, readers: 0, views: 0, reads: 0 });
    if (p.bucket === "day") c.setUTCDate(c.getUTCDate() + 1); else c.setUTCMonth(c.getUTCMonth() + 1);
  }
  return out;
}
