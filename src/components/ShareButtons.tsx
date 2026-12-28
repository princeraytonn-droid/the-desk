"use client";
import { useState } from "react";

export function ShareButtons({ url, title, vertical = false }: { url: string; title: string; vertical?: boolean }) {
  const [copied, setCopied] = useState(false);
  // Tagged so Insights can tell where a shared link was opened from
  const u = (from: string) => encodeURIComponent(`${url}?utm_source=${from}`);
  const t = encodeURIComponent(title);
  const links = [
    { label: "WhatsApp", short: "WA", href: `https://wa.me/?text=${t}%20${u("whatsapp")}` },
    { label: "LinkedIn", short: "in", href: `https://www.linkedin.com/sharing/share-offsite/?url=${u("linkedin")}` },
    { label: "X", short: "X", href: `https://x.com/intent/post?text=${t}&url=${u("x")}` },
  ];
  const cls = "flex h-10 min-w-10 items-center justify-center rounded-full border rule px-3 text-xs font-semibold text-muted transition-colors hover:border-orange hover:text-soft";
  return (
    <div className={`flex gap-2 ${vertical ? "flex-col items-center" : "flex-wrap items-center"}`}>
      {!vertical && <span className="mr-1 text-xs text-muted">Share</span>}
      {links.map((l) => (
        <a key={l.label} href={l.href} target="_blank" rel="noopener noreferrer" aria-label={`Share on ${l.label}`} className={cls}>
          {vertical ? l.short : l.label}
        </a>
      ))}
      <button
        type="button"
        className={cls}
        aria-label="Copy link"
        onClick={async () => {
          await navigator.clipboard.writeText(url);
          setCopied(true);
          setTimeout(() => setCopied(false), 1600);
        }}
      >
        {copied ? "✓" : vertical ? "🔗" : "Copy link"}
      </button>
    </div>
  );
}
