import { SITE } from "@/lib/site";
import type { Profile } from "@/lib/types";

/** Who wrote it, with links that prove they're a real person */
export const personLd = (p: Profile) => ({
  "@type": "Person",
  name: p.full_name,
  url: p.slug ? `${SITE.url}/author/${p.slug}` : undefined,
  jobTitle: p.title ?? undefined,
  description: p.bio ?? undefined,
  image: p.avatar_url ?? undefined,
  sameAs: [p.website, p.linkedin, p.twitter ? `https://x.com/${p.twitter.replace(/^@/, "")}` : null].filter(Boolean),
});
