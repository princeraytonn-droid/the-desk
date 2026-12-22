"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

/** Refresh the public pages right after a story changes (instead of waiting for the 60s cache). */
export async function refreshPublic(slug?: string) {
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  if (!data.user) return;
  revalidatePath("/", "layout");
  if (slug) revalidatePath(`/story/${slug}`);
}

export async function newStory() {
  const supabase = await createClient();
  const { data: u } = await supabase.auth.getUser();
  if (!u.user) redirect("/admin/login");
  const { data, error } = await supabase
    .from("articles")
    .insert({ title: "Untitled story", slug: `draft-${Date.now().toString(36)}`, author_id: u.user.id })
    .select("id")
    .single();
  if (error) throw new Error(error.message);
  redirect(`/admin/story/${data.id}`);
}

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/admin/login");
}
