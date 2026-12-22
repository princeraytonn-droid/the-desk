// Invite a writer to The Desk. Only editors can call this.
// Runs inside Supabase, so the service-role key never leaves the server.
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });

// Invitation links may only send people back to our own sites
const allowedRedirect = (u: string) => {
  try {
    const { protocol, hostname } = new URL(u);
    return (
      (protocol === "https:" && (hostname === "raycreatives.co.ke" || hostname.endsWith(".raycreatives.co.ke") || hostname.endsWith(".vercel.app"))) ||
      hostname === "localhost" || hostname === "127.0.0.1"
    );
  } catch {
    return false;
  }
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

  const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
    auth: { persistSession: false },
  });

  // Who is calling?
  const token = (req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "");
  const { data: caller } = await admin.auth.getUser(token);
  if (!caller?.user) return json({ error: "Please sign in again." }, 401);
  const { data: me } = await admin.from("profiles").select("role").eq("id", caller.user.id).maybeSingle();
  if (me?.role !== "editor") return json({ error: "Only editors can invite writers." }, 403);

  let body: { email?: string; full_name?: string; redirect_to?: string };
  try {
    body = await req.json();
  } catch {
    return json({ error: "Invalid request." }, 400);
  }
  const email = (body.email ?? "").trim().toLowerCase();
  const fullName = (body.full_name ?? "").trim().slice(0, 80);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return json({ error: "Enter a valid email address." }, 400);
  const redirectTo = body.redirect_to && allowedRedirect(body.redirect_to) ? body.redirect_to : undefined;

  const { data, error } = await admin.auth.admin.inviteUserByEmail(email, {
    data: { full_name: fullName },
    redirectTo,
  });
  if (error) {
    const msg = /already been registered|already exists/i.test(error.message)
      ? "This email already has an account."
      : error.message;
    return json({ error: msg }, 400);
  }
  return json({ ok: true, id: data.user?.id });
});
