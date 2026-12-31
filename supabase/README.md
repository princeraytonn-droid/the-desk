# The Desk: database

Supabase project **The Desk** (`uxqwjiruectuaktxuscd`, EU West). The schema was applied as migrations:

1. `desk_core_schema`: profiles, sections, companies, articles, article_companies, newsroom rules, row-level security, `media` image bucket
2. `desk_allow_owner_admin`: changes made directly in the SQL editor (no signed-in user) are trusted
3. `desk_harden_functions`: trigger-only functions can't be called over the API
4. `desk_profile_slug_follows_name`: author page address follows the writer's name until they first publish
5. `desk_profile_website`, `desk_removed_writers`: portfolio link and removed writers
6. `desk_audience_insights`: `traffic` (anonymous views and reads), `track_event` (public site), `desk_insights` (editors), `story_stats` (writers see their own)
7. `desk_story_updates`: `article_revisions` (writers' updates to live stories), `approve_update` (editors), correction notes, submitted stories locked

8. `desk_push_notifications` (`migrations/desk_push_notifications.sql`): editors' devices, notifications for submitted stories and updates, 8:00 summary

Edge function: `functions/notify` sends the notifications; it makes its own signing keys and keeps them in `push_config`.
Edge function: `functions/invite-writer` (editor-only invitations; uses the service-role key inside Supabase only).

## Make someone the editor
In Supabase → SQL Editor:
```sql
update public.profiles set role = 'editor'
where id = (select id from auth.users where email = 'you@example.com');
```
