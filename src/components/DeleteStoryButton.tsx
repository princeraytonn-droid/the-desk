"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { deleteStory } from "@/app/admin/actions";

export default function DeleteStoryButton({ id, title, published, variant = "row", after = "refresh" }:
  { id: string; title: string; published: boolean; variant?: "row" | "panel"; after?: "refresh" | "list" }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  const run = async () => {
    const warn = published
      ? `Delete “${title}”?\n\nIt's live on the site. Deleting removes it from The Desk for good and its link will stop working. If you only want it off the site, use Unpublish or Archive instead.\n\nThis can't be undone.`
      : `Delete “${title}” permanently?\n\nThis can't be undone.`;
    if (!confirm(warn)) return;
    setBusy(true);
    const res = await deleteStory(id);
    setBusy(false);
    if (res?.error) return alert(res.error);
    if (after === "list") router.push("/admin");
    router.refresh();
  };

  if (variant === "panel")
    return (
      <button type="button" onClick={run} disabled={busy}
        className="w-full rounded-full border border-danger/40 px-4 py-2 text-sm text-danger transition-colors hover:bg-danger/10 disabled:opacity-50">
        {busy ? "Deleting…" : "Delete story"}
      </button>
    );
  return (
    <button type="button" onClick={run} disabled={busy} aria-label={`Delete ${title}`} title="Delete"
      className="rounded-full p-2 text-muted transition-colors hover:bg-danger/10 hover:text-danger disabled:opacity-50">
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6M10 11v6M14 11v6"/>
      </svg>
    </button>
  );
}
