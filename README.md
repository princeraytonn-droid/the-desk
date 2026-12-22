# The Desk by Ray Creatives

News and analysis on the holding companies and agencies shaping advertising, with an African lens.
Live at **desk.raycreatives.co.ke**.

- **Readers:** front page with breaking banner, stories, sections, company pages, author pages, search, RSS, sitemap, share previews.
- **Newsroom (`/admin`):** invite-only. Writers draft and submit; editors publish, schedule, mark breaking, and manage writers.

## Stack
Next.js 15 (App Router) on Vercel · Supabase (database, login, image storage, `invite-writer` edge function).

## Environment variables (Vercel)
| Name | Value |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | `https://uxqwjiruectuaktxuscd.supabase.co` |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | the project's **publishable** key |
| `NEXT_PUBLIC_SITE_URL` | `https://desk.raycreatives.co.ke` |

The publishable key is safe in the browser; data is protected by row-level security (see `supabase/README.md`).
Never put the service-role / secret key in this app.

## Writing
Story bodies are Markdown: `## Heading`, `**bold**`, `> quote`, `- list`, `[link](https://…)`. The editor has buttons for all of these and a live preview.

## Local development
```bash
cp .env.example .env.local
npm install
npm run dev
```
