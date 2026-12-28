/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import type { ArticleCard } from "@/lib/types";
import { isLiveBreaking, timeAgo } from "@/lib/site";

function Kicker({ a }: { a: ArticleCard }) {
  return (
    <div className="flex items-center gap-2 text-[11px] uppercase tracking-[0.16em]">
      {isLiveBreaking(a) ? (
        <span className="flex items-center gap-1.5 font-semibold text-orange">
          <span className="live-dot h-1.5 w-1.5 rounded-full bg-orange" /> Breaking
        </span>
      ) : (
        <span className="font-semibold text-orange">{a.section?.name}</span>
      )}
      <span className="text-muted">· {timeAgo(a.published_at)}</span>
    </div>
  );
}

function Cover({ a, className, first = false }: { a: ArticleCard; className: string; first?: boolean }) {
  return a.cover_url ? (
    <img src={a.cover_url} alt="" loading={first ? "eager" : "lazy"} fetchPriority={first ? "high" : undefined} className={`w-full bg-panel object-cover ${className}`} />
  ) : (
    <div className={`flex w-full items-end bg-panel p-4 ${className}`} aria-hidden>
      <span className="headline text-xl text-muted/50">The Desk</span>
    </div>
  );
}

export function LeadStory({ a }: { a: ArticleCard }) {
  return (
    <Link href={`/story/${a.slug}`} className="group grid gap-6 md:grid-cols-[1.25fr_1fr] md:items-center">
      <div className="overflow-hidden rounded-lg">
        <Cover a={a} first className="aspect-[16/10] transition-transform duration-700 group-hover:scale-[1.02]" />
      </div>
      <div>
        <Kicker a={a} />
        <h2 className="headline mt-3 text-3xl md:text-[2.6rem] group-hover:underline decoration-orange decoration-2 underline-offset-4">
          {a.title}
        </h2>
        {a.dek && <p className="mt-4 text-lg text-muted">{a.dek}</p>}
        <p className="mt-4 text-sm text-muted">
          By <span className="text-soft">{a.author?.full_name}</span> · {a.read_minutes} min read
        </p>
      </div>
    </Link>
  );
}

export function StoryCard({ a, image = true }: { a: ArticleCard; image?: boolean }) {
  return (
    <Link href={`/story/${a.slug}`} className="group block">
      {image && (
        <div className="mb-4 overflow-hidden rounded-md">
          <Cover a={a} className="aspect-[16/10] transition-transform duration-700 group-hover:scale-[1.03]" />
        </div>
      )}
      <Kicker a={a} />
      <h3 className="headline mt-2 text-lg group-hover:underline decoration-orange underline-offset-4">{a.title}</h3>
      {a.dek && <p className="mt-2 line-clamp-2 text-sm text-muted">{a.dek}</p>}
      <p className="mt-2 text-xs text-muted">{a.author?.full_name}</p>
    </Link>
  );
}

export function StoryRow({ a }: { a: ArticleCard }) {
  return (
    <Link href={`/story/${a.slug}`} className="group grid grid-cols-[1fr_7rem] gap-4 border-b rule py-5 md:grid-cols-[1fr_10rem]">
      <div>
        <Kicker a={a} />
        <h3 className="headline mt-2 text-lg md:text-xl group-hover:underline decoration-orange underline-offset-4">{a.title}</h3>
        {a.dek && <p className="mt-2 line-clamp-2 text-sm text-muted">{a.dek}</p>}
        <p className="mt-2 text-xs text-muted">{a.author?.full_name} · {a.read_minutes} min read</p>
      </div>
      <div className="overflow-hidden rounded-md">
        <Cover a={a} className="aspect-square md:aspect-[4/3]" />
      </div>
    </Link>
  );
}

export function BreakingBar({ a }: { a: ArticleCard }) {
  return (
    <Link
      href={`/story/${a.slug}`}
      className="block border-b border-orange/40 bg-orange/10 transition-colors hover:bg-orange/15"
    >
      <div className="mx-auto flex max-w-7xl items-center gap-3 px-5 py-3 text-sm md:px-8">
        <span className="flex shrink-0 items-center gap-2 rounded-full bg-orange px-2.5 py-1 text-[11px] font-bold uppercase tracking-widest text-navy-deep">
          <span className="live-dot h-1.5 w-1.5 rounded-full bg-navy-deep" /> Breaking
        </span>
        <span className="truncate font-medium">{a.title}</span>
        <span className="ml-auto hidden shrink-0 text-xs text-muted sm:block">{timeAgo(a.published_at)} →</span>
      </div>
    </Link>
  );
}

export function EmptyState({ title, children }: { title: string; children?: React.ReactNode }) {
  return (
    <div className="rounded-xl border border-dashed rule px-6 py-16 text-center">
      <p className="headline text-xl">{title}</p>
      {children && <div className="mt-2 text-sm text-muted">{children}</div>}
    </div>
  );
}

export function ListPage({
  eyebrow, title, intro, items,
}: { eyebrow: string; title: string; intro?: string | null; items: ArticleCard[] }) {
  return (
    <div className="mx-auto max-w-7xl px-5 py-12 md:px-8">
      <div className="mb-10 border-b rule pb-8">
        <div className="eyebrow">{eyebrow}</div>
        <h1 className="headline mt-3 text-4xl md:text-6xl">{title}</h1>
        {intro && <p className="mt-4 max-w-2xl text-muted">{intro}</p>}
      </div>
      {items.length === 0 ? (
        <EmptyState title="No stories here yet">Check back soon.</EmptyState>
      ) : (
        <div className="grid gap-10 lg:grid-cols-[1fr_20rem]">
          <div>{items.map((a) => <StoryRow key={a.id} a={a} />)}</div>
          <aside className="hidden lg:block" />
        </div>
      )}
    </div>
  );
}
