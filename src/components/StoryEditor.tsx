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
import type { Article, Company, Profile, Section, Source, Status } from "@/lib/types";

type Props = {
  me: Profile;
  initial: Article & { author: { full_name: string } | null };
  sections: Section[];
  companies: Company[];
  initialTags: string[];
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

export function StoryEditor({ me, initial, sections, companies: allCompanies, initialTags }: Props) {
  const supabase = useMemo(() => createClient(), []);
  const router = useRouter();
  const editor = me.role === "editor";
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

  const locked = !editor && !(own && (a.status === "draft" || a.status === "submitted"));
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
        ? { is_breaking: next.is_breaking, breaking_until: next.breaking_until, published_at: next.published_at, editor_note: next.editor_note?.trim() || null }
        : {}),
    };
    const { data, error } = await supabase.from("articles").update(row).eq("id", a.id).select("*").single();
    if (error) {
      setBusy(false);
      const text = error.message.includes("articles_slug_key")
        ? "Another story already uses this web address. Change the address below."
        : error.message;
      return setMsg({ kind: "err", text });
    }
    // Company tags: replace the set
    await supabase.from("article_companies").delete().eq("article_id", a.id);
    if (tags.length) await supabase.from("article_companies").insert(tags.map((t) => ({ article_id: a.id, company_slug: t })));

    setA(data as Article);
    if (!slugTouched) setSlugTouched(true);
    if ((data as Article).status === "published" || initial.status === "published") await refreshPublic((data as Article).slug);
    setBusy(false);
    setMsg({ kind: "ok", text: okText });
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
          <span className="rounded-full bg-[var(--line)] px-2 py-0.5 font-semibold uppercase tracking-wider">{statusLabel[a.status]}</span>
          {initial.author && <span>by {initial.author.full_name}</span>}
          {a.status === "published" && !scheduled && (
            <a href={`/story/${a.slug}`} target="_blank" className="text-orange hover:underline">View live ↗</a>
          )}
        </div>

        {a.editor_note && !editor && (
          <div className="rounded-xl border border-orange/40 bg-orange/10 p-4 text-sm">
            <div className="eyebrow mb-1">Note from the editor</div>
            {a.editor_note}
          </div>
        )}
        {locked && (
          <div className="rounded-xl border rule p-4 text-sm text-muted">
            This story is {a.status === "published" ? "published" : a.status}. Only the editor can change it now.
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
            <summary className="cursor-pointer font-semibold">Web address & search preview</summary>
            <div className="mt-4 space-y-4">
              <div>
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
          ) : locked ? null : (
            <>
              <button className="btn w-full" disabled={busy || a.status === "submitted"} onClick={() => {
                const words = a.body.trim().split(/\s+/).filter(Boolean).length;
                if (!a.title.trim() || a.title.trim() === "Untitled story") return setMsg({ kind: "err", text: "Give your story a headline before submitting." });
                if (words < 40) return setMsg({ kind: "err", text: `Your story is only ${words} ${words === 1 ? "word" : "words"} long. Write the story before submitting it for review.` });
                void save({ status: "submitted" }, "Sent to the editor for review ✓");
              }}>
                {a.status === "submitted" ? "Waiting for review" : "Submit for review"}
              </button>
              <button className="btn-ghost w-full justify-center" disabled={busy} onClick={() => save({}, "Draft saved")}>Save draft</button>
              {a.status === "submitted" && (
                <button className="w-full text-xs text-muted hover:text-soft" disabled={busy} onClick={() => save({ status: "draft" }, "Back to drafts")}>Withdraw to keep editing</button>
              )}
            </>
          )}
          {(editor || (own && a.status === "draft")) && (
            <div className="border-t rule pt-3">
              <DeleteStoryButton id={a.id} title={a.title} published={a.status === "published"} variant="panel" after="list" />
            </div>
          )}
        </div>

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
          <div className="rounded-xl border rule p-5">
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
        {editor && !own && (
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
