import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { WritersPanel } from "@/components/WritersPanel";
import type { Profile } from "@/lib/types";

export default async function Writers() {
  const supabase = await createClient();
  const { data: u } = await supabase.auth.getUser();
  if (!u.user) redirect("/admin/login");
  const { data: me } = await supabase.from("profiles").select("*").eq("id", u.user.id).single<Profile>();
  if (me?.role !== "editor") redirect("/admin");
  const { data: people } = await supabase.from("profiles").select("*").order("created_at");
  const { data: counts } = await supabase.from("articles").select("author_id, status");
  const tally: Record<string, { published: number; total: number }> = {};
  for (const r of (counts ?? []) as { author_id: string; status: string }[]) {
    tally[r.author_id] ??= { published: 0, total: 0 };
    tally[r.author_id].total++;
    if (r.status === "published") tally[r.author_id].published++;
  }
  return <WritersPanel me={me} people={(people as Profile[]) ?? []} tally={tally} />;
}
