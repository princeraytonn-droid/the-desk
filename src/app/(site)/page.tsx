import Link from "next/link";
import { latest, sections } from "@/lib/queries";
import { BreakingBar, EmptyState, LeadStory, StoryCard, StoryRow } from "@/components/Stories";
import { isLiveBreaking } from "@/lib/site";

export const revalidate = 60;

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
  const river = rest.slice(3, 15);
  const analysis = stories.filter((s) => s.section_slug === "analysis" && s.id !== lead.id).slice(0, 4);
  const africa = stories.filter((s) => s.section_slug === "africa-desk" && s.id !== lead.id).slice(0, 4);

  return (
    <>
      {breaking && <BreakingBar a={breaking} />}
      <div className="mx-auto max-w-7xl px-5 py-10 md:px-8">
        <LeadStory a={lead} />

        {top.length > 0 && (
          <div className="mt-12 grid gap-8 border-t rule pt-10 md:grid-cols-3">
            {top.map((a) => <StoryCard key={a.id} a={a} />)}
          </div>
        )}

        <div className="mt-14 grid gap-12 lg:grid-cols-[1fr_22rem]">
          <section aria-labelledby="latest-h">
            <h2 id="latest-h" className="eyebrow border-b rule pb-3">Latest</h2>
            {river.length ? river.map((a) => <StoryRow key={a.id} a={a} />) : <p className="py-6 text-sm text-muted">More stories soon.</p>}
          </section>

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
      </div>
    </>
  );
}
