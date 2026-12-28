import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { StoryEditor } from "@/components/StoryEditor";
import { UpdateReview } from "@/components/UpdateReview";
import type { Article, Company, Profile, Revision, Section } from "@/lib/types";

/** The writer edits an update here. An editor reviews it here, next to the live version. */
export default async function UpdateStory({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createClient();
  const { data: u } = await supabase.auth.getUser();
  if (!u.user) redirect("/admin/login");

  const [{ data: me }, { data: art }, { data: revision }, { data: secs }, { data: cos }, { data: tg }] = await Promise.all([
    supabase.from("profiles").select("*").eq("id", u.user.id).single<Profile>(),
    supabase.from("articles").select("*, author:profiles!articles_author_id_fkey(full_name)").eq("id", id).maybeSingle(),
    supabase.from("article_revisions").select("*").eq("article_id", id).maybeSingle(),
    supabase.from("sections").select("*").order("sort"),
    supabase.from("companies").select("*").order("name"),
    supabase.from("article_companies").select("company_slug").eq("article_id", id),
  ]);
  if (!art || !me) notFound();
  const live = art as Article & { author: { full_name: string } | null };
  const rev = revision as Revision | null;
  const tags = (tg ?? []).map((t: { company_slug: string }) => t.company_slug);
  const companies = (cos as Company[]) ?? [];
  if (live.status !== "published") redirect(`/admin/story/${id}`);

  if (me.role === "editor") {
    if (rev?.status !== "submitted") redirect(`/admin/story/${id}`);
    return (
      <UpdateReview key={`${rev.updated_at}${live.updated_at}`} live={live} rev={rev} liveTags={tags} writer={live.author?.full_name ?? "the writer"}
        companyNames={Object.fromEntries(companies.map((c) => [c.slug, c.name]))} />
    );
  }
  if (live.author_id !== me.id) redirect("/admin");

  const start = rev
    ? { ...live, title: rev.title, dek: rev.dek, body: rev.body, cover_url: rev.cover_url, cover_caption: rev.cover_caption, sources: rev.sources, seo_title: rev.seo_title, seo_description: rev.seo_description }
    : live;
  return (
    <StoryEditor me={me} initial={start} sections={(secs as Section[]) ?? []} companies={companies} initialTags={rev?.tags ?? tags}
      update={{ rev, liveChanged: !!rev && rev.base_updated_at !== live.updated_at }} />
  );
}
