// Remove a writer from The Desk, or restore one. Only editors can call this.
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

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

  const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
    auth: { persistSession: false },
  });

  const token = (req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "");
  const { data: caller } = await admin.auth.getUser(token);
  if (!caller?.user) return json({ error: "Please sign in again." }, 401);
  const { data: me } = await admin.from("profiles").select("role, removed_at").eq("id", caller.user.id).maybeSingle();
  if (me?.role !== "editor" || me.removed_at) return json({ error: "Only editors can manage writers." }, 403);

  let body: { id?: string; action?: string };
  try { body = await req.json(); } catch { return json({ error: "Invalid request." }, 400); }
  const id = body.id ?? "";
  if (!/^[0-9a-f-]{36}$/i.test(id)) return json({ error: "Invalid writer." }, 400);
  if (id === caller.user.id) return json({ error: "You can't remove yourself." }, 400);

  const { data: target } = await admin.from("profiles").select("role").eq("id", id).maybeSingle();
  if (!target) return json({ error: "Writer not found." }, 404);

  if (body.action === "restore") {
    const { error } = await admin.auth.admin.updateUserById(id, { ban_duration: "none" });
    if (error) return json({ error: error.message }, 400);
    await admin.from("profiles").update({ removed_at: null }).eq("id", id);
    return json({ ok: true, result: "restored" });
  }
  if (body.action !== "remove") return json({ error: "Unknown action." }, 400);
  if (target.role === "editor") return json({ error: "Change this person to Writer first, then remove them." }, 400);

  // Unpublished work goes; published stories stay on the site with their byline.
  const { error: delErr } = await admin.from("articles").delete().eq("author_id", id).neq("status", "published");
  if (delErr) return json({ error: delErr.message }, 400);
  const { count } = await admin.from("articles").select("id", { count: "exact", head: true }).eq("author_id", id);

  if (!count) {
    // Nothing published: delete the account completely.
    const { error } = await admin.auth.admin.deleteUser(id);
    if (error) return json({ error: error.message }, 400);
    return json({ ok: true, result: "deleted" });
  }
  // Has published stories: block sign-in, keep the profile for the byline.
  const { error } = await admin.auth.admin.updateUserById(id, { ban_duration: "876000h" });
  if (error) return json({ error: error.message }, 400);
  await admin.from("profiles").update({ removed_at: new Date().toISOString() }).eq("id", id);
  return json({ ok: true, result: "removed", published: count });
});
