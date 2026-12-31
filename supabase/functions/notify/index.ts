// Sends The Desk's notifications to editors' phones and laptops.
// Called by the database (with a shared secret) or by a signed-in team member for their own device.
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";
import webpush from "npm:web-push@3.6.7";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });

const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });

// The signing keys are made here the first time and never leave Supabase
async function config() {
  const read = async () => (await admin.from("push_config").select("*").eq("id", 1).single()).data!;
  let c = await read();
  if (!c.vapid_public) {
    const k = webpush.generateVAPIDKeys();
    await admin.from("push_config").update({ vapid_public: k.publicKey, vapid_private: k.privateKey }).eq("id", 1).is("vapid_public", null);
    c = await read();
  }
  webpush.setVapidDetails("https://desk.raycreatives.co.ke", c.vapid_public, c.vapid_private);
  return c;
}

type Device = { id: string; endpoint: string; p256dh: string; auth: string };
async function send(devices: Device[], message: Record<string, unknown>) {
  let sent = 0;
  await Promise.all(devices.map(async (d) => {
    try {
      await webpush.sendNotification({ endpoint: d.endpoint, keys: { p256dh: d.p256dh, auth: d.auth } }, JSON.stringify(message),
        { TTL: 86400, urgency: message.quiet ? "normal" : "high" });
      sent++;
    } catch (e) {
      const code = (e as { statusCode?: number }).statusCode;
      if (code === 404 || code === 410) await admin.from("push_devices").delete().eq("id", d.id);
      else console.error("push failed", code, (e as Error).message);
    }
  }));
  return sent;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);
  let b: Record<string, string | number | boolean | null>;
  try { b = await req.json(); } catch { return json({ error: "Invalid request." }, 400); }
  const c = await config();

  if (b.action === "editors") {
    if (req.headers.get("x-desk-secret") !== c.hook_secret) return json({ error: "Not allowed" }, 403);
    const { data: eds } = await admin.from("profiles").select("id").eq("role", "editor").is("removed_at", null);
    const ids = (eds ?? []).map((x) => x.id).filter((id) => id !== b.except);
    if (!ids.length) return json({ sent: 0 });
    const { data: devices } = await admin.from("push_devices").select("id, endpoint, p256dh, auth").in("user_id", ids);
    return json({ sent: await send((devices ?? []) as Device[], { title: b.title, body: b.body, url: b.url, tag: b.tag, quiet: b.quiet, waiting: b.waiting }) });
  }

  const token = (req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "");
  const { data: caller } = await admin.auth.getUser(token);
  if (!caller?.user) return json({ error: "Please sign in again." }, 401);
  if (b.action === "key") return json({ key: c.vapid_public });
  if (b.action === "test") {
    const { data: devices } = await admin.from("push_devices").select("id, endpoint, p256dh, auth").eq("user_id", caller.user.id).eq("endpoint", String(b.endpoint ?? ""));
    const sent = await send((devices ?? []) as Device[], { title: "Notifications are on", body: "You’ll hear from The Desk when a story comes in.", url: "/admin", tag: "test" });
    return sent ? json({ sent }) : json({ error: "This device didn’t accept the test. Turn notifications off and on again." }, 400);
  }
  return json({ error: "Unknown action." }, 400);
});
