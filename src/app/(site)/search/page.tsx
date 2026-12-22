import type { Metadata } from "next";
import { search } from "@/lib/queries";
import { EmptyState, StoryRow } from "@/components/Stories";

export const metadata: Metadata = { title: "Search", robots: { index: false } };
type Props = { searchParams: Promise<{ q?: string }> };

export default async function SearchPage({ searchParams }: Props) {
  const q = ((await searchParams).q ?? "").slice(0, 100);
  const results = q ? await search(q) : [];
  return (
    <div className="mx-auto max-w-4xl px-5 py-12 md:px-8">
      <h1 className="headline text-4xl">Search</h1>
      <form action="/search" className="mt-6 flex gap-3" role="search">
        <label htmlFor="q" className="sr-only">Search stories</label>
        <input id="q" name="q" defaultValue={q} placeholder="WPP, Publicis, restructure, Nairobi…"
          className="w-full rounded-full border rule bg-panel px-5 py-3 outline-none focus:border-orange" />
        <button className="rounded-full bg-orange px-6 font-semibold text-navy-deep">Search</button>
      </form>
      <div className="mt-8">
        {q && results.length === 0 && <EmptyState title={`No stories match “${q}”`}>Try a company name or a broader word.</EmptyState>}
        {results.map((a) => <StoryRow key={a.id} a={a} />)}
      </div>
    </div>
  );
}
