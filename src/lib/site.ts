export const SITE = {
  name: "The Desk",
  by: "by Ray Creatives",
  tagline: "News and analysis on the agencies and holding companies shaping advertising, with an African lens.",
  url: (process.env.NEXT_PUBLIC_SITE_URL || "https://desk.raycreatives.co.ke").replace(/\/$/, ""),
  studio: "https://www.raycreatives.co.ke",
};

export const fmtDate = (d: string | null | undefined) =>
  d ? new Date(d).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "Africa/Nairobi" }) : "";

export const fmtShort = (d: string | null | undefined) =>
  d ? new Date(d).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "Africa/Nairobi" }) : "";

export const timeAgo = (d: string | null | undefined) => {
  if (!d) return "";
  const s = (Date.now() - new Date(d).getTime()) / 1000;
  if (s < 3600) return `${Math.max(1, Math.round(s / 60))} min ago`;
  if (s < 86400) return `${Math.round(s / 3600)} h ago`;
  return fmtShort(d);
};

/** A breaking story stays "live" until breaking_until, or 24 hours after publishing. */
export const isLiveBreaking = (a: { is_breaking: boolean; breaking_until: string | null; published_at: string | null }) => {
  if (!a.is_breaking || !a.published_at) return false;
  const until = a.breaking_until ? new Date(a.breaking_until) : new Date(new Date(a.published_at).getTime() + 86400000);
  return until.getTime() > Date.now();
};
