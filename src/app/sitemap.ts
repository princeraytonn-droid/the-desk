import type { MetadataRoute } from "next";
import { companies, latest, sections } from "@/lib/queries";
import { SITE } from "@/lib/site";

export const revalidate = 600;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [stories, secs, cos] = await Promise.all([latest(1000), sections(), companies()]);
  return [
    { url: SITE.url, changeFrequency: "hourly", priority: 1 },
    ...secs.map((s) => ({ url: `${SITE.url}/section/${s.slug}`, changeFrequency: "daily" as const, priority: 0.7 })),
    ...cos.map((c) => ({ url: `${SITE.url}/company/${c.slug}`, changeFrequency: "daily" as const, priority: 0.5 })),
    ...stories.map((a) => ({ url: `${SITE.url}/story/${a.slug}`, lastModified: a.published_at ?? undefined, priority: 0.8 })),
  ];
}
