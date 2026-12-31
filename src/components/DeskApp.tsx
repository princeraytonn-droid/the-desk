"use client";
import { useEffect, useMemo, useState } from "react";
import { createClient } from "@/lib/supabase/browser";

type InstallEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> };
declare global { interface Window { deskInstall?: InstallEvent | null } }

const register = () => navigator.serviceWorker.register("/desk-sw.js", { scope: "/admin" });
const keyBytes = (k: string) => {
  const s = atob(k.replace(/-/g, "+").replace(/_/g, "/").padEnd(Math.ceil(k.length / 4) * 4, "="));
  return Uint8Array.from(s, (c) => c.charCodeAt(0));
};

/** Runs on every newsroom page: starts the app part and keeps the number on the icon right. */
export function DeskAppStart({ waiting }: { waiting: number }) {
  useEffect(() => {
    if ("serviceWorker" in navigator) void register().catch(() => {});
    const keep = (e: Event) => { e.preventDefault(); window.deskInstall = e as InstallEvent; window.dispatchEvent(new Event("desk-install")); };
    const done = () => { window.deskInstall = null; window.dispatchEvent(new Event("desk-install")); };
    window.addEventListener("beforeinstallprompt", keep);
    window.addEventListener("appinstalled", done);
    return () => { window.removeEventListener("beforeinstallprompt", keep); window.removeEventListener("appinstalled", done); };
  }, []);
  useEffect(() => {
    const n = navigator as Navigator & { setAppBadge?: (n: number) => Promise<void>; clearAppBadge?: () => Promise<void> };
    if (waiting > 0) void n.setAppBadge?.(waiting).catch(() => {});
    else void n.clearAppBadge?.().catch(() => {});
  }, [waiting]);
  return null;
}

type Push = "loading" | "off" | "on" | "blocked" | "unsupported" | "needs-install";

/** Install and notification settings for this device. `compact` is the reminder on the Stories page. */
export default function DeskApp({ editor, compact = false }: { editor: boolean; compact?: boolean }) {
  const supabase = useMemo(() => createClient(), []);
  const [push, setPush] = useState<Push>("loading");
  const [installed, setInstalled] = useState(true);
  const [canInstall, setCanInstall] = useState(false);
  const [ios, setIos] = useState(false);
  const [busy, setBusy] = useState(false);
  const [hidden, setHidden] = useState(true);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    const isIos = /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
    const app = window.matchMedia("(display-mode: standalone)").matches || (navigator as { standalone?: boolean }).standalone === true;
    setIos(isIos); setInstalled(app); setCanInstall(!!window.deskInstall);
    try { setHidden(localStorage.getItem("desk-app-later") === "1"); } catch { setHidden(false); }
    const sync = () => setCanInstall(!!window.deskInstall);
    window.addEventListener("desk-install", sync);
    void (async () => {
      if (!("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window))
        return setPush(isIos && !app ? "needs-install" : "unsupported");
      if (Notification.permission === "denied") return setPush("blocked");
      try {
        const sub = await (await register()).pushManager.getSubscription();
        if (sub && Notification.permission === "granted") {
          // Keep this device linked to whoever is signed in
          const j = sub.toJSON();
          const { error } = await supabase.rpc("save_push_device", { p_endpoint: sub.endpoint, p_p256dh: j.keys?.p256dh, p_auth: j.keys?.auth });
          return setPush(error ? "off" : "on");
        }
      } catch { /* falls through to off */ }
      setPush("off");
    })();
    return () => window.removeEventListener("desk-install", sync);
  }, [supabase]);

  const run = async (fn: () => Promise<void>) => {
    setBusy(true); setMsg(null);
    try { await fn(); } catch (e) { setMsg({ ok: false, text: e instanceof Error && e.message ? e.message : "That didn’t work. Please try again." }); }
    setBusy(false);
  };
  const call = async (body: Record<string, unknown>) => {
    const { data, error } = await supabase.functions.invoke("notify", { body });
    if (!error) return data as { key?: string };
    const said = await (error as { context?: Response }).context?.json?.().catch(() => null);
    throw new Error(said?.error ?? "Couldn’t reach The Desk. Check your internet and try again.");
  };

  const turnOn = () => run(async () => {
    const p = await Notification.requestPermission();
    if (p === "denied") return setPush("blocked");
    if (p !== "granted") return;
    const { key } = await call({ action: "key" });
    await register();
    const reg = await navigator.serviceWorker.getRegistration("/admin");
    if (!reg) throw new Error("");
    if (!reg.active) await new Promise<void>((done) => { const w = reg.installing ?? reg.waiting; w?.addEventListener("statechange", () => w.state === "activated" && done()); setTimeout(done, 5000); });
    const sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(key!) });
    const j = sub.toJSON();
    const { error } = await supabase.rpc("save_push_device", { p_endpoint: sub.endpoint, p_p256dh: j.keys?.p256dh, p_auth: j.keys?.auth });
    if (error) { await sub.unsubscribe(); throw new Error("Couldn’t save this device. Please try again."); }
    setPush("on");
    await call({ action: "test", endpoint: sub.endpoint });
    setMsg({ ok: true, text: "Done. A test notification is on its way." });
  });
  const test = () => run(async () => {
    const sub = await (await register()).pushManager.getSubscription();
    if (!sub) return setPush("off");
    await call({ action: "test", endpoint: sub.endpoint });
    setMsg({ ok: true, text: "Sent. It should appear in a few seconds." });
  });
  const turnOff = () => run(async () => {
    const sub = await (await register()).pushManager.getSubscription();
    if (sub) { await supabase.rpc("remove_push_device", { p_endpoint: sub.endpoint }); await sub.unsubscribe(); }
    setPush("off");
  });
  const install = () => run(async () => {
    const e = window.deskInstall;
    if (!e) return;
    await e.prompt();
    if ((await e.userChoice).outcome === "accepted") setInstalled(true);
    window.deskInstall = null; setCanInstall(false);
  });
  const later = () => { setHidden(true); try { localStorage.setItem("desk-app-later", "1"); } catch { /* fine */ } };

  const status = msg && <p role="status" className={`mt-3 text-sm ${msg.ok ? "text-ok" : "text-danger"}`}>{msg.text}</p>;
  const iosSteps = <>In Safari, tap <b className="text-soft">Share</b>, then <b className="text-soft">Add to Home Screen</b>. Open The Desk from the new icon and turn on notifications there.</>;

  if (compact) {
    if (!editor || push === "loading" || ((push === "on" || hidden || push === "unsupported" || push === "blocked") && !msg)) return null;
    return (
      <div className="mb-6 rounded-xl border border-orange/40 bg-orange/5 p-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="min-w-0 max-w-xl">
            <p className="font-semibold">Know the moment a story comes in</p>
            <p className="mt-1 text-sm text-muted">{push === "needs-install" ? iosSteps : "Get a notification on this device when a writer submits a story, even when The Desk is closed."}</p>
          </div>
          {push !== "on" && (
            <div className="flex items-center gap-2">
              {push === "off" && <button className="btn" onClick={turnOn} disabled={busy}>{busy ? "Turning on…" : "Turn on notifications"}</button>}
              <button className="btn-ghost" onClick={later}>Later</button>
            </div>
          )}
        </div>
        {status}
      </div>
    );
  }

  return (
    <section id="app" className="mx-auto mt-14 max-w-2xl border-t rule pt-10">
      <div className="eyebrow">This device</div>
      <h2 className="headline mt-2 text-xl">The Desk app</h2>
      <div className="mt-6 divide-y divide-[var(--line)] rounded-xl border rule">
        <div className="flex flex-wrap items-center justify-between gap-4 p-5">
          <div className="min-w-0 max-w-md">
            <p className="font-semibold">On your home screen</p>
            <p className="mt-1 text-sm text-muted">
              {installed ? "Installed. You’re all set." : canInstall ? "Opens straight to the newsroom, like any other app." : ios ? iosSteps
                : <>Open your browser’s menu and choose <b className="text-soft">Install app</b> or <b className="text-soft">Add to Home screen</b>.</>}
            </p>
          </div>
          {canInstall && !installed && <button className="btn" onClick={install} disabled={busy}>Install app</button>}
        </div>
        {editor && (
          <div className="p-5">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="min-w-0 max-w-md">
                <p className="font-semibold">Notifications {push === "on" && <span className="ml-1 rounded-full bg-ok/15 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-ok">On</span>}</p>
                <p className="mt-1 text-sm text-muted">
                  {push === "blocked" ? "Blocked for this site. Allow notifications for The Desk in your browser or phone settings, then reload this page."
                    : push === "unsupported" ? "This browser can’t show notifications. Try Chrome, Edge or Firefox."
                    : push === "needs-install" ? "Add The Desk to your Home Screen first, then turn them on from there."
                    : "When a writer submits a story or suggests a change, plus one quiet summary at 8:00 each morning if anything is waiting."}
                </p>
                {push === "on" && <p className="mt-2 text-xs text-muted">They keep coming after you sign out. On a shared device, turn them off.</p>}
              </div>
              {push === "off" && <button className="btn" onClick={turnOn} disabled={busy}>{busy ? "Turning on…" : "Turn on"}</button>}
              {push === "on" && (
                <div className="flex gap-2">
                  <button className="btn-ghost" onClick={test} disabled={busy}>Send a test</button>
                  <button className="btn-ghost" onClick={turnOff} disabled={busy}>Turn off</button>
                </div>
              )}
            </div>
            {status}
          </div>
        )}
      </div>
    </section>
  );
}
