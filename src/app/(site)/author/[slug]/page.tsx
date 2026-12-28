/* eslint-disable @next/next/no-img-element */
import type { Metadata } from "next";
import { JsonLd } from "@/components/JsonLd";
import { personLd } from "@/lib/seo";
import { SITE } from "@/lib/site";
import { notFound } from "next/navigation";
import { author, byAuthor } from "@/lib/queries";
import { EmptyState, StoryRow } from "@/components/Stories";

export const revalidate = 60;
type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const p = await author((await params).slug);
  return p ? { title: p.full_name, description: p.bio ?? `Stories by ${p.full_name} on The Desk.`, alternates: { canonical: `${SITE.url}/author/${p.slug}` } } : { title: "Author not found" };
}

export default async function AuthorPage({ params }: Props) {
  const { slug } = await params;
  const p = await author(slug);
  if (!p) notFound();
  const items = await byAuthor(p.id);
  return (
    <div className="mx-auto max-w-4xl px-5 py-12 md:px-8">
      <JsonLd data={{ "@context": "https://schema.org", "@type": "ProfilePage", mainEntity: personLd(p) }} />
      <div className="mb-10 flex flex-col items-center border-b rule pb-10 text-center">
        {p.avatar_url ? (
          <img src={p.avatar_url} alt="" className="h-24 w-24 rounded-full object-cover" />
        ) : (
          <span className="flex h-24 w-24 items-center justify-center rounded-full bg-panel text-3xl font-semibold">{p.full_name.slice(0, 1)}</span>
        )}
        <h1 className="headline mt-5 text-4xl">{p.full_name}</h1>
        {p.title && <div className="eyebrow mt-2">{p.title}</div>}
        {p.bio && <p className="mt-4 max-w-xl text-muted">{p.bio}</p>}
        <div className="mt-4 flex gap-4 text-sm text-muted">
          {p.website && <a href={p.website} target="_blank" rel="noopener" className="hover:text-orange">Portfolio ↗</a>}
          {p.linkedin && <a href={p.linkedin} target="_blank" rel="noopener noreferrer" className="hover:text-orange">LinkedIn ↗</a>}
          {p.twitter && <a href={`https://x.com/${p.twitter.replace(/^@/, "")}`} target="_blank" rel="noopener noreferrer" className="hover:text-orange">X ↗</a>}
        </div>
      </div>
      {items.length ? items.map((a) => <StoryRow key={a.id} a={a} />) : <EmptyState title="No published stories yet" />}
    </div>
  );
}
