/* eslint-disable @next/next/no-img-element */
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { relatedTo, story } from "@/lib/queries";
import { SITE, fmtDate, isLiveBreaking } from "@/lib/site";
import { storyMarkdown } from "@/lib/markdown";
import { personLd } from "@/lib/seo";
import { JsonLd } from "@/components/JsonLd";
import { StoryCard } from "@/components/Stories";
import { ShareButtons } from "@/components/ShareButtons";

export const revalidate = 60;

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const a = await story(slug);
  if (!a) return { title: "Story not found" };
  const title = a.seo_title || a.title;
  const description = a.seo_description || a.dek || undefined;
  const url = `${SITE.url}/story/${a.slug}`;
  const image = a.cover_url || `${SITE.url}/og/${a.slug}`;
  return {
    title,
    description,
    alternates: { canonical: url },
    authors: a.author ? [{ name: a.author.full_name, url: `${SITE.url}/author/${a.author.slug}` }] : undefined,
    openGraph: {
      type: "article",
      url,
      title,
      description,
      publishedTime: a.published_at ?? undefined,
      modifiedTime: a.updated_at,
      section: a.section?.name,
      authors: a.author ? [a.author.full_name] : undefined,
      tags: a.companies.map((c) => c.company.name),
      images: [a.cover_url ? { url: image, alt: a.title } : { url: image, width: 1200, height: 630, alt: a.title }],
    },
    twitter: { card: "summary_large_image", title, description, images: [image] },
  };
}

export default async function StoryPage({ params }: Props) {
  const { slug } = await params;
  const a = await story(slug);
  if (!a) notFound();

  const url = `${SITE.url}/story/${a.slug}`;
  const related = await relatedTo(a);
  const live = isLiveBreaking(a);
  const updated = a.published_at && new Date(a.updated_at).getTime() - new Date(a.published_at).getTime() > 10 * 60 * 1000;

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "NewsArticle",
    headline: a.title,
    description: a.dek ?? undefined,
    image: [a.cover_url || `${SITE.url}/og/${a.slug}`],
    datePublished: a.published_at,
    dateModified: a.updated_at,
    articleSection: a.section?.name,
    wordCount: a.body.trim().split(/\s+/).length,
    inLanguage: "en",
    isAccessibleForFree: true,
    about: a.companies.length ? a.companies.map((c) => ({ "@type": "Organization", name: c.company.name, url: c.company.website ?? undefined })) : undefined,
    author: a.author ? [personLd(a.author)] : undefined,
    publisher: {
      "@type": "NewsMediaOrganization",
      "@id": `${SITE.url}/#org`,
      name: "The Desk by Ray Creatives",
      url: SITE.url,
      logo: { "@type": "ImageObject", url: `${SITE.url}/rc-logo-color.png` },
    },
    mainEntityOfPage: url,
    correction: a.corrections?.length ? a.corrections.map((c) => ({ "@type": "CorrectionComment", text: c.note, datePublished: c.at })) : undefined,
    citation: a.sources.length ? a.sources.map((s) => ({ "@type": "CreativeWork", name: s.title || s.url, url: s.url })) : undefined,
  };
  const crumbs = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: SITE.name, item: SITE.url },
      ...(a.section ? [{ "@type": "ListItem", position: 2, name: a.section.name, item: `${SITE.url}/section/${a.section.slug}` }] : []),
      { "@type": "ListItem", position: a.section ? 3 : 2, name: a.title },
    ],
  };

  return (
    <article className="mx-auto max-w-7xl px-5 py-10 md:px-8">
      <JsonLd data={jsonLd} />
      <JsonLd data={crumbs} />

      <header className="mx-auto max-w-3xl text-center">
        <div className="flex items-center justify-center gap-3 text-[11px] uppercase tracking-[0.18em]">
          {live && (
            <span className="flex items-center gap-1.5 rounded-full bg-orange px-2.5 py-1 font-bold text-navy-deep">
              <span className="live-dot h-1.5 w-1.5 rounded-full bg-navy-deep" /> Breaking
            </span>
          )}
          {a.section && (
            <Link href={`/section/${a.section.slug}`} className="font-semibold text-orange hover:underline">
              {a.section.name}
            </Link>
          )}
        </div>
        <h1 className="headline mt-5 text-4xl md:text-6xl">{a.title}</h1>
        {a.dek && <p className="mx-auto mt-5 max-w-2xl text-lg text-muted md:text-xl">{a.dek}</p>}

        <div className="mt-8 flex flex-wrap items-center justify-center gap-x-4 gap-y-2 text-sm text-muted">
          {a.author && (
            <Link href={`/author/${a.author.slug}`} className="flex items-center gap-2 hover:text-soft">
              {a.author.avatar_url ? (
                <img src={a.author.avatar_url} alt="" className="h-8 w-8 rounded-full object-cover" />
              ) : (
                <span className="flex h-8 w-8 items-center justify-center rounded-full bg-panel text-xs font-semibold text-soft">
                  {a.author.full_name.slice(0, 1)}
                </span>
              )}
              <span>By <span className="text-soft">{a.author.full_name}</span></span>
            </Link>
          )}
          <span aria-hidden>·</span>
          <time dateTime={a.published_at ?? undefined}>{fmtDate(a.published_at)}</time>
          {updated && <span>· Updated {fmtDate(a.updated_at)}</span>}
          <span aria-hidden>·</span>
          <span>{a.read_minutes} min read</span>
        </div>
      </header>

      {a.cover_url && (
        <figure className="mx-auto mt-10 max-w-5xl">
          <img src={a.cover_url} alt={a.cover_caption || ""} className="w-full rounded-lg object-cover" />
          {a.cover_caption && <figcaption className="mt-3 text-center text-xs text-muted">{a.cover_caption}</figcaption>}
        </figure>
      )}

      <div className="mx-auto mt-12 grid max-w-5xl gap-10 lg:grid-cols-[3rem_1fr]">
        <div className="hidden lg:block">
          <div className="sticky top-8"><ShareButtons url={url} title={a.title} vertical /></div>
        </div>
        <div className="mx-auto w-full max-w-2xl">
          <div className="prose-desk" data-story-body>
            <ReactMarkdown remarkPlugins={[remarkGfm]}
              components={{ a: ({ href, children }) => <a href={href} target="_blank" rel="noopener noreferrer">{children}</a> }}>
              {storyMarkdown(a.body)}
            </ReactMarkdown>
          </div>

          {a.corrections?.length > 0 && (
            <aside id="corrections" className="mt-10 space-y-3 border-t rule pt-6 text-sm text-muted">
              {a.corrections.map((c) => (
                <p key={c.at}><strong className="text-soft">Correction, {fmtDate(c.at)}:</strong> {c.note}</p>
              ))}
            </aside>
          )}

          {a.sources.length > 0 && (
            <aside className="mt-12 rounded-xl border rule p-6">
              <div className="eyebrow">Sources</div>
              <ul className="mt-4 space-y-3 text-sm">
                {a.sources.map((s, i) => (
                  <li key={i}>
                    <a href={s.url} target="_blank" rel="noopener noreferrer" className="group">
                      <span className="text-soft group-hover:text-orange group-hover:underline">{s.title || s.url}</span>
                      {s.publisher && <span className="text-muted"> · {s.publisher}</span>}
                      <span className="text-muted"> ↗</span>
                    </a>
                  </li>
                ))}
              </ul>
            </aside>
          )}

          {a.companies.length > 0 && (
            <div className="mt-8 flex flex-wrap gap-2">
              {a.companies.map(({ company }) => (
                <Link key={company.slug} href={`/company/${company.slug}`}
                  className="rounded-full border rule px-3 py-1 text-xs text-muted hover:border-orange hover:text-soft">
                  {company.name}
                </Link>
              ))}
            </div>
          )}

          <div className="mt-8 lg:hidden"><ShareButtons url={url} title={a.title} /></div>

          {a.author && (
            <div className="mt-12 flex gap-4 border-t rule pt-8">
              {a.author.avatar_url && <img src={a.author.avatar_url} alt="" className="h-14 w-14 shrink-0 rounded-full object-cover" />}
              <div>
                <Link href={`/author/${a.author.slug}`} className="font-semibold hover:text-orange">{a.author.full_name}</Link>
                {a.author.title && <div className="text-xs text-muted">{a.author.title}</div>}
                {a.author.bio && <p className="mt-2 text-sm text-muted">{a.author.bio}</p>}
                {(a.author.website || a.author.linkedin || a.author.twitter) && (
                  <div className="mt-2 flex flex-wrap gap-4 text-xs text-muted">
                    {a.author.website && <a href={a.author.website} target="_blank" rel="noopener" className="hover:text-orange">Portfolio ↗</a>}
                    {a.author.linkedin && <a href={a.author.linkedin} target="_blank" rel="noopener noreferrer" className="hover:text-orange">LinkedIn ↗</a>}
                    {a.author.twitter && <a href={`https://x.com/${a.author.twitter.replace(/^@/, "")}`} target="_blank" rel="noopener noreferrer" className="hover:text-orange">X ↗</a>}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      {related.length > 0 && (
        <section className="mt-20 border-t rule pt-10">
          <h2 className="eyebrow mb-6">More from {a.section?.name}</h2>
          <div className="grid gap-8 md:grid-cols-3">{related.map((r) => <StoryCard key={r.id} a={r} />)}</div>
        </section>
      )}
    </article>
  );
}
