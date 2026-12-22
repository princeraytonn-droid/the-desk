"use client";
import { useEffect, useState, type FormEvent } from "react";
import { createClient } from "@/lib/supabase/browser";
import PasswordInput from "@/components/PasswordInput";
import AuthSplit from "@/components/AuthSplit";

// Invitation and password-reset links land here. The browser client reads the session from the link.
export default function Welcome() {
  const supabase = createClient();
  const [ready, setReady] = useState<boolean | null>(null);
  const [name, setName] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [reason, setReason] = useState<string | null>(null);

  useEffect(() => {
    const check = async () => {
      const q = new URLSearchParams(window.location.search);
      const h = new URLSearchParams(window.location.hash.slice(1));
      const err = h.get("error_description") || q.get("error_description");
      if (err) setReason(err.replace(/\+/g, " "));
      // Invite links from Supabase arrive with tokens in the #hash (implicit flow);
      // reset links from this site arrive with ?code= (PKCE); newer templates use ?token_hash=.
      if (h.get("access_token") && h.get("refresh_token")) {
        await supabase.auth.setSession({ access_token: h.get("access_token")!, refresh_token: h.get("refresh_token")! });
        history.replaceState(null, "", window.location.pathname);
      } else if (q.get("token_hash") && q.get("type")) {
        await supabase.auth.verifyOtp({ token_hash: q.get("token_hash")!, type: q.get("type") as "invite" | "recovery" });
      } else if (q.get("code")) {
        await supabase.auth.exchangeCodeForSession(q.get("code")!);
      }
      const { data } = await supabase.auth.getUser();
      if (data.user) {
        setName((data.user.user_metadata?.full_name as string) || "");
        setReady(true);
      } else setReady(false);
    };
    const { data: sub } = supabase.auth.onAuthStateChange((_e, s) => { if (s) void check(); });
    void check();
    return () => sub.subscription.unsubscribe();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (password.length < 8) return setMsg("Use at least 8 characters.");
    setBusy(true);
    setMsg(null);
    const { data, error } = await supabase.auth.updateUser({ password, data: { full_name: name.trim() } });
    if (!error && data.user && name.trim()) {
      await supabase.from("profiles").update({ full_name: name.trim() }).eq("id", data.user.id);
    }
    setBusy(false);
    if (error) setMsg(error.message);
    else window.location.href = "/admin";
  };

  if (ready === null) return <p className="text-center text-sm text-muted">Checking your invitation…</p>;
  if (!ready)
    return (
      <div className="mx-auto max-w-md rounded-2xl border rule p-8 text-center">
        <h1 className="headline text-2xl">This link has expired</h1>
        <p className="mt-3 text-sm text-muted">Invitation links work once and expire. Ask the editor to send a new one.</p>
        {reason && <p className="mt-2 text-xs text-muted">Reason: {reason}</p>}
      </div>
    );

  return (
    <AuthSplit
      eyebrow="Welcome to the newsroom"
      title="You're on The Desk."
      intro={<>
        <p>Set your byline name and a password, and you can start drafting stories straight away.</p>
        <p className="text-sm text-muted">Your drafts stay private until you submit them. The editor reviews every story before it goes live.</p>
      </>}
    >
    <form onSubmit={submit} className="space-y-5 rounded-2xl border rule bg-panel/50 p-8">
      <div>
        <div className="eyebrow">Your account</div>
        <h2 className="headline mt-2 text-2xl">Set up your account</h2>
      </div>
      <div>
        <label htmlFor="nm" className="label">Your name, as it appears on your byline</label>
        <input id="nm" className="field" value={name} onChange={(e) => setName(e.target.value)} required maxLength={80} />
      </div>
      <div>
        <label htmlFor="pw" className="label">Choose a password (8+ characters)</label>
        <PasswordInput id="pw" autoComplete="new-password" className="field" value={password} onChange={(e) => setPassword(e.target.value)} required />
      </div>
      {msg && <p role="alert" className="text-sm text-danger">{msg}</p>}
      <button className="btn w-full" disabled={busy}>{busy ? "Saving…" : "Enter the newsroom"}</button>
    </form>
    </AuthSplit>
  );
}
