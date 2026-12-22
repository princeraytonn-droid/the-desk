import { latest } from "@/lib/queries";
import { SITE } from "@/lib/site";

export const revalidate = 300;
const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

export async function GET() {
  const items = await latest(30);
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
<channel>
  <title>The Desk by Ray Creatives</title>
  <link>${SITE.url}</link>
  <description>${esc(SITE.tagline)}</description>
  <language>en</language>
  <atom:link href="${SITE.url}/rss.xml" rel="self" type="application/rss+xml"/>
${items.map((a) => `  <item>
    <title>${esc(a.title)}</title>
    <link>${SITE.url}/story/${a.slug}</link>
    <guid isPermaLink="true">${SITE.url}/story/${a.slug}</guid>
    <pubDate>${new Date(a.published_at ?? Date.now()).toUTCString()}</pubDate>
    ${a.section ? `<category>${esc(a.section.name)}</category>` : ""}
    ${a.author ? `<author>noreply@raycreatives.co.ke (${esc(a.author.full_name)})</author>` : ""}
    <description>${esc(a.dek ?? "")}</description>
  </item>`).join("\n")}
</channel>
</rss>`;
  return new Response(xml, { headers: { "Content-Type": "application/rss+xml; charset=utf-8" } });
}
