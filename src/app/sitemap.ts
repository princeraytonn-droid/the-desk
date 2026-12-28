import type { MetadataRoute } from "next";
import { storyIndex } from "@/lib/queries";
import { SITE } from "@/lib/site";

export const revalidate = 600;

/** Only pages with something on them: empty sections and companies are left out until their first story. */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const stories = await storyIndex();
  const newest = new Map<string, string>();
  const touch = (path: string, d: string) => { if (d > (newest.get(path) ?? "")) newest.set(path, d); };
  for (const s of stories) {
    touch("", s.updated_at);
    touch(`/section/${s.section_slug}`, s.updated_at);
    if (s.author?.slug) touch(`/author/${s.author.slug}`, s.updated_at);
    for (const c of s.article_companies) touch(`/company/${c.company_slug}`, s.updated_at);
  }
  return [
    ...[...newest].map(([path, lastModified]) => ({ url: `${SITE.url}${path}`, lastModified })),
    { url: `${SITE.url}/companies` },
    { url: `${SITE.url}/about` },
    ...stories.map((s) => ({ url: `${SITE.url}/story/${s.slug}`, lastModified: s.updated_at, images: s.cover_url ? [s.cover_url.replace(/&/g, "&amp;")] : undefined })),
  ];
}
