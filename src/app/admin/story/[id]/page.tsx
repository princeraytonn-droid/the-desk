import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { StoryEditor } from "@/components/StoryEditor";
import type { Article, Company, Profile, Section } from "@/lib/types";

export default async function EditStory({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createClient();
  const { data: u } = await supabase.auth.getUser();
  if (!u.user) redirect("/admin/login");

  const [{ data: me }, { data: article }, { data: secs }, { data: cos }, { data: tags }] = await Promise.all([
    supabase.from("profiles").select("*").eq("id", u.user.id).single<Profile>(),
    supabase.from("articles").select("*, author:profiles!articles_author_id_fkey(full_name)").eq("id", id).maybeSingle(),
    supabase.from("sections").select("*").order("sort"),
    supabase.from("companies").select("*").order("name"),
    supabase.from("article_companies").select("company_slug").eq("article_id", id),
  ]);
  if (!article || !me) notFound();
  const { data: rev } = await supabase.from("article_revisions").select("status").eq("article_id", id).maybeSingle();

  return (
    <StoryEditor
      pending={article.status === "published" ? ((rev?.status as "draft" | "submitted") ?? null) : null}
      me={me}
      initial={article as Article & { author: { full_name: string } | null }}
      sections={(secs as Section[]) ?? []}
      companies={(cos as Company[]) ?? []}
      initialTags={(tags ?? []).map((t: { company_slug: string }) => t.company_slug)}
    />
  );
}
