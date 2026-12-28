"use client";
/* eslint-disable @next/next/no-img-element */
import { useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import ReactMarkdown from "react-markdown";
import { storyMarkdown } from "@/lib/markdown";
import remarkGfm from "remark-gfm";
import { createClient } from "@/lib/supabase/browser";
import DeleteStoryButton from "@/components/DeleteStoryButton";
import { refreshPublic } from "@/app/admin/actions";
import type { Article, Company, Profile, Revision, Section, Source, Status } from "@/lib/types";

type Props = {
  me: Profile;
  initial: Article & { author: { full_name: string } | null };
  sections: Section[];
  companies: Company[];
  initialTags: string[];
  /** Set when a writer is proposing changes to a live story. "rev" is null until the first save. */
  update?: { rev: Revision | null; liveChanged: boolean };
  /** On a live story: whether its writer has an update in progress */
  pending?: "draft" | "submitted" | null;
};

const slugify = (t: string) =>
  t.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/&/g, " and ").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 80);

// datetime-local <-> ISO, in the browser's own time zone
const toLocal = (iso: string | null) => {
  if (!iso) return "";
  const d = new Date(iso);
  const off = d.getTimezoneOffset() * 60000;
  return new Date(d.getTime() - off).toISOString().slice(0, 16);
};
const fromLocal = (v: string) => (v ? new Date(v).toISOString() : null);

// Repair links typed as [text]https://… or [text]https://…) into [text](https://…)
const fixLinks = (md: string) => md.replace(/\[([^\]\n]+)\]\s?(https?:\/\/[^\s)]+)\)?/g, "[$1]($2)");

export function StoryEditor({ me, initial, sections, companies: allCompanies, initialTags, update, pending = null }: Props) {
  const supabase = useMemo(() => createClient(), []);
  const router = useRouter();
  const updating = !!update;
  const editor = me.role === "editor" && !updating;
  const own = initial.author_id === me.id;

  const [a, setA] = useState<Article>(initial);
  const [tags, setTags] = useState<string[]>(initialTags);
  const [companies, setCompanies] = useState<Company[]>(allCompanies);
  const [newCompany, setNewCompany] = useState("");
  const [tab, setTab] = useState<"write" | "preview">("write");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ kind: "ok" | "err"; text: string } | null>(null);
  const [slugTouched, setSlugTouched] = useState(!initial.slug.startsWith("draft-"));
  const [scheduleAt, setScheduleAt] = useState(toLocal(initial.published_at && new Date(initial.published_at) > new Date() ? initial.published_at : null));
  const bodyRef = useRef<HTMLTextAreaElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const coverRef = useRef<HTMLInputElement>(null);

  const [rev, setRev] = useState<Revision | null>(update?.rev ?? null);
  const [kind, setKind] = useState<Revision["kind"]>(update?.rev?.kind ?? "fix");
  const [note, setNote] = useState(update?.rev?.change_note ?? "");
  const [correction, setCorrection] = useState("");

  const locked = updating ? rev?.status === "submitted" : !editor && !(own && a.status === "draft");
  const set = <K extends keyof Article>(k: K, v: Article[K]) => setA((x) => ({ ...x, [k]: v }));
  const words = a.body.trim() ? a.body.trim().split(/\s+/).length : 0;
  const scheduled = a.status === "published" && a.published_at && new Date(a.published_at) > new Date();

  // ─── Saving ───────────────────────────────────────────────────────────────
  const save = async (patch: Partial<Article> = {}, okText = "Saved") => {
    setBusy(true);
    setMsg(null);
    const next = { ...a, ...patch };
    if (!next.title.trim()) {
      setBusy(false);
      return setMsg({ kind: "err", text: "Add a headline first." });
    }
    const slug = slugTouched ? slugify(next.slug) : slugify(next.title);
    const row = {
      title: next.title.trim(),
      slug: slug || `story-${Date.now().toString(36)}`,
      dek: next.dek?.trim() || null,
      body: fixLinks(next.body),
      cover_url: next.cover_url,
      cover_caption: next.cover_caption?.trim() || null,
      section_slug: next.section_slug,
      sources: next.sources.filter((s) => s.url.trim()),
      seo_title: next.seo_title?.trim() || null,
      seo_description: next.seo_description?.trim() || null,
      status: next.status,
      ...(editor
        ? { is_breaking: next.is_breaking, breaking_until: next.breaking_until, published_at: next.published_at, editor_note: next.editor_note?.trim() || null,
            corrections: correction.trim() ? [...next.corrections, { at: new Date().toISOString(), note: correction.trim() }] : next.corrections }
        : {}),
    };
    // Company tags: replace the set
    const saveTags = async () => {
      await supabase.from("article_companies").delete().eq("article_id", a.id);
      if (tags.length) await supabase.from("article_companies").insert(tags.map((t) => ({ article_id: a.id, company_slug: t })));
    };
    // A writer's tags go first, because the story locks the moment it's submitted
    if (!editor && a.status === "draft") await saveTags();
    // Only save over the copy that was opened, so nobody's changes are lost silently
    const { data, error } = await supabase.from("articles").update(row).eq("id", a.id).eq("updated_at", a.updated_at).select("*").maybeSingle();
    if (!error && !data) {
      setBusy(false);
      return setMsg({ kind: "err", text: "This story was changed after you opened it, so nothing was saved. Copy any edits you want to keep, then reload the page to see the latest version." });
    }
    if (error) {
      setBusy(false);
      const text = error.message.includes("articles_slug_key")
        ? "Another story already uses this web address. Change the address below."
        : error.message;
      return setMsg({ kind: "err", text });
    }
    if (editor) await saveTags();

    setA(data as Article);
    setCorrection("");
    if (!slugTouched) setSlugTouched(true);
    if ((data as Article).status === "published" || initial.status === "published") await refreshPublic((data as Article).slug);
    setBusy(false);
    setMsg({ kind: "ok", text: okText });
    router.refresh();
  };

  // ─── Updates to a live story ──────────────────────────────────────────────
  const saveUpdate = async (status: Revision["status"], okText: string) => {
    if (!a.title.trim()) return setMsg({ kind: "err", text: "Add a headline first." });
    if (status === "submitted" && !note.trim()) return setMsg({ kind: "err", text: "Say what changed before you submit." });
    setBusy(true);
    setMsg(null);
    const row = {
      title: a.title.trim(), dek: a.dek?.trim() || null, body: fixLinks(a.body), cover_url: a.cover_url, cover_caption: a.cover_caption?.trim() || null,
      sources: a.sources.filter((s) => s.url.trim()), seo_title: a.seo_title?.trim() || null, seo_description: a.seo_description?.trim() || null,
      tags, kind, change_note: note.trim() || null, status,
    };
    const q = rev
      ? supabase.from("article_revisions").update(row).eq("id", rev.id)
      : supabase.from("article_revisions").insert({ ...row, article_id: a.id, base_updated_at: initial.updated_at });
    const { data, error } = await q.select("*").maybeSingle();
    setBusy(false);
    if (error || !data) return setMsg({ kind: "err", text: error?.message ?? "This update was already published or discarded. Reload the page to see the live story." });
    setRev(data as Revision);
    setMsg({ kind: "ok", text: okText });
    router.refresh();
  };
  const discardUpdate = async () => {
    if (!confirm("Discard your changes?\n\nThe live story stays as it is. This can't be undone.")) return;
    if (rev) {
      const { error } = await supabase.from("article_revisions").delete().eq("id", rev.id);
      if (error) return setMsg({ kind: "err", text: error.message });
    }
    router.push(`/admin/story/${a.id}`);
    router.refresh();
  };

  // ─── Uploads ──────────────────────────────────────────────────────────────
  const upload = async (file: File) => {
    if (file.size > 5 * 1024 * 1024) throw new Error("Images must be under 5 MB.");
    const ext = (file.name.split(".").pop() || "jpg").toLowerCase();
    const path = `${me.id}/${Date.now().toString(36)}-${slugify(file.name.replace(/\.[^.]+$/, "")) || "image"}.${ext}`;
    const { error } = await supabase.storage.from("media").upload(path, file, { cacheControl: "31536000", upsert: false });
    if (error) throw new Error(error.message);
    return supabase.storage.from("media").getPublicUrl(path).data.publicUrl;
  };

  const onCover = async (f?: File) => {
    if (!f) return;
    try {
      setBusy(true);
      set("cover_url", await upload(f));
      setMsg({ kind: "ok", text: "Cover uploaded. Remember to save." });
    } catch (e) {
      setMsg({ kind: "err", text: (e as Error).message });
    } finally {
      setBusy(false);
    }
  };

  // ─── Markdown toolbar ─────────────────────────────────────────────────────
  const wrap = (before: string, after = before, placeholder = "text") => {
    const el = bodyRef.current;
    if (!el) return;
    const { selectionStart: s, selectionEnd: e, value } = el;
    const sel = value.slice(s, e) || placeholder;
    const next = value.slice(0, s) + before + sel + after + value.slice(e);
    set("body", next);
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(s + before.length, s + before.length + sel.length);
    });
  };
  // Link button: ask for the address, so writers never type the markdown by hand
  const insertLink = () => {
    const el = bodyRef.current;
    if (!el) return;
    const { selectionStart: s, selectionEnd: e, value } = el;
    let url = (prompt("Paste the link address", "https://") ?? "").trim();
    if (!url || url === "https://") return;
    if (!/^https?:\/\//i.test(url)) url = `https://${url}`;
    const text = value.slice(s, e).trim() || prompt("Text to show for the link", "") || url;
    const md = `[${text}](${url})`;
    set("body", value.slice(0, s) + md + value.slice(e));
    requestAnimationFrame(() => { el.focus(); el.setSelectionRange(s + md.length, s + md.length); });
  };
  const linePrefix = (prefix: string) => {
    const el = bodyRef.current;
    if (!el) return;
    const { selectionStart: s, value } = el;
    const start = value.lastIndexOf("\n", s - 1) + 1;
    set("body", value.slice(0, start) + prefix + value.slice(start));
    requestAnimationFrame(() => el.focus());
  };
  const insertImage = async (f?: File) => {
    if (!f) return;
    try {
      setBusy(true);
      const url = await upload(f);
      const el = bodyRef.current;
      const pos = el?.selectionStart ?? a.body.length;
      set("body", a.body.slice(0, pos) + `\n\n![${f.name.replace(/\.[^.]+$/, "")}](${url})\n\n` + a.body.slice(pos));
    } catch (e) {
      setMsg({ kind: "err", text: (e as Error).message });
    } finally {
      setBusy(false);
    }
  };

  const addCompany = async () => {
    const name = newCompany.trim();
    if (!name) return;
    const slug = slugify(name);
    if (!companies.some((c) => c.slug === slug)) {
      const { error } = await supabase.from("companies").insert({ slug, name });
      if (error && !error.message.includes("duplicate")) return setMsg({ kind: "err", text: error.message });
      setCompanies((c) => [...c, { slug, name, description: null, website: null }].sort((x, y) => x.name.localeCompare(y.name)));
    }
    setTags((t) => (t.includes(slug) ? t : [...t, slug]));
    setNewCompany("");
  };

  const setSource = (i: number, k: keyof Source, v: string) =>
    set("sources", a.sources.map((s, j) => (j === i ? { ...s, [k]: v } : s)));

  const statusLabel: Record<Status, string> = { draft: "Draft", submitted: "In review", published: scheduled ? "Scheduled" : "Published", archived: "Archived" };

  return (
    <div className="grid gap-8 lg:grid-cols-[1fr_20rem]">
      {/* ─── Writing column ─── */}
      <div className="min-w-0 space-y-6">
        <div className="flex flex-wrap items-center gap-3 text-xs text-muted">
          <a href="/admin" className="hover:text-soft">← Stories</a>
          <span className="rounded-full bg-[var(--line)] px-2 py-0.5 font-semibold uppercase tracking-wider">{updating ? (rev?.status === "submitted" ? "Update in review" : "Update to live story") : statusLabel[a.status]}</span>
          {initial.author && <span>by {initial.author.full_name}</span>}
          {a.status === "published" && !scheduled && (
            <a href={`/story/${a.slug}`} target="_blank" className="text-orange hover:underline">View live ↗</a>
          )}
        </div>

        {update?.liveChanged && !locked && (
          <div className="rounded-xl border border-orange/40 bg-orange/10 p-4 text-sm">
            The live story has changed since you started this update. The editor will see that when reviewing. To work from the latest version, discard this update and start again.
          </div>
        )}
        {(updating ? rev?.editor_note : a.editor_note) && !editor && (
          <div className="rounded-xl border border-orange/40 bg-orange/10 p-4 text-sm">
            <div className="eyebrow mb-1">Note from the editor</div>
            {updating ? rev?.editor_note : a.editor_note}
          </div>
        )}
        {locked && (
          <div className="rounded-xl border rule p-4 text-sm text-muted">
            {updating || a.status === "submitted"
              ? "This is waiting for the editor. Withdraw it if you want to keep editing."
              : a.status === "published"
                ? "This story is published. Suggest an edit to change it. Readers keep seeing the current version until an editor approves yours."
                : "This story is archived. Only an editor can change it."}
          </div>
        )}

        <fieldset disabled={locked} className="space-y-6">
          <div>
            <label htmlFor="title" className="label">Headline</label>
            <textarea id="title" rows={2} className="field headline resize-none text-2xl md:text-3xl" value={a.title === "Untitled story" ? "" : a.title}
              placeholder="WPP restructures its East Africa operations" onChange={(e) => set("title", e.target.value)} maxLength={160} />
          </div>
          <div>
            <label htmlFor="dek" className="label">Summary (one or two sentences under the headline)</label>
            <textarea id="dek" rows={2} className="field resize-none text-lg" value={a.dek ?? ""} maxLength={300}
              placeholder="What happened, and why it matters." onChange={(e) => set("dek", e.target.value)} />
          </div>

          {/* Body */}
          <div className="rounded-xl border rule">
            <div className="flex flex-wrap items-center gap-1 border-b rule p-2">
              {(["write", "preview"] as const).map((t) => (
                <button key={t} type="button" onClick={() => setTab(t)}
                  className={`rounded-md px-3 py-1.5 text-xs capitalize ${tab === t ? "bg-panel text-soft" : "text-muted hover:text-soft"}`}>{t}</button>
              ))}
              {tab === "write" && (
                <div className="ml-2 flex flex-wrap gap-1 border-l rule pl-2 text-xs">
                  {[
                    ["B", () => wrap("**"), "Bold"],
                    ["I", () => wrap("*"), "Italic"],
                    ["H2", () => linePrefix("## "), "Heading"],
                    ["H3", () => linePrefix("### "), "Subheading"],
                    ["❝", () => linePrefix("> "), "Quote"],
                    ["•", () => linePrefix("- "), "Bullet list"],
                    ["1.", () => linePrefix("1. "), "Numbered list"],
                    ["Link", insertLink, "Link"],
                  ].map(([l, fn, title]) => (
                    <button key={title as string} type="button" title={title as string} aria-label={title as string}
                      onClick={fn as () => void} className="rounded-md px-2.5 py-1.5 text-muted hover:bg-panel hover:text-soft">{l as string}</button>
                  ))}
                  <button type="button" onClick={() => fileRef.current?.click()} className="rounded-md px-2.5 py-1.5 text-muted hover:bg-panel hover:text-soft">Image</button>
                  <input ref={fileRef} type="file" accept="image/*" hidden onChange={(e) => insertImage(e.target.files?.[0])} />
                </div>
              )}
              <span className="ml-auto pr-2 text-xs text-muted">{words} words · {Math.max(1, Math.round(words / 220))} min read</span>
            </div>
            {tab === "write" ? (
              <textarea ref={bodyRef} aria-label="Story body" className="block min-h-[28rem] w-full resize-y bg-transparent p-5 font-mono text-[0.95rem] leading-relaxed outline-none"
                value={a.body} onChange={(e) => set("body", e.target.value)}
                placeholder={"Write the story here.\n\n## Use headings for sections\n\n> Quotes look like this\n\nLink to sources in the text and list them under Sources."} />
            ) : (
              <div className="prose-desk min-h-[28rem] p-6">
                {a.body.trim() ? <ReactMarkdown remarkPlugins={[remarkGfm]}>{storyMarkdown(a.body)}</ReactMarkdown> : <p className="text-muted">Nothing to preview yet.</p>}
              </div>
            )}
          </div>

          {/* Sources */}
          <div className="rounded-xl border rule p-5">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="font-semibold">Sources</h2>
                <p className="text-xs text-muted">Credit the original reporting. Shown at the end of the story.</p>
              </div>
              <button type="button" className="btn-ghost" onClick={() => set("sources", [...a.sources, { title: "", publisher: "", url: "" }])}>+ Add source</button>
            </div>
            <div className="mt-4 space-y-3">
              {a.sources.length === 0 && <p className="text-sm text-muted">No sources yet.</p>}
              {a.sources.map((s, i) => (
                <div key={i} className="grid gap-2 md:grid-cols-[1.4fr_1fr_1.4fr_auto]">
                  <input className="field" aria-label="Source title" placeholder="Article title" value={s.title} onChange={(e) => setSource(i, "title", e.target.value)} />
                  <input className="field" aria-label="Publisher" placeholder="Publisher (e.g. Campaign)" value={s.publisher ?? ""} onChange={(e) => setSource(i, "publisher", e.target.value)} />
                  <input className="field" aria-label="Link" placeholder="https://…" value={s.url} onChange={(e) => setSource(i, "url", e.target.value)} />
                  <button type="button" aria-label="Remove source" className="text-muted hover:text-danger" onClick={() => set("sources", a.sources.filter((_, j) => j !== i))}>✕</button>
                </div>
              ))}
            </div>
          </div>

          {/* SEO */}
          <details className="rounded-xl border rule p-5">
            <summary className="cursor-pointer font-semibold">{updating ? "Search preview" : "Web address & search preview"}</summary>
            <div className="mt-4 space-y-4">
              <div hidden={updating}>
                <label htmlFor="slug" className="label">Web address</label>
                <div className="flex items-center gap-2 text-sm">
                  <span className="text-muted">/story/</span>
                  <input id="slug" className="field" value={slugTouched ? a.slug : slugify(a.title)}
                    onChange={(e) => { setSlugTouched(true); set("slug", e.target.value); }} />
                </div>
                {a.status === "published" && <p className="mt-1 text-xs text-orange">Changing this breaks links already shared.</p>}
              </div>
              <div>
                <label htmlFor="seot" className="label">Search title (optional, defaults to the headline)</label>
                <input id="seot" className="field" maxLength={70} value={a.seo_title ?? ""} onChange={(e) => set("seo_title", e.target.value)} />
              </div>
              <div>
                <label htmlFor="seod" className="label">Search description (optional, defaults to the summary)</label>
                <textarea id="seod" rows={2} className="field" maxLength={160} value={a.seo_description ?? ""} onChange={(e) => set("seo_description", e.target.value)} />
              </div>
            </div>
          </details>
        </fieldset>
      </div>

      {/* ─── Side panel ─── */}
      <aside className="space-y-5 lg:sticky lg:top-6 lg:self-start">
        {msg && (
          <p role="status" className={`rounded-lg border px-4 py-3 text-sm ${msg.kind === "ok" ? "border-ok/40 bg-ok/10" : "border-danger/40 bg-danger/10"}`}>{msg.text}</p>
        )}

        {/* Actions */}
        <div className="space-y-3 rounded-xl border rule p-5">
          {editor ? (
            <>
              <button className="btn w-full" disabled={busy} onClick={() => save({ status: "published", published_at: a.status === "published" && !scheduled ? a.published_at : new Date().toISOString() }, "Published ✓ It's live on the Desk.")}>
                {a.status === "published" && !scheduled ? "Update live story" : "Publish now"}
              </button>
              <button className="btn-ghost w-full justify-center" disabled={busy} onClick={() => save({}, "Saved")}>Save</button>
              <div className="border-t rule pt-3">
                <label htmlFor="sch" className="label">Or schedule for (your time)</label>
                <div className="flex gap-2">
                  <input id="sch" type="datetime-local" className="field" value={scheduleAt} onChange={(e) => setScheduleAt(e.target.value)} />
                  <button className="btn-ghost" disabled={busy || !scheduleAt}
                    onClick={() => save({ status: "published", published_at: fromLocal(scheduleAt) }, "Scheduled ✓")}>Set</button>
                </div>
              </div>
              {a.status === "published" && (
                <button className="w-full text-xs text-muted hover:text-soft" disabled={busy} onClick={() => save({ status: "draft", published_at: null }, "Unpublished. It's a draft again.")}>Unpublish</button>
              )}
              {a.status !== "archived" ? (
                <button className="w-full text-xs text-muted hover:text-danger" disabled={busy} onClick={() => save({ status: "archived" }, "Archived")}>Archive</button>
              ) : (
                <button className="w-full text-xs text-muted hover:text-soft" disabled={busy} onClick={() => save({ status: "draft" }, "Restored to drafts")}>Restore to drafts</button>
              )}
            </>
          ) : updating ? (
            <>
              <fieldset disabled={locked} className="space-y-3">
                <legend className="font-semibold">What changed?</legend>
                {([["fix", "Small fix or improvement", "Spelling, wording, a better photo or link"], ["correction", "Factual correction", "A name, number, date or claim was wrong"]] as const).map(([k, l, d]) => (
                  <label key={k} className="flex cursor-pointer gap-3 text-sm">
                    <input type="radio" name="kind" className="mt-1 accent-[var(--color-orange)]" checked={kind === k} onChange={() => setKind(k)} />
                    <span>{l}<span className="block text-xs text-muted">{d}</span></span>
                  </label>
                ))}
                <textarea aria-label="What changed" rows={3} maxLength={400} className="field text-sm" value={note} onChange={(e) => setNote(e.target.value)}
                  placeholder={kind === "correction" ? "An earlier version said the deal was worth $5bn. It is $5.6bn." : "Fixed a typo in the headline."} />
                <p className="text-xs text-muted">{kind === "correction" ? "Readers will see this note at the end of the story." : "Only the editor sees this."}</p>
              </fieldset>
              {locked ? (
                <button className="btn-ghost w-full justify-center" disabled={busy} onClick={() => saveUpdate("draft", "Withdrawn. You can keep editing.")}>Withdraw to keep editing</button>
              ) : (
                <>
                  <button className="btn w-full" disabled={busy} onClick={() => saveUpdate("submitted", "Sent to the editor for review ✓")}>Submit update</button>
                  <button className="btn-ghost w-full justify-center" disabled={busy} onClick={() => saveUpdate("draft", "Saved. The live story hasn't changed.")}>Save for later</button>
                </>
              )}
              <button className="w-full text-xs text-muted hover:text-danger" disabled={busy} onClick={discardUpdate}>Discard update</button>
            </>
          ) : own && a.status === "published" ? (
            <a href={`/admin/story/${a.id}/update`} className="btn w-full justify-center text-center">
              {pending === "submitted" ? "See your update in review" : pending ? "Continue your update" : "Suggest an edit"}
            </a>
          ) : own && a.status === "submitted" ? (
            <>
              <button className="btn w-full" disabled>Waiting for review</button>
              <button className="btn-ghost w-full justify-center" disabled={busy} onClick={() => save({ status: "draft" }, "Back to drafts. You can edit again.")}>Withdraw to keep editing</button>
            </>
          ) : locked ? <p className="text-sm text-muted">Nothing to do here.</p> : (
            <>
              <button className="btn w-full" disabled={busy} onClick={() => {
                const words = a.body.trim().split(/\s+/).filter(Boolean).length;
                if (!a.title.trim() || a.title.trim() === "Untitled story") return setMsg({ kind: "err", text: "Give your story a headline before submitting." });
                if (words < 40) return setMsg({ kind: "err", text: `Your story is only ${words} ${words === 1 ? "word" : "words"} long. Write the story before submitting it for review.` });
                void save({ status: "submitted" }, "Sent to the editor for review ✓");
              }}>
                Submit for review
              </button>
              <button className="btn-ghost w-full justify-center" disabled={busy} onClick={() => save({}, "Draft saved")}>Save draft</button>
            </>
          )}
          {!updating && (editor || (own && a.status === "draft")) && (
            <div className="border-t rule pt-3">
              <DeleteStoryButton id={a.id} title={a.title} published={a.status === "published"} variant="panel" after="list" />
            </div>
          )}
        </div>

        {editor && pending && (
          <a href={`/admin/story/${a.id}/update`} className="block rounded-xl border border-orange/40 bg-orange/10 p-5 text-sm hover:border-orange">
            <span className="font-semibold">{pending === "submitted" ? "An update is waiting for your review →" : "The writer is working on an update"}</span>
            <span className="mt-1 block text-xs text-muted">{pending === "submitted" ? "Review it before you edit this story yourself." : "If you change the story now, they'll be told it moved on."}</span>
          </a>
        )}

        {/* Correction note (editor, live stories) */}
        {editor && a.status === "published" && (
          <div className="rounded-xl border rule p-5">
            <label htmlFor="corr" className="label">Correction note (only when a fact was wrong)</label>
            {a.corrections.map((c, i) => (
              <div key={c.at} className="mb-2 flex items-start justify-between gap-2 rounded-md bg-panel p-2.5 text-xs">
                <span>{c.note}</span>
                <button type="button" aria-label="Remove correction note" className="text-muted hover:text-danger" onClick={() => set("corrections", a.corrections.filter((_, j) => j !== i))}>✕</button>
              </div>
            ))}
            <textarea id="corr" rows={2} maxLength={400} className="field text-sm" value={correction} onChange={(e) => setCorrection(e.target.value)} placeholder="An earlier version said…" />
            <p className="mt-1 text-xs text-muted">Readers see it at the end of the story once you update it.</p>
          </div>
        )}

        {/* Breaking (editor) */}
        {editor && (
          <div className="rounded-xl border rule p-5">
            <label className="flex cursor-pointer items-center justify-between gap-3">
              <span>
                <span className="font-semibold">Breaking news</span>
                <span className="block text-xs text-muted">Banner across the front page</span>
              </span>
              <input type="checkbox" className="h-5 w-5 accent-[var(--color-orange)]" checked={a.is_breaking} onChange={(e) => set("is_breaking", e.target.checked)} />
            </label>
            {a.is_breaking && (
              <div className="mt-3">
                <label htmlFor="bu" className="label">Show banner until (blank = 24 hours)</label>
                <input id="bu" type="datetime-local" className="field" value={toLocal(a.breaking_until)} onChange={(e) => set("breaking_until", fromLocal(e.target.value))} />
              </div>
            )}
          </div>
        )}

        <fieldset disabled={locked} className="space-y-5">
          {/* Section */}
          <div className="rounded-xl border rule p-5" hidden={updating}>
            <label htmlFor="sec" className="label">Section</label>
            <select id="sec" className="field" value={a.section_slug} onChange={(e) => set("section_slug", e.target.value)}>
              {sections.map((s) => <option key={s.slug} value={s.slug}>{s.name}</option>)}
            </select>
          </div>

          {/* Companies */}
          <div className="rounded-xl border rule p-5">
            <div className="label">Companies in this story</div>
            <div className="flex flex-wrap gap-1.5">
              {companies.map((c) => {
                const on = tags.includes(c.slug);
                return (
                  <button key={c.slug} type="button" aria-pressed={on}
                    onClick={() => setTags((t) => (on ? t.filter((x) => x !== c.slug) : [...t, c.slug]))}
                    className={`rounded-full border px-2.5 py-1 text-xs transition-colors ${on ? "border-orange bg-orange/15 text-soft" : "rule text-muted hover:text-soft"}`}>
                    {c.name}
                  </button>
                );
              })}
            </div>
            <div className="mt-3 flex gap-2">
              <input className="field text-sm" aria-label="Add a company" placeholder="Add a company…" value={newCompany}
                onChange={(e) => setNewCompany(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); void addCompany(); } }} />
              <button type="button" className="btn-ghost" onClick={addCompany}>Add</button>
            </div>
          </div>

          {/* Cover */}
          <div className="rounded-xl border rule p-5">
            <div className="label">Cover image</div>
            {a.cover_url ? (
              <img src={a.cover_url} alt="" className="mb-3 aspect-[16/10] w-full rounded-md object-cover" />
            ) : (
              <div className="mb-3 flex aspect-[16/10] items-center justify-center rounded-md border border-dashed rule text-xs text-muted">No cover yet</div>
            )}
            <div className="flex gap-2">
              <button type="button" className="btn-ghost" onClick={() => coverRef.current?.click()}>{a.cover_url ? "Replace" : "Upload"}</button>
              {a.cover_url && <button type="button" className="text-xs text-muted hover:text-danger" onClick={() => set("cover_url", null)}>Remove</button>}
              <input ref={coverRef} type="file" accept="image/*" hidden onChange={(e) => onCover(e.target.files?.[0])} />
            </div>
            <input className="field mt-3 text-sm" aria-label="Caption and credit" placeholder="Caption and photo credit" value={a.cover_caption ?? ""} onChange={(e) => set("cover_caption", e.target.value)} />
            <p className="mt-2 text-xs text-muted">Wide images work best (16:9, under 5 MB). Only use images you have the right to publish.</p>
          </div>
        </fieldset>

        {/* Editor note */}
        {editor && !own && a.status !== "published" && (
          <div className="rounded-xl border rule p-5">
            <label htmlFor="note" className="label">Note to the writer</label>
            <textarea id="note" rows={3} className="field text-sm" value={a.editor_note ?? ""} placeholder="Feedback before publishing…" onChange={(e) => set("editor_note", e.target.value)} />
            <button className="btn-ghost mt-2" disabled={busy} onClick={() => save({ status: "draft" }, "Sent back to the writer with your note")}>Send back to writer</button>
          </div>
        )}
      </aside>
    </div>
  );
}
