"use client";
/* eslint-disable @next/next/no-img-element */
import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { diffWordsWithSpace } from "diff";
import { createClient } from "@/lib/supabase/browser";
import { refreshPublic } from "@/app/admin/actions";
import type { Article, Revision, Source } from "@/lib/types";

function Side({ before, after, side, big }: { before: string; after: string; side: "old" | "new"; big?: boolean }) {
  const parts = useMemo(() => diffWordsWithSpace(before, after), [before, after]);
  return (
    <div className={`whitespace-pre-wrap break-words leading-relaxed ${big ? "text-lg font-semibold" : "text-sm"}`}>
      {parts.map((p, i) => {
        if (side === "old" ? p.added : p.removed) return null;
        if (p.added) return <ins key={i} className="rounded-sm bg-ok/20 text-soft underline decoration-ok decoration-2 underline-offset-2">{p.value}</ins>;
        if (p.removed) return <del key={i} className="rounded-sm bg-danger/20 decoration-danger">{p.value}</del>;
        return <span key={i}>{p.value}</span>;
      })}
      {(side === "old" ? before : after) === "" && <span className="text-muted">Empty</span>}
    </div>
  );
}

const sourceText = (s: Source[]) => s.map((x) => `${x.title}${x.publisher ? ` (${x.publisher})` : ""}\n${x.url}`).join("\n\n");

export function UpdateReview({ live, rev, liveTags, writer, companyNames }: { live: Article; rev: Revision; liveTags: string[]; writer: string; companyNames: Record<string, string> }) {
  const supabase = useMemo(() => createClient(), []);
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [note, setNote] = useState(rev.editor_note ?? "");
  const [stale, setStale] = useState(live.updated_at !== rev.base_updated_at);
  const names = (t: string[]) => t.map((x) => companyNames[x] ?? x).sort().join(", ");

  const fields = ([
    ["Headline", live.title, rev.title, true], ["Summary", live.dek ?? "", rev.dek ?? ""], ["Story", live.body, rev.body],
    ["Photo caption", live.cover_caption ?? "", rev.cover_caption ?? ""], ["Sources", sourceText(live.sources), sourceText(rev.sources)],
    ["Companies", names(liveTags), names(rev.tags)], ["Search title", live.seo_title ?? "", rev.seo_title ?? ""], ["Search description", live.seo_description ?? "", rev.seo_description ?? ""],
  ] as [string, string, string, boolean?][]).filter(([, b, a]) => b !== a);
  const photo = live.cover_url !== rev.cover_url;

  const done = async () => { await refreshPublic(live.slug); router.push("/admin?tab=submitted"); router.refresh(); };
  const approve = async () => {
    setBusy(true); setErr(null);
    const { data, error } = await supabase.rpc("approve_update", { p_article: live.id, p_seen: rev.updated_at, p_force: stale });
    if (error) { setBusy(false); return setErr(error.message); }
    if (data === "stale") { setBusy(false); setStale(true); router.refresh(); return setErr("The live story changed while you were reading. Check the comparison again, then push it live."); }
    await done();
  };
  const sendBack = async () => {
    if (!note.trim()) return setErr("Add a note so the writer knows what to change.");
    setBusy(true); setErr(null);
    const { data, error } = await supabase.from("article_revisions").update({ status: "draft", editor_note: note.trim() }).eq("id", rev.id).eq("updated_at", rev.updated_at).select("id").maybeSingle();
    if (error || !data) { setBusy(false); return setErr(error?.message ?? "The writer changed this update after you opened it. Reload to see the latest."); }
    await done();
  };
  const discard = async () => {
    if (!confirm(`Discard this update?\n\n${writer}'s changes will be deleted. The live story stays as it is. This can't be undone.`)) return;
    setBusy(true);
    const { error } = await supabase.from("article_revisions").delete().eq("id", rev.id);
    if (error) { setBusy(false); return setErr(error.message); }
    await done();
  };

  return (
    <div className="grid gap-8 lg:grid-cols-[1fr_20rem]">
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-3 text-xs text-muted">
          <a href="/admin?tab=submitted" className="hover:text-soft">← Awaiting review</a>
          <span className="rounded-full bg-orange/15 px-2 py-0.5 font-semibold uppercase tracking-wider text-orange">{rev.kind === "correction" ? "Correction to live story" : "Update to live story"}</span>
          <span>by {writer}</span>
          <a href={`/story/${live.slug}`} target="_blank" className="text-orange hover:underline">View live ↗</a>
        </div>
        <h1 className="headline mt-4 text-2xl md:text-3xl">{live.title}</h1>
        {stale && (
          <p className="mt-4 rounded-xl border border-orange/40 bg-orange/10 p-4 text-sm">
            The live story was changed after {writer} started this update. Anything crossed out below may be one of those newer edits, and pushing this live would undo it.
          </p>
        )}
        <div className="mt-6 space-y-6">
          {fields.length === 0 && !photo && <p className="rounded-xl border border-dashed rule p-10 text-center text-sm text-muted">Nothing is different from the live story.</p>}
          {fields.map(([label, before, after, big]) => (
            <section key={label} className="overflow-hidden rounded-xl border rule">
              <h2 className="border-b rule px-5 py-3 text-sm font-semibold">{label}</h2>
              <div className="grid md:grid-cols-2">
                <div className="p-5"><div className="mb-2 text-xs text-muted">Live now</div><Side before={before} after={after} side="old" big={big} /></div>
                <div className="border-t rule p-5 md:border-l md:border-t-0"><div className="mb-2 text-xs text-muted">Suggested</div><Side before={before} after={after} side="new" big={big} /></div>
              </div>
            </section>
          ))}
          {photo && (
            <section className="overflow-hidden rounded-xl border rule">
              <h2 className="border-b rule px-5 py-3 text-sm font-semibold">Cover photo</h2>
              <div className="grid gap-5 p-5 md:grid-cols-2">
                {([["Live now", live.cover_url], ["Suggested", rev.cover_url]] as const).map(([l, src]) => (
                  <div key={l}><div className="mb-2 text-xs text-muted">{l}</div>
                    {src ? <img src={src} alt={`${l} cover`} className="aspect-[16/10] w-full rounded-md object-cover" /> : <div className="flex aspect-[16/10] items-center justify-center rounded-md border border-dashed rule text-xs text-muted">No photo</div>}</div>
                ))}
              </div>
            </section>
          )}
        </div>
      </div>

      <aside className="space-y-5 lg:sticky lg:top-6 lg:self-start">
        {err && <p role="alert" className="rounded-lg border border-danger/40 bg-danger/10 px-4 py-3 text-sm">{err}</p>}
        <div className="rounded-xl border rule p-5 text-sm">
          <div className="label">What changed, from {writer}</div>
          <p>{rev.change_note}</p>
          {rev.kind === "correction" && <p className="mt-3 text-xs text-muted">Readers will see this note, with today&apos;s date, at the end of the story.</p>}
        </div>
        <div className="space-y-3 rounded-xl border rule p-5">
          <button className="btn w-full" disabled={busy} onClick={approve}>{stale ? "Push live anyway" : "Push live"}</button>
          <p className="text-xs text-muted">The link, publish date and view counts stay the same.</p>
        </div>
        <div className="rounded-xl border rule p-5">
          <label htmlFor="back" className="label">Or send it back with a note</label>
          <textarea id="back" rows={3} className="field text-sm" value={note} onChange={(e) => setNote(e.target.value)} placeholder="What should they change?" />
          <button className="btn-ghost mt-2" disabled={busy} onClick={sendBack}>Send back to writer</button>
        </div>
        <button className="w-full text-xs text-muted hover:text-danger" disabled={busy} onClick={discard}>Discard this update</button>
      </aside>
    </div>
  );
}
