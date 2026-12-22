"use client";
/* eslint-disable @next/next/no-img-element */
import { useMemo, useRef, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/browser";
import type { Profile } from "@/lib/types";
import AvatarCropper from "@/components/AvatarCropper";

// Add https:// if the writer leaves it off
const normUrl = (v?: string | null) => {
  const t = (v ?? "").trim();
  if (!t) return null;
  return /^https?:\/\//i.test(t) ? t : `https://${t}`;
};

export function ProfileForm({ me, email }: { me: Profile; email: string }) {
  const supabase = useMemo(() => createClient(), []);
  const router = useRouter();
  const [p, setP] = useState(me);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ kind: "ok" | "err"; text: string } | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const set = (k: keyof Profile) => (e: { target: { value: string } }) => setP((x) => ({ ...x, [k]: e.target.value }));

  const [picked, setPicked] = useState<File | null>(null);
  const pick = (f?: File) => {
    if (fileRef.current) fileRef.current.value = "";
    if (!f) return;
    if (!f.type.startsWith("image/")) return setMsg({ kind: "err", text: "Choose an image file." });
    if (f.size > 20 * 1024 * 1024) return setMsg({ kind: "err", text: "Photos must be under 20 MB." });
    setMsg(null);
    setPicked(f);
  };

  const upload = async (blob: Blob) => {
    setPicked(null);
    const path = `${me.id}/avatar-${Date.now().toString(36)}.jpg`;
    const { error } = await supabase.storage.from("media").upload(path, blob, { contentType: "image/jpeg" });
    if (error) return setMsg({ kind: "err", text: error.message });
    setP((x) => ({ ...x, avatar_url: supabase.storage.from("media").getPublicUrl(path).data.publicUrl }));
    setMsg({ kind: "ok", text: "Photo ready. Save your profile to keep it." });
  };

  const save = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    const { error } = await supabase.from("profiles").update({
      full_name: p.full_name.trim(), title: p.title?.trim() || null, bio: p.bio?.trim() || null,
      avatar_url: p.avatar_url, twitter: p.twitter?.trim() || null, linkedin: p.linkedin?.trim() || null,
      website: normUrl(p.website),
    }).eq("id", me.id);
    setBusy(false);
    setMsg(error ? { kind: "err", text: error.message } : { kind: "ok", text: "Profile saved" });
    router.refresh();
  };

  return (
    <form onSubmit={save} className="mx-auto max-w-2xl space-y-6">
      <div>
        <div className="eyebrow">Your byline</div>
        <h1 className="headline mt-2 text-3xl">My profile</h1>
        <p className="mt-2 text-sm text-muted">Shown on your stories and your author page. Signed in as {email}.</p>
      </div>
      <div className="flex items-center gap-5">
        {p.avatar_url ? <img src={p.avatar_url} alt="" className="h-20 w-20 rounded-full object-cover" />
          : <span className="flex h-20 w-20 items-center justify-center rounded-full bg-panel text-2xl font-semibold">{(p.full_name || "?").slice(0, 1)}</span>}
        <button type="button" className="btn-ghost" onClick={() => fileRef.current?.click()}>{p.avatar_url ? "Change photo" : "Upload photo"}</button>
        <input ref={fileRef} type="file" accept="image/*" hidden onChange={(e) => pick(e.target.files?.[0])} />
        {picked && <AvatarCropper file={picked} onCancel={() => setPicked(null)} onDone={upload} />}
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        <div><label htmlFor="n" className="label">Name</label><input id="n" className="field" required value={p.full_name} onChange={set("full_name")} /></div>
        <div><label htmlFor="t" className="label">Title (e.g. Contributor, Editor)</label><input id="t" className="field" value={p.title ?? ""} onChange={set("title")} /></div>
      </div>
      <div><label htmlFor="b" className="label">Short bio</label><textarea id="b" rows={3} maxLength={400} className="field" value={p.bio ?? ""} onChange={set("bio")} /></div>
      <div className="grid gap-4 md:grid-cols-2">
        <div><label htmlFor="li" className="label">LinkedIn URL</label><input id="li" className="field" value={p.linkedin ?? ""} onChange={set("linkedin")} /></div>
        <div><label htmlFor="tw" className="label">X handle</label><input id="tw" className="field" placeholder="@" value={p.twitter ?? ""} onChange={set("twitter")} /></div>
        <div className="md:col-span-2"><label htmlFor="web" className="label">Personal portfolio or website</label><input id="web" type="text" inputMode="url" className="field" placeholder="yourname.com" value={p.website ?? ""} onChange={set("website")} /></div>
      </div>
      {msg && <p role="status" className={`text-sm ${msg.kind === "ok" ? "text-ok" : "text-danger"}`}>{msg.text}</p>}
      <button className="btn" disabled={busy}>{busy ? "Saving…" : "Save profile"}</button>
    </form>
  );
}
