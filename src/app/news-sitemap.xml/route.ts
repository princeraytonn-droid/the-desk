import { latest } from "@/lib/queries";
import { SITE } from "@/lib/site";

export const revalidate = 300;
const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/** Google News sitemap: only stories from the last two days, as Google asks. */
export async function GET() {
  const since = Date.now() - 48 * 3600 * 1000;
  const items = (await latest(200)).filter((a) => a.published_at && new Date(a.published_at).getTime() > since);
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:news="http://www.google.com/schemas/sitemap-news/0.9">
${items.map((a) => `  <url>
    <loc>${SITE.url}/story/${a.slug}</loc>
    <news:news>
      <news:publication><news:name>${SITE.name}</news:name><news:language>en</news:language></news:publication>
      <news:publication_date>${new Date(a.published_at!).toISOString()}</news:publication_date>
      <news:title>${esc(a.title)}</news:title>
    </news:news>
  </url>`).join("\n")}
</urlset>`;
  return new Response(xml, { headers: { "Content-Type": "application/xml; charset=utf-8" } });
}
