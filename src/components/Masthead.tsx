import Link from "next/link";
import { Logo } from "./Logo";
import { ThemeToggle } from "./ThemeToggle";
import type { Section } from "@/lib/types";

export function Masthead({ sections }: { sections: Section[] }) {
  const today = new Date().toLocaleDateString("en-GB", {
    weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "Africa/Nairobi",
  });
  return (
    <header className="border-b rule">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-5 pt-4 text-xs text-muted md:px-8">
        <span className="hidden sm:block">{today} · Nairobi</span>
        <div className="ml-auto flex items-center gap-3">
          <Link href="/search" className="hover:text-soft">Search</Link>
          <span aria-hidden>·</span>
          <Link href="/rss.xml" className="hover:text-soft">RSS</Link>
          <ThemeToggle />
        </div>
      </div>
      <div className="mx-auto max-w-7xl px-5 pb-5 pt-3 text-center md:px-8">
        <Link href="/" className="block" aria-label="The Desk, home">
          <span className="headline block text-5xl tracking-tight md:text-7xl">The Desk</span>
        </Link>
        <div className="mt-2 flex justify-center">
          <a href="https://www.raycreatives.co.ke" className="inline-flex items-center gap-2 text-xs text-muted hover:text-soft">
            <span>by</span>
            <Logo className="h-7" />
          </a>
        </div>
      </div>
      <nav aria-label="Sections" className="border-t rule">
        <ul className="mx-auto flex max-w-7xl gap-6 overflow-x-auto px-5 py-3 text-sm md:justify-center md:px-8">
          <li><Link href="/" className="whitespace-nowrap text-muted hover:text-soft">Latest</Link></li>
          {sections.map((s) => (
            <li key={s.slug}>
              <Link
                href={`/section/${s.slug}`}
                className={`whitespace-nowrap hover:text-soft ${s.slug === "breaking" ? "text-orange" : "text-muted"}`}
              >
                {s.name}
              </Link>
            </li>
          ))}
          <li><Link href="/companies" className="whitespace-nowrap text-muted hover:text-soft">Companies</Link></li>
        </ul>
      </nav>
    </header>
  );
}
