/* eslint-disable @next/next/no-img-element */
import type { Metadata } from "next";
import type { ReactNode } from "react";
import Link from "next/link";
import { JsonLd } from "@/components/JsonLd";
import { team } from "@/lib/queries";
import { personLd } from "@/lib/seo";
import { SITE } from "@/lib/site";

export const revalidate = 300;
const EMAIL = "rayscreation64@gmail.com";
const DESCRIPTION = "Who runs The Desk, how we choose and check stories, how we use AI, and how to ask for a correction.";

export const metadata: Metadata = { title: "About and editorial standards", description: DESCRIPTION, alternates: { canonical: `${SITE.url}/about` } };

function Row({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section id={id} className="grid scroll-mt-8 gap-4 border-t rule py-10 lg:grid-cols-[18rem_1fr] lg:gap-16">
      <h2 className="headline text-xl md:text-2xl">{title}</h2>
      <div className="max-w-2xl space-y-4 text-base leading-relaxed text-muted md:text-lg [&_strong]:font-semibold [&_strong]:text-soft [&_ul]:list-disc [&_ul]:space-y-2 [&_ul]:pl-5">{children}</div>
    </section>
  );
}

export default async function AboutPage() {
  const people = await team();
  const mail = (subject: string, label: string) => (
    <a className="text-orange underline underline-offset-4" href={`mailto:${EMAIL}?subject=${encodeURIComponent(subject)}`}>{label}</a>
  );
  return (
    <div className="mx-auto max-w-7xl px-5 py-12 md:px-8">
      <JsonLd data={{ "@context": "https://schema.org", "@type": "AboutPage", name: "About The Desk", url: `${SITE.url}/about`, description: DESCRIPTION,
        mainEntity: { "@type": "NewsMediaOrganization", "@id": `${SITE.url}/#org`, name: "The Desk by Ray Creatives", url: SITE.url, email: EMAIL,
          publishingPrinciples: `${SITE.url}/about`, correctionsPolicy: `${SITE.url}/about#corrections`, ownershipFundingInfo: `${SITE.url}/about#ownership`, employee: people.map(personLd) } }} />

      <header className="pb-12 pt-4">
        <div className="eyebrow">About The Desk</div>
        <h1 className="headline mt-4 max-w-4xl text-4xl md:text-6xl">Advertising news, seen from Nairobi.</h1>
        <p className="mt-6 max-w-2xl text-lg text-muted md:text-xl">
          The Desk covers the business of advertising: who is moving where, which accounts are changing hands, and what the big holding companies are doing. We ask what it means for agencies and marketers in Africa.
        </p>
      </header>

      <section id="team" className="scroll-mt-8 border-t rule py-10">
        <h2 className="headline text-xl md:text-2xl">Who we are</h2>
        <ul className="mt-6 grid gap-4 md:grid-cols-2">
          {people.map((p) => (
            <li key={p.id} className="flex gap-5 rounded-xl border rule p-6">
              {p.avatar_url
                ? <img src={p.avatar_url} alt="" className="h-16 w-16 shrink-0 rounded-full object-cover" />
                : <span className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-panel text-xl font-semibold" aria-hidden>{p.full_name.slice(0, 1)}</span>}
              <div className="min-w-0">
                <Link href={`/author/${p.slug}`} className="font-semibold hover:text-orange">{p.full_name}</Link>
                {p.title && <div className="mt-0.5 text-sm text-orange">{p.title}</div>}
                {p.bio && <p className="mt-2 text-sm leading-relaxed text-muted">{p.bio}</p>}
              </div>
            </li>
          ))}
        </ul>
      </section>

      <Row id="standards" title="How we work">
        <ul>
          <li><strong>An editor reads everything.</strong> No story goes live until an editor has reviewed it.</li>
          <li><strong>We show our sources.</strong> When a story builds on other reporting, we name and link the original so you can check it yourself.</li>
          <li><strong>We say what we don&apos;t know.</strong> If something is unconfirmed, or reports disagree, the story says so.</li>
          <li><strong>We don&apos;t lift other people&apos;s work.</strong> We never copy other outlets&apos; articles, and we keep quotes short and credited.</li>
        </ul>
      </Row>

      <Row id="ai" title="How we use AI">
        <p>We use AI tools to spot industry news and prepare first drafts. An editor then checks the facts against the linked sources, edits the draft and decides whether to publish it.</p>
        <p>AI never publishes a story on its own, and people are responsible for everything that appears here.</p>
      </Row>

      <Row id="ownership" title="Who owns us">
        <p>The Desk is owned and funded by <a className="text-orange underline underline-offset-4" href={SITE.studio}>Ray Creatives</a>, a creative design and marketing studio in Nairobi.</p>
        <p>That means we sometimes work in the industry we write about. If a story involves a Ray Creatives client, or a company we are pitching to, we say so in the story. Nobody can pay for coverage, and any paid content would be clearly labelled.</p>
      </Row>

      <Row id="corrections" title="Corrections">
        <p>If we got something wrong, tell us and we&apos;ll look into it. Email {mail("Correction for The Desk", EMAIL)} with a link to the story and what needs fixing.</p>
        <p>When we correct a fact, we update the story and add a note saying what changed.</p>
      </Row>

      <Row id="photos" title="Photos and copyright">
        <p>We credit the photos we use. If you own an image and want it credited differently or taken down, email {mail("Photo on The Desk", EMAIL)} and we&apos;ll act on it quickly.</p>
      </Row>

      <Row id="privacy" title="Your privacy">
        <p>We count visits and reads so we know which stories are useful. With each one we note the page, the country, the type of device and the site you came from. We don&apos;t store your name or IP address, and we don&apos;t use advertising trackers.</p>
        <p>Your browser remembers when you last visited, so we don&apos;t count you twice. If you email us, we use your address only to reply.</p>
      </Row>

      <Row id="contact" title="Send us a story">
        <p>Agency news, a new appointment, an account win or a view from the African market: we&apos;d like to hear it. Write to {mail("Story tip for The Desk", EMAIL)}. Tell us if you&apos;d rather not be named.</p>
      </Row>
    </div>
  );
}
