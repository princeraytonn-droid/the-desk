import { createClient } from "@/lib/supabase/server";
import { START, getInsights, today } from "@/lib/insights";

const cell = (v: unknown) => {
  let s = String(v ?? "");
  if (/^[=+\-@\t]/.test(s)) s = `'${s}`;
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

/** CSV of everything counted so far. The database function refuses anyone who isn't an editor. */
export async function GET(req: Request) {
  const stories = new URL(req.url).searchParams.get("type") === "stories";
  const to = new Date(Date.now() + 2 * 86400000).toISOString().slice(0, 10);
  try {
    const ins = await getInsights(await createClient(), { from: START, to, scope: "all", bucket: "day" });
    const rows = stories
      ? [["Story", "Section", "Writer", "Published", "Views", "Reads", "Link"], ...ins.stories.map((s) => [s.title, s.section, s.author, s.published_at?.slice(0, 10), s.views, s.reads, `https://desk.raycreatives.co.ke/story/${s.slug}`])]
      : [["Date", "Daily readers", "Visits", "Page views", "Reads"], ...ins.series.map((s) => [s.d, s.readers, s.visits, s.views, s.reads])];
    return new Response("\uFEFF" + rows.map((r) => r.map(cell).join(",")).join("\r\n"), {
      headers: { "Content-Type": "text/csv; charset=utf-8", "Cache-Control": "no-store", "Content-Disposition": `attachment; filename="the-desk-${stories ? "stories" : "daily"}-${today()}.csv"` },
    });
  } catch {
    return new Response("Editors only", { status: 403 });
  }
}
