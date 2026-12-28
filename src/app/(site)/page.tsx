import type { Metadata } from "next";
import Link from "next/link";
import { latest, sections } from "@/lib/queries";
import { BreakingBar, EmptyState, LeadStory, StoryCard, StoryRow } from "@/components/Stories";
import { SITE, isLiveBreaking } from "@/lib/site";
import { JsonLd } from "@/components/JsonLd";

export const revalidate = 60;
export const metadata: Metadata = {
  title: { absolute: "The Desk: advertising and agency news with an African lens" },
  alternates: { canonical: SITE.url, types: { "application/rss+xml": `${SITE.url}/rss.xml` } },
};

const siteLd = {
  "@context": "https://schema.org",
  "@graph": [
    { "@type": "WebSite", "@id": `${SITE.url}/#site`, name: SITE.name, alternateName: "The Desk by Ray Creatives", url: SITE.url, description: SITE.tagline, inLanguage: "en", publisher: { "@id": `${SITE.url}/#org` } },
    { "@type": "NewsMediaOrganization", "@id": `${SITE.url}/#org`, name: "The Desk by Ray Creatives", url: SITE.url, logo: `${SITE.url}/rc-logo-color.png`, description: SITE.tagline, areaServed: "Africa",
      address: { "@type": "PostalAddress", addressLocality: "Nairobi", addressCountry: "KE" }, parentOrganization: { "@type": "Organization", name: "Ray Creatives", url: SITE.studio } },
  ],
};

export default async function Home() {
  const [stories, secs] = await Promise.all([latest(40), sections()]);
  if (stories.length === 0) {
    return (
      <div className="mx-auto max-w-7xl px-5 py-16 md:px-8">
        <EmptyState title="The Desk opens soon">
          News and analysis on WPP, Publicis, Omnicom, Dentsu, Havas and the agencies shaping advertising in Africa.
        </EmptyState>
      </div>
    );
  }

  const breaking = stories.find(isLiveBreaking);
  const lead = breaking ?? stories[0];
  const rest = stories.filter((s) => s.id !== lead.id);
  const top = rest.slice(0, 3);
  // Each story appears once. The side columns only open when there are enough stories to fill both.
  const more = rest.slice(3);
  const side = (slug: string) => (more.length >= 6 ? more.filter((s) => s.section_slug === slug).slice(0, 2) : []);
  const analysis = side("analysis");
  const africa = side("africa-desk");
  const inSide = new Set([...analysis, ...africa].map((s) => s.id));
  const river = more.filter((s) => !inSide.has(s.id)).slice(0, 12);

  return (
    <>
      <JsonLd data={siteLd} />
      {breaking && <BreakingBar a={breaking} />}
      <div className="mx-auto max-w-7xl px-5 py-10 md:px-8">
        <LeadStory a={lead} />

        {top.length > 0 && (
          <div className="mt-12 grid gap-8 border-t rule pt-10 md:grid-cols-3">
            {top.map((a) => <StoryCard key={a.id} a={a} />)}
          </div>
        )}

        {more.length > 0 && (
        <div className="mt-14 grid gap-12 lg:grid-cols-[1fr_22rem]">
          {river.length > 0 && (
            <section aria-labelledby="latest-h">
              <h2 id="latest-h" className="eyebrow border-b rule pb-3">Latest</h2>
              {river.map((a) => <StoryRow key={a.id} a={a} />)}
            </section>
          )}

          <aside className="space-y-12">
            {analysis.length > 0 && (
              <section>
                <h2 className="eyebrow border-b rule pb-3">Analysis</h2>
                <div className="mt-5 space-y-7">{analysis.map((a) => <StoryCard key={a.id} a={a} image={false} />)}</div>
              </section>
            )}
            {africa.length > 0 && (
              <section>
                <h2 className="eyebrow border-b rule pb-3">Africa Desk</h2>
                <div className="mt-5 space-y-7">{africa.map((a) => <StoryCard key={a.id} a={a} image={false} />)}</div>
              </section>
            )}
            <section className="rounded-xl border rule p-6">
              <div className="eyebrow">Sections</div>
              <ul className="mt-4 space-y-2 text-sm">
                {secs.map((s) => (
                  <li key={s.slug}>
                    <Link href={`/section/${s.slug}`} className="flex justify-between hover:text-orange">
                      {s.name} <span aria-hidden>→</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          </aside>
        </div>
        )}
      </div>
    </>
  );
}
