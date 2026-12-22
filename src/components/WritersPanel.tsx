"use client";
/* eslint-disable @next/next/no-img-element */
import { useMemo, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/browser";
import type { Profile } from "@/lib/types";

export function WritersPanel({ me, people, tally }: { me: Profile; people: Profile[]; tally: Record<string, { published: number; total: number }> }) {
  const supabase = useMemo(() => createClient(), []);
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ kind: "ok" | "err"; text: string } | null>(null);

  const invite = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setMsg(null);
    const { data, error } = await supabase.functions.invoke("invite-writer", {
      body: { email: email.trim(), full_name: name.trim(), redirect_to: `${window.location.origin}/admin/welcome` },
    });
    setBusy(false);
    if (error || data?.error) {
      let text = data?.error || error?.message || "Could not send the invitation.";
      try {
        const ctx = (error as { context?: Response })?.context;
        if (ctx) text = (await ctx.json()).error ?? text;
      } catch { /* keep default text */ }
      return setMsg({ kind: "err", text });
    }
    setMsg({ kind: "ok", text: `Invitation sent to ${email.trim()}. The link works once and expires in 24 hours.` });
    setEmail("");
    setName("");
    router.refresh();
  };

  const setRole = async (p: Profile, role: "editor" | "writer") => {
    if (p.id === me.id && role === "writer" && !confirm("Remove your own editor access? Another editor would need to restore it.")) return;
    const { error } = await supabase.from("profiles").update({ role }).eq("id", p.id);
    if (error) setMsg({ kind: "err", text: error.message });
    else router.refresh();
  };

  const manage = async (p: Profile, action: "remove" | "restore") => {
    const n = tally[p.id]?.published ?? 0;
    const who = p.full_name || "this writer";
    const ask = action === "restore"
      ? `Let ${who} sign in again?`
      : n > 0
        ? `Remove ${who}?\n\nThey won't be able to sign in. Their unpublished drafts will be deleted. Their ${n} published ${n === 1 ? "story stays" : "stories stay"} on the site under their name.`
        : `Remove ${who}?\n\nTheir account and any unpublished drafts will be deleted permanently. This can't be undone.`;
    if (!confirm(ask)) return;
    setMsg(null);
    const { data, error } = await supabase.functions.invoke("manage-writer", { body: { id: p.id, action } });
    if (error || data?.error) {
      let text = data?.error || error?.message || "Something went wrong.";
      try { const ctx = (error as { context?: Response })?.context; if (ctx) text = (await ctx.json()).error ?? text; } catch { /* keep default */ }
      return setMsg({ kind: "err", text });
    }
    setMsg({ kind: "ok", text: data.result === "deleted" ? `${who} was removed and their account deleted.` : data.result === "removed" ? `${who} was removed. Their published stories stay up.` : `${who} can sign in again.` });
    router.refresh();
  };

  return (
    <div className="grid gap-8 lg:grid-cols-[1fr_22rem]">
      <div>
        <div className="eyebrow">Newsroom</div>
        <h1 className="headline mt-2 text-3xl">Writers</h1>
        <ul className="mt-6 divide-y divide-[var(--line)] rounded-xl border rule">
          {people.map((p) => (
            <li key={p.id} className={`flex ${p.removed_at ? "opacity-60" : ""} flex-wrap items-center gap-4 px-5 py-4`}>
              {p.avatar_url ? (
                <img src={p.avatar_url} alt="" className="h-10 w-10 rounded-full object-cover" />
              ) : (
                <span className="flex h-10 w-10 items-center justify-center rounded-full bg-panel font-semibold">{(p.full_name || "?").slice(0, 1)}</span>
              )}
              <div className="min-w-0 flex-1">
                <div className="font-medium">{p.full_name || "Invited writer"} {p.id === me.id && <span className="text-xs text-muted">(you)</span>}</div>
                <div className="text-xs text-muted">
                  {tally[p.id]?.published ?? 0} published · {tally[p.id]?.total ?? 0} total
                  {p.slug && <> · <a className="hover:text-orange" href={`/author/${p.slug}`} target="_blank">author page ↗</a></>}
                </div>
              </div>
              {p.removed_at ? (
                <>
                  <span className="rounded-full bg-panel px-3 py-1 text-xs text-muted">Removed</span>
                  <button type="button" className="btn-ghost text-sm" onClick={() => manage(p, "restore")}>Restore</button>
                </>
              ) : (
              <>
              <select aria-label={`Role for ${p.full_name}`} className="field w-auto text-sm" value={p.role}
                onChange={(e) => setRole(p, e.target.value as "editor" | "writer")}>
                <option value="writer">Writer</option>
                <option value="editor">Editor</option>
              </select>
              {p.id !== me.id && p.role === "writer" && (
                <button type="button" className="text-sm text-muted hover:text-danger" onClick={() => manage(p, "remove")}>Remove</button>
              )}
              </>
              )}
            </li>
          ))}
        </ul>
        <p className="mt-3 text-xs text-muted">
          Writers draft and submit stories. Editors publish, mark breaking news and manage the newsroom.
          To remove an editor, change them to Writer first.
        </p>
      </div>

      <form onSubmit={invite} className="space-y-4 self-start rounded-xl border rule p-6">
        <h2 className="font-semibold">Invite a writer</h2>
        <div>
          <label htmlFor="iname" className="label">Name</label>
          <input id="iname" className="field" value={name} onChange={(e) => setName(e.target.value)} required maxLength={80} />
        </div>
        <div>
          <label htmlFor="iemail" className="label">Email</label>
          <input id="iemail" type="email" className="field" value={email} onChange={(e) => setEmail(e.target.value)} required />
        </div>
        {msg && <p role="status" className={`text-sm ${msg.kind === "ok" ? "text-ok" : "text-danger"}`}>{msg.text}</p>}
        <button className="btn w-full" disabled={busy}>{busy ? "Sending…" : "Send invitation"}</button>
        <p className="text-xs text-muted">They get an email with a link to set their password. They join as a writer.</p>
      </form>
    </div>
  );
}
