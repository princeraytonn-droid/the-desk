import { createPublicClient } from "@/lib/supabase/server";

const BOT = /bot|crawl|spider|slurp|headless|lighthouse|preview|facebookexternalhit|whatsapp\/|monitor|curl|wget|python/i;
const KNOWN: [RegExp, string][] = [
  [/(^|\.)google\./, "Google"], [/(^|\.)bing\.com$/, "Bing"], [/duckduckgo/, "DuckDuckGo"], [/(^|\.)yahoo\./, "Yahoo"],
  [/linkedin|^lnkd\.in$/, "LinkedIn"], [/instagram/, "Instagram"], [/facebook|^fb\./, "Facebook"], [/^t\.co$|twitter|(^|\.)x\.com$/, "X"],
  [/whatsapp|^wa\.me$/, "WhatsApp"], [/tiktok/, "TikTok"], [/youtube|youtu\.be/, "YouTube"], [/^t\.me$|telegram/, "Telegram"],
  [/chatgpt|openai/, "ChatGPT"], [/claude\.ai/, "Claude"], [/perplexity/, "Perplexity"], [/raycreatives\.co\.ke$/, "Ray Creatives"], [/mail\./, "Email"],
];
const TAGS: Record<string, string> = { whatsapp: "WhatsApp", linkedin: "LinkedIn", x: "X", instagram: "Instagram", facebook: "Facebook", tiktok: "TikTok", email: "Email", newsletter: "Newsletter" };

function sourceOf(ref: unknown, utm: unknown): string {
  if (typeof utm === "string" && utm) return TAGS[utm.toLowerCase()] ?? utm.replace(/[^\w .-]/g, "").slice(0, 40);
  try {
    const host = new URL(String(ref)).hostname.replace(/^www\./, "");
    if (host === "desk.raycreatives.co.ke") return "Direct";
    return KNOWN.find(([re]) => re.test(host))?.[1] ?? host;
  } catch { return "Direct"; }
}

/** Counts a page view or a read. Nothing that identifies the visitor is stored. */
export async function POST(req: Request) {
  const done = new Response(null, { status: 204 });
  const ua = req.headers.get("user-agent") ?? "";
  const origin = req.headers.get("origin");
  if (!ua || BOT.test(ua)) return done;
  if (origin && new URL(origin).host !== req.headers.get("host")) return done;
  // Signed-in editors and writers are never counted
  if (/(^|;\s*)sb-[^=]*-auth-token/.test(req.headers.get("cookie") ?? "")) return done;
  let b: Record<string, unknown>;
  try { b = await req.json(); } catch { return done; }
  const { error } = await createPublicClient().rpc("track_event", {
    p_kind: String(b.k), p_path: String(b.p ?? ""), p_new_visit: b.v === 1, p_day: b.d === 1, p_month: b.m === 1, p_year: b.y === 1, p_ever: b.e === 1,
    p_source: sourceOf(b.r, b.u), p_country: req.headers.get("x-vercel-ip-country") ?? "",
    p_device: /ipad|tablet/i.test(ua) ? "Tablet" : /mobi|android|iphone/i.test(ua) ? "Phone" : "Computer",
  });
  if (error) console.error("track_event", error.message);
  return done;
}
