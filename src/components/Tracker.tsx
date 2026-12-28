"use client";
import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { SITE } from "@/lib/site";

const send = (body: object) =>
  fetch("/api/track", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body), keepalive: true }).catch(() => {});

/**
 * Counts views and reads. The browser only remembers dates ("last here in 2027-03"), never an ID,
 * so we can count readers without being able to recognise anyone.
 * A read = 30 seconds with the story on screen, and at least three quarters of it scrolled past.
 */
export function Tracker() {
  const path = usePathname();
  useEffect(() => {
    if (window.location.host !== new URL(SITE.url).host) return;
    const nav = performance.getEntriesByType("navigation")[0] as PerformanceNavigationTiming | undefined;
    const w = window as unknown as { __deskSeen?: string };
    const reload = !w.__deskSeen && nav?.type === "reload";
    if (w.__deskSeen !== path) {
      w.__deskSeen = path;
      const day = new Date().toLocaleDateString("en-CA", { timeZone: "Africa/Nairobi" });
      let v = 0, d = 0, m = 0, y = 0, e = 0;
      try {
        const last = localStorage.getItem("desk-last-day") ?? "";
        const seen = Number(localStorage.getItem("desk-last-seen") ?? 0);
        v = Date.now() - seen > 30 * 60 * 1000 ? 1 : 0;
        d = last !== day ? 1 : 0;
        m = last.slice(0, 7) !== day.slice(0, 7) ? 1 : 0;
        y = last.slice(0, 4) !== day.slice(0, 4) ? 1 : 0;
        e = last ? 0 : 1;
        localStorage.setItem("desk-last-day", day);
        localStorage.setItem("desk-last-seen", String(Date.now()));
      } catch { /* storage blocked: still count the view */ }
      const url = new URL(window.location.href);
      const u = url.searchParams.get("utm_source");
      if (!reload || v) send({ k: "view", p: path, v, d, m, y, e, r: document.referrer, u });
      if (u) {
        url.searchParams.delete("utm_source");
        window.history.replaceState(window.history.state, "", url);
      }
    }

    if (!path.startsWith("/story/")) return;
    const key = `desk-read:${path}`;
    try { if (sessionStorage.getItem(key)) return; } catch { /* ignore */ }
    let secs = 0, deep = false;
    const check = () => {
      const el = document.querySelector("[data-story-body]");
      if (!el) return;
      const r = el.getBoundingClientRect();
      if (r.top + r.height * 0.75 <= window.innerHeight) deep = true;
    };
    const t = setInterval(() => {
      if (document.visibilityState !== "visible") return;
      secs += 1;
      check();
      if (secs >= 30 && deep) {
        clearInterval(t);
        try { sessionStorage.setItem(key, "1"); localStorage.setItem("desk-last-seen", String(Date.now())); } catch { /* ignore */ }
        send({ k: "read", p: path });
      }
    }, 1000);
    return () => clearInterval(t);
  }, [path]);
  return null;
}
