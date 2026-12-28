import type { Metadata } from "next";
import { SITE } from "@/lib/site";
import Link from "next/link";
import { companies } from "@/lib/queries";

export const revalidate = 300;
export const metadata: Metadata = { title: "Companies we cover", alternates: { canonical: `${SITE.url}/companies` }, description: "The holding companies and agencies The Desk covers." };

export default async function CompaniesPage() {
  const list = await companies();
  return (
    <div className="mx-auto max-w-7xl px-5 py-12 md:px-8">
      <div className="mb-10 border-b rule pb-8">
        <div className="eyebrow">Coverage</div>
        <h1 className="headline mt-3 text-4xl md:text-6xl">Companies</h1>
        <p className="mt-4 max-w-2xl text-muted">The holding companies and agencies we follow. Pick one to see every story about it.</p>
      </div>
      <ul className="grid gap-px overflow-hidden rounded-xl border rule bg-[var(--line)] sm:grid-cols-2 lg:grid-cols-4">
        {list.map((c) => (
          <li key={c.slug} className="bg-ink">
            <Link href={`/company/${c.slug}`} className="flex h-full items-center justify-between p-6 hover:bg-panel">
              <span className="headline text-lg">{c.name}</span><span className="text-orange" aria-hidden>→</span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
