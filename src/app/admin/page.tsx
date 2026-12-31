import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { newStory } from "./actions";
import type { Profile, Status } from "@/lib/types";
import { timeAgo } from "@/lib/site";
import DeskApp from "@/components/DeskApp";
import DeleteStoryButton from "@/components/DeleteStoryButton";

const TABS: { key: string; label: string }[] = [
  { key: "all", label: "All" },
  { key: "submitted", label: "Awaiting review" },
  { key: "draft", label: "Drafts" },
  { key: "scheduled", label: "Scheduled" },
  { key: "published", label: "Published" },
  { key: "archived", label: "Archived" },
];

const BADGE: Record<string, string> = {
  draft: "bg-[var(--line)] text-muted",
  submitted: "bg-orange/15 text-orange",
  scheduled: "bg-sky-500/15 text-sky-400",
  published: "bg-ok/15 text-ok",
  archived: "bg-[var(--line)] text-muted",
};

type Row = {
  author_id: string; id: string; slug: string; title: string; status: Status; is_breaking: boolean; published_at: string | null;
  updated_at: string; author: { full_name: string } | null; section: { name: string } | null;
};

export default async function Stories({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const tab = (await searchParams).tab ?? "all";
  const supabase = await createClient();
  const { data: u } = await supabase.auth.getUser();
  if (!u.user) redirect("/admin/login");
  const { data: me } = await supabase.from("profiles").select("*").eq("id", u.user.id).single<Profile>();
  const editor = me?.role === "editor";

  const { data } = await supabase
    .from("articles")
    .select("id, author_id, slug, title, status, is_breaking, published_at, updated_at, author:profiles!articles_author_id_fkey(full_name), section:sections(name)")
    .order("updated_at", { ascending: false })
    .limit(300);
  const { data: st } = await supabase.rpc("story_stats");
  const stats = new Map(((st as { article_id: string; views: number; reads: number }[]) ?? []).map((x) => [x.article_id, x]));
  const { data: rv } = await supabase.from("article_revisions").select("article_id, status, kind");
  const updates = new Map(((rv as { article_id: string; status: "draft" | "submitted"; kind: "fix" | "correction" }[]) ?? []).map((x) => [x.article_id, x]));
  const all = (data as unknown as Row[]) ?? [];
  const now = Date.now();
  const stateOf = (r: Row) =>
    r.status === "published" && r.published_at && new Date(r.published_at).getTime() > now ? "scheduled" : r.status;
  const updateOf = (r: Row) => (r.status === "published" ? updates.get(r.id) : undefined);
  const inTab = (r: Row, k: string) => k === "all" || stateOf(r) === k || (k === "submitted" && updateOf(r)?.status === "submitted");
  const rows = all.filter((r) => inTab(r, tab));
  const count = (k: string) => all.filter((r) => inTab(r, k)).length;

  return (
    <div>
      <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="eyebrow">{editor ? "Editor's desk" : "Your stories"}</div>
          <h1 className="headline mt-2 text-3xl">Stories</h1>
          {editor && count("submitted") > 0 && (
            <p className="mt-2 text-sm text-orange">{count("submitted")} {count("submitted") === 1 ? "story is" : "stories are"} waiting for your review.</p>
          )}
        </div>
        <form action={newStory}><button className="btn">+ New story</button></form>
      </div>

      <DeskApp editor={editor} compact />

      <div className="mb-6 flex gap-2 overflow-x-auto">
        {TABS.map((t) => (
          <Link key={t.key} href={t.key === "all" ? "/admin" : `/admin?tab=${t.key}`}
            className={`whitespace-nowrap rounded-full border px-3.5 py-1.5 text-xs transition-colors ${tab === t.key ? "border-orange text-soft" : "rule text-muted hover:text-soft"}`}>
            {t.label} <span className={`ml-1 ${editor && t.key === "submitted" && count(t.key) > 0 ? "font-bold text-orange" : "text-muted"}`}>{count(t.key)}</span>
          </Link>
        ))}
      </div>

      {rows.length === 0 ? (
        <div className="rounded-xl border border-dashed rule p-12 text-center text-sm text-muted">
          {all.length === 0 ? "No stories yet. Start your first one with “+ New story”." : "Nothing here."}
        </div>
      ) : (
        <ul className="divide-y divide-[var(--line)] rounded-xl border rule">
          {rows.map((r) => {
            const s = stateOf(r);
            const up = updateOf(r);
            const mine = r.author_id === u.user!.id;
            const toUpdate = up && (up.status === "submitted" || mine);
            return (
              <li key={r.id} className="flex items-center hover:bg-panel/60">
                <Link href={`/admin/story/${r.id}${toUpdate ? "/update" : ""}`} className="grid min-w-0 flex-1 gap-2 px-5 py-4 md:grid-cols-[1fr_auto] md:items-center">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider ${BADGE[s]}`}>
                        {s === "submitted" ? "In review" : s}
                      </span>
                      {up && (
                        <span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider ${up.status === "submitted" ? BADGE.submitted : BADGE.draft}`}>
                          {up.status === "submitted" ? (up.kind === "correction" ? "Correction to live story" : "Update to live story") : "Update started"}
                        </span>
                      )}
                      {r.is_breaking && <span className="rounded-full bg-orange px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-navy-deep">Breaking</span>}
                      <span className="text-xs text-muted">{r.section?.name}</span>
                    </div>
                    <div className="mt-1.5 truncate font-medium">{r.title}</div>
                  </div>
                  <div className="text-xs text-muted md:text-right">
                    {editor && <div>{r.author?.full_name}</div>}
                    <div>Edited {timeAgo(r.updated_at)}</div>
                    {s === "published" && <div className="tabular-nums"><span className="text-soft">{stats.get(r.id)?.views ?? 0}</span> views · <span className="text-soft">{stats.get(r.id)?.reads ?? 0}</span> reads</div>}
                  </div>
                </Link>
                <div className="w-12 shrink-0 pr-3">
                  {(editor || (r.author_id === u.user!.id && r.status === "draft")) && (
                    <DeleteStoryButton id={r.id} title={r.title} published={r.status === "published"} />
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
