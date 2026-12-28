import { createPublicClient } from "@/lib/supabase/server";
import type { Article, ArticleCard, Company, Profile, Section } from "@/lib/types";

export const CARD =
  "id, slug, title, dek, cover_url, section_slug, is_breaking, breaking_until, read_minutes, published_at, author:profiles!articles_author_id_fkey(full_name, slug, avatar_url), section:sections(name, slug)";

const db = () => createPublicClient();

export async function latest(limit = 30): Promise<ArticleCard[]> {
  const { data } = await db().from("articles").select(CARD).order("published_at", { ascending: false }).limit(limit);
  return (data as unknown as ArticleCard[]) ?? [];
}

export async function bySection(slug: string, limit = 40): Promise<ArticleCard[]> {
  const { data } = await db().from("articles").select(CARD).eq("section_slug", slug).order("published_at", { ascending: false }).limit(limit);
  return (data as unknown as ArticleCard[]) ?? [];
}

export async function byAuthor(id: string, limit = 40): Promise<ArticleCard[]> {
  const { data } = await db().from("articles").select(CARD).eq("author_id", id).order("published_at", { ascending: false }).limit(limit);
  return (data as unknown as ArticleCard[]) ?? [];
}

export async function byCompany(slug: string, limit = 40): Promise<ArticleCard[]> {
  const { data } = await db()
    .from("articles")
    .select(`${CARD}, article_companies!inner(company_slug)`)
    .eq("article_companies.company_slug", slug)
    .order("published_at", { ascending: false })
    .limit(limit);
  return (data as unknown as ArticleCard[]) ?? [];
}

export async function search(q: string): Promise<ArticleCard[]> {
  const term = q.replace(/[%,()]/g, " ").trim();
  if (!term) return [];
  const { data } = await db()
    .from("articles")
    .select(CARD)
    .or(`title.ilike.%${term}%,dek.ilike.%${term}%,body.ilike.%${term}%`)
    .order("published_at", { ascending: false })
    .limit(40);
  return (data as unknown as ArticleCard[]) ?? [];
}

export type FullArticle = Article & {
  author: Profile | null;
  section: Section | null;
  companies: { company: Company }[];
};

export async function story(slug: string): Promise<FullArticle | null> {
  const { data } = await db()
    .from("articles")
    .select("*, author:profiles!articles_author_id_fkey(*), section:sections(*), companies:article_companies(company:companies(*))")
    .eq("slug", slug)
    .maybeSingle();
  return (data as unknown as FullArticle) ?? null;
}

export type IndexRow = Pick<Article, "slug" | "section_slug" | "cover_url" | "updated_at"> & { author: { slug: string | null } | null; article_companies: { company_slug: string }[] };

/** Every live story, for the sitemap */
export async function storyIndex(): Promise<IndexRow[]> {
  const { data } = await db()
    .from("articles")
    .select("slug, section_slug, cover_url, updated_at, author:profiles!articles_author_id_fkey(slug), article_companies(company_slug)")
    .order("published_at", { ascending: false })
    .limit(1000);
  return (data as unknown as IndexRow[]) ?? [];
}

/** Stories to read next: same companies first, then the same section */
export async function relatedTo(a: FullArticle, limit = 3): Promise<ArticleCard[]> {
  const lists = await Promise.all([...a.companies.map((c) => byCompany(c.company.slug, 4)), bySection(a.section_slug, 6)]);
  const seen = new Set([a.id]);
  return lists.flat().filter((s) => !seen.has(s.id) && seen.add(s.id)).slice(0, limit);
}

export async function sections(): Promise<Section[]> {
  const { data } = await db().from("sections").select("*").order("sort");
  return (data as Section[]) ?? [];
}

export async function section(slug: string): Promise<Section | null> {
  const { data } = await db().from("sections").select("*").eq("slug", slug).maybeSingle();
  return (data as Section) ?? null;
}

export async function companies(): Promise<Company[]> {
  const { data } = await db().from("companies").select("*").order("name");
  return (data as Company[]) ?? [];
}

export async function company(slug: string): Promise<Company | null> {
  const { data } = await db().from("companies").select("*").eq("slug", slug).maybeSingle();
  return (data as Company) ?? null;
}

/** Editors, plus every writer with a live story */
export async function team(): Promise<Profile[]> {
  const [{ data: people }, stories] = await Promise.all([db().from("profiles").select("*").is("removed_at", null), storyIndex()]);
  const live = new Set(stories.map((s) => s.author?.slug));
  return ((people as Profile[]) ?? [])
    .filter((p) => p.role === "editor" || live.has(p.slug))
    .sort((a, b) => Number(b.role === "editor") - Number(a.role === "editor") || a.full_name.localeCompare(b.full_name));
}

export async function author(slug: string): Promise<Profile | null> {
  const { data } = await db().from("profiles").select("*").eq("slug", slug).maybeSingle();
  return (data as Profile) ?? null;
}
