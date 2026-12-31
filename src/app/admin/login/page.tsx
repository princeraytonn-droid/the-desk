"use client";
import { useState, type FormEvent } from "react";
import { createClient } from "@/lib/supabase/browser";
import PasswordInput from "@/components/PasswordInput";
import AuthSplit from "@/components/AuthSplit";

export default function Login() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [mode, setMode] = useState<"login" | "reset">("login");
  const supabase = createClient();

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setMsg(null);
    if (mode === "login") {
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) setMsg(error.message);
      else {
        const next = new URLSearchParams(window.location.search).get("next") ?? "";
        window.location.href = /^\/admin\/[\w/-]*$/.test(next) ? next : "/admin";
      }
    } else {
      const { error } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: `${window.location.origin}/admin/welcome`,
      });
      setMsg(error ? error.message : "If that email has an account, a reset link is on its way.");
    }
    setBusy(false);
  };

  return (
    <AuthSplit
      eyebrow="The Desk · Newsroom"
      title="Where the stories get made."
      intro={<>
        <p>Write, edit and publish news and analysis on the agencies and holding companies shaping advertising, with an African lens.</p>
        <p className="text-sm text-muted">Writers draft and submit. The editor reviews, schedules and publishes.</p>
      </>}
    >
    <form onSubmit={submit} className="space-y-5 rounded-2xl border rule bg-panel/50 p-8">
      <div>
        <div className="eyebrow">Newsroom</div>
        <h2 className="headline mt-2 text-2xl">{mode === "login" ? "Sign in" : "Reset password"}</h2>
      </div>
      <div>
        <label htmlFor="em" className="label">Email</label>
        <input id="em" type="email" autoComplete="username" className="field" value={email} onChange={(e) => setEmail(e.target.value)} required />
      </div>
      {mode === "login" && (
        <div>
          <label htmlFor="pw" className="label">Password</label>
          <PasswordInput id="pw" autoComplete="current-password" className="field" value={password} onChange={(e) => setPassword(e.target.value)} required />
        </div>
      )}
      {msg && <p role="status" className="text-sm text-muted">{msg}</p>}
      <button className="btn w-full" disabled={busy}>{busy ? "Please wait…" : mode === "login" ? "Sign in" : "Send reset link"}</button>
      <button type="button" className="w-full text-center text-xs text-muted hover:text-soft" onClick={() => { setMode(mode === "login" ? "reset" : "login"); setMsg(null); }}>
        {mode === "login" ? "Forgot your password?" : "Back to sign in"}
      </button>
      <p className="text-center text-xs text-muted">The Desk is invite-only. Ask the editor for an invitation.</p>
    </form>
    </AuthSplit>
  );
}
