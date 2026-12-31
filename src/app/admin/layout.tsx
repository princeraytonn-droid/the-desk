import Link from "next/link";
import type { Metadata } from "next";
import { createClient } from "@/lib/supabase/server";
import { Logo } from "@/components/Logo";
import { ThemeToggle } from "@/components/ThemeToggle";
import { signOut } from "./actions";
import { DeskAppStart } from "@/components/DeskApp";
import type { Profile } from "@/lib/types";

export const metadata: Metadata = { title: "Newsroom", robots: { index: false, follow: false },
  // Only the newsroom installs as an app; readers just get the website
  manifest: "/desk.webmanifest",
  icons: { icon: "/app/icon-192.png", apple: "/app/apple-icon.png" },
  appleWebApp: { capable: true, title: "The Desk", statusBarStyle: "black" },
};
export const dynamic = "force-dynamic";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  let me: Profile | null = null;
  if (data.user) {
    const { data: p } = await supabase.from("profiles").select("*").eq("id", data.user.id).maybeSingle();
    me = p as Profile | null;
  }
  let waiting = 0;
  if (me?.role === "editor") {
    const [stories, updates] = await Promise.all([
      supabase.from("articles").select("id", { count: "exact", head: true }).eq("status", "submitted"),
      supabase.from("article_revisions").select("id, article:articles!inner(status)", { count: "exact", head: true }).eq("status", "submitted").eq("article.status", "published"),
    ]);
    waiting = (stories.count ?? 0) + (updates.count ?? 0);
  }
  return (
    <div className="min-h-screen">
      {me && <DeskAppStart waiting={waiting} />}
      <header className="border-b rule">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-x-6 gap-y-3 px-5 py-4 md:px-8">
          <Link href="/admin" className="flex items-center gap-3">
            <span className="headline text-xl">The Desk</span>
            <span className="rounded-full bg-orange/15 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-widest text-orange">Newsroom</span>
          </Link>
          {me && (
            <nav className="flex flex-wrap gap-x-5 gap-y-2 text-sm text-muted">
              <Link href={waiting ? "/admin?tab=submitted" : "/admin"} className="inline-flex items-center gap-1.5 hover:text-soft">
                Stories
                {waiting > 0 && <span className="rounded-full bg-orange px-1.5 py-px text-[11px] font-bold tabular-nums text-navy-deep">{waiting}<span className="sr-only"> waiting for review</span></span>}
              </Link>
              {me.role === "editor" && <Link href="/admin/writers" className="hover:text-soft">Writers</Link>}
              {me.role === "editor" && <Link href="/admin/insights" className="hover:text-soft">Insights</Link>}
              <Link href="/admin/profile" className="hover:text-soft">My profile</Link>
              <Link href="/" target="_blank" className="hover:text-soft">View site ↗</Link>
            </nav>
          )}
          <div className="ml-auto flex items-center gap-3">
            {me && (
              <span className="hidden text-xs text-muted sm:inline">
                {me.full_name} · <span className="text-orange">{me.role === "editor" ? "Editor" : "Writer"}</span>
              </span>
            )}
            {me && (
              <form action={signOut}>
                <button className="btn-ghost">Sign out</button>
              </form>
            )}
            <ThemeToggle />
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-7xl px-5 py-10 md:px-8">{children}</main>
      <footer className="mx-auto max-w-7xl px-5 pb-10 md:px-8">
        <a href="https://www.raycreatives.co.ke" className="inline-flex items-center gap-2 text-xs text-muted">
          A Ray Creatives publication <Logo className="h-6" />
        </a>
      </footer>
    </div>
  );
}
