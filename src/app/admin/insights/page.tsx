import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { fillSeries, getInsights, monthName, periodOf, today } from "@/lib/insights";
import { TrendChart } from "@/components/TrendChart";
import { fmtDate } from "@/lib/site";

const n = (v: number) => v.toLocaleString("en-GB");
const pct = (a: number, b: number) => (b ? `${Math.round((a / b) * 100)}%` : "–");
const country = (c: string) => { try { return new Intl.DisplayNames(["en"], { type: "region" }).of(c) ?? c; } catch { return c; } };

function Bars({ title, rows, empty }: { title: string; rows: { k: string; n: number }[]; empty: string }) {
  const total = rows.reduce((s, r) => s + r.n, 0);
  const max = Math.max(...rows.map((r) => r.n), 1);
  return (
    <section className="rounded-xl border rule p-5 md:p-6">
      <h2 className="font-semibold">{title}</h2>
      {rows.length === 0 ? <p className="mt-4 text-sm text-muted">{empty}</p> : (
        <ul className="mt-4 space-y-3 text-sm">
          {rows.slice(0, 8).map((r) => (
            <li key={r.k}>
              <div className="flex justify-between gap-3"><span className="truncate">{r.k}</span><span className="tabular-nums text-muted"><span className="text-soft">{n(r.n)}</span> · {pct(r.n, total)}</span></div>
              <div className="mt-1.5 h-1.5"><div className="chart-bar h-full rounded-r-[4px]" style={{ width: `${(r.n / max) * 100}%` }} /></div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export default async function InsightsPage({ searchParams }: { searchParams: Promise<{ p?: string }> }) {
  const supabase = await createClient();
  const { data: u } = await supabase.auth.getUser();
  if (!u.user) redirect("/admin/login");
  const { data: me } = await supabase.from("profiles").select("role").eq("id", u.user.id).single();
  if (me?.role !== "editor") redirect("/admin");

  const p = periodOf((await searchParams).p);
  const now = today();
  const ins = await getInsights(supabase, p);
  const t = ins.totals;
  const points = fillSeries(p, ins.series);

  const thisMonth = now.slice(0, 7);
  const year = Number(now.slice(0, 4));
  const years = Array.from({ length: year - 2026 + 1 }, (_, i) => String(2026 + i)).reverse();
  const shown = p.key.length === 7 ? p.key : thisMonth;
  const step = (by: number) => { const [y, m] = shown.split("-").map(Number); return new Date(Date.UTC(y, m - 1 + by, 1)).toISOString().slice(0, 7); };
  const tab = (on: boolean) => `whitespace-nowrap rounded-full border px-3.5 py-1.5 text-xs transition-colors ${on ? "border-orange text-soft" : "rule text-muted hover:text-soft"}`;

  const cards = [
    { label: "Readers", value: n(t.readers), note: t.readers ? `${n(t.returning)} had been here before` : "Different people who came" },
    { label: "Visits", value: n(t.visits), note: `${n(t.views)} pages opened` },
    { label: "Reads", value: n(t.reads), note: "Stories read most of the way" },
    { label: "Read rate", value: pct(t.reads, t.story_views), note: `of ${n(t.story_views)} story views` },
    { label: "Stories published", value: n(ins.published), note: p.label },
  ];
  const best = p.bucket === "month" ? points.reduce((a, b) => (b.visits > a.visits ? b : a), points[0]) : null;

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="eyebrow">Only editors can see this</div>
          <h1 className="headline mt-2 text-3xl">Insights</h1>
          <p className="mt-2 text-sm text-muted">{p.label}{ins.since ? ` · Counting since ${fmtDate(ins.since)}` : " · Counting has started. Numbers appear with the first visit."}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <a href="/admin/insights/export?type=days" className="btn-ghost">Download daily numbers</a>
          <a href="/admin/insights/export?type=stories" className="btn-ghost">Download stories</a>
        </div>
      </div>

      <nav aria-label="Period" className="mt-6 flex flex-wrap items-center gap-2">
        {shown > "2026-12" && <Link href={`?p=${step(-1)}`} className={tab(false)} aria-label="Previous month">←</Link>}
        <Link href={`?p=${shown}`} className={tab(p.key === shown)}>{monthName(`${shown}-01`)}</Link>
        {shown < thisMonth && <Link href={`?p=${step(1)}`} className={tab(false)} aria-label="Next month">→</Link>}
        <span className="mx-1 h-5 border-l rule" aria-hidden />
        {years.map((y) => <Link key={y} href={`?p=${y}`} className={tab(p.key === y)}>{y}</Link>)}
        <Link href="?p=all" className={tab(p.key === "all")}>All time</Link>
      </nav>

      <dl className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-5">
        {cards.map((c) => (
          <div key={c.label} className="rounded-xl border rule p-5 last:col-span-2 lg:last:col-span-1">
            <dt className="text-sm text-muted">{c.label}</dt>
            <dd className="mt-2 text-3xl font-semibold">{c.value}</dd>
            <dd className="mt-1 text-xs text-muted">{c.note}</dd>
          </div>
        ))}
      </dl>

      <div className="mt-6"><TrendChart points={points} bucket={p.bucket} /></div>

      <section className="mt-6 rounded-xl border rule p-5 md:p-6">
        <h2 className="font-semibold">Top stories</h2>
        {ins.stories.length === 0 ? <p className="mt-4 text-sm text-muted">No story views in this period yet.</p> : (
          <div className="mt-3 overflow-x-auto">
            <table className="w-full text-sm">
              <thead><tr className="text-left text-xs text-muted">
                <th className="py-2 pr-4 font-normal">Story</th><th className="px-3 py-2 text-right font-normal">Views</th><th className="px-3 py-2 text-right font-normal">Reads</th><th className="hidden py-2 pl-3 text-right font-normal sm:table-cell">Read rate</th>
              </tr></thead>
              <tbody>
                {ins.stories.slice(0, 10).map((s) => (
                  <tr key={s.id} className="border-t rule">
                    <td className="py-3 pr-2 sm:pr-4"><a href={`/story/${s.slug}`} target="_blank" rel="noopener" className="font-medium hover:text-orange">{s.title}</a>
                      <div className="mt-0.5 text-xs text-muted">{[s.section, s.author].filter(Boolean).join(" · ")}</div></td>
                    <td className="px-3 py-3 text-right tabular-nums">{n(s.views)}</td><td className="px-3 py-3 text-right tabular-nums">{n(s.reads)}</td><td className="hidden py-3 pl-3 text-right tabular-nums sm:table-cell">{pct(s.reads, s.views)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <Bars title="Where they came from" rows={ins.sources} empty="No visits in this period yet." />
        <Bars title="Countries" rows={ins.countries.map((c) => ({ k: country(c.k), n: c.n }))} empty="No visits in this period yet." />
        <Bars title="Devices" rows={ins.devices} empty="No visits in this period yet." />
      </div>

      {p.bucket === "month" && (
        <section className="mt-6 rounded-xl border rule p-5 md:p-6">
          <h2 className="font-semibold">Month by month</h2>
          {best && best.visits > 0 && <p className="mt-1 text-sm text-muted">Best month: {monthName(best.d)}, with {n(best.visits)} visits. Readers from {n(ins.countries.length)} {ins.countries.length === 1 ? "country" : "countries"}.</p>}
          <div className="mt-3 overflow-x-auto">
            <table className="w-full text-sm">
              <thead><tr className="text-xs text-muted">{["Month", "Readers", "Visits", "Page views", "Reads"].map((h, i) => <th key={h} className={`py-2 font-normal ${i ? "px-3 text-right" : "text-left"}`}>{h}</th>)}</tr></thead>
              <tbody>{points.filter((x) => x.d <= now).map((x) => (
                <tr key={x.d} className="border-t rule tabular-nums"><td className="whitespace-nowrap py-2.5">{monthName(x.d)}</td>
                  {[x.readers, x.visits, x.views, x.reads].map((v, i) => <td key={i} className="px-3 py-2.5 text-right">{n(v)}</td>)}</tr>
              ))}</tbody>
            </table>
          </div>
        </section>
      )}

      <p className="mt-8 max-w-3xl text-xs leading-relaxed text-muted">
        A read is counted when a story has been on screen for 30 seconds and the reader has reached at least three quarters of it. Signed-in editors and writers aren&apos;t counted.
        Someone who uses both a phone and a laptop counts as two readers. No names, IP addresses or visitor IDs are stored.
      </p>
    </div>
  );
}
