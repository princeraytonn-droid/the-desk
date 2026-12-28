import Link from "next/link";
import { Logo } from "./Logo";
import { SITE } from "@/lib/site";
import type { Section } from "@/lib/types";

export function Footer({ sections }: { sections: Section[] }) {
  return (
    <footer className="mt-24 border-t rule">
      <div className="mx-auto grid max-w-7xl gap-10 px-5 py-12 md:grid-cols-[1.4fr_1fr_1fr] md:px-8">
        <div>
          <div className="headline text-3xl">The Desk</div>
          <p className="mt-3 max-w-sm text-sm text-muted">{SITE.tagline}</p>
          <a href={SITE.studio} className="mt-5 inline-flex items-center gap-2 text-xs text-muted hover:text-soft">
            A publication by <Logo className="h-7" />
          </a>
        </div>
        <div>
          <div className="eyebrow mb-3">Sections</div>
          <ul className="space-y-2 text-sm text-muted">
            {sections.map((s) => (
              <li key={s.slug}><Link className="hover:text-soft" href={`/section/${s.slug}`}>{s.name}</Link></li>
            ))}
          </ul>
        </div>
        <div>
          <div className="eyebrow mb-3">More</div>
          <ul className="space-y-2 text-sm text-muted">
            <li><Link className="hover:text-soft" href="/about">About and standards</Link></li>
            <li><Link className="hover:text-soft" href="/companies">Companies</Link></li>
            <li><Link className="hover:text-soft" href="/search">Search</Link></li>
            <li><Link className="hover:text-soft" href="/rss.xml">RSS feed</Link></li>
            <li><a className="hover:text-soft" href={SITE.studio}>Ray Creatives</a></li>
          </ul>
        </div>
      </div>
      <div className="border-t rule">
        <p className="mx-auto max-w-7xl px-5 py-5 text-center text-xs text-muted md:px-8">
          © {new Date().getFullYear()} Ray Creatives. Reporting credits original sources; links open the original publisher.
        </p>
      </div>
    </footer>
  );
}
