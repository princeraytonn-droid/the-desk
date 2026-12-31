-- Phone and laptop notifications for editors
create extension if not exists pg_net;
create extension if not exists pg_cron;

-- Keys live here. No policies and no grants: only the notify function (service role) and the functions below can read them.
create table public.push_config (
  id int primary key default 1 check (id = 1),
  hook_secret text not null default encode(extensions.gen_random_bytes(32), 'hex'),
  vapid_public text,
  vapid_private text
);
alter table public.push_config enable row level security;
revoke all on public.push_config from anon, authenticated;
grant select, update on public.push_config to service_role;
insert into public.push_config default values;

create table public.push_devices (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  -- Only the browsers' own push services, so nobody can point our server at another address
  endpoint text not null unique check (length(endpoint) < 1000 and endpoint ~ '^https://([a-z0-9-]+\.)*(googleapis\.com|push\.services\.mozilla\.com|push\.apple\.com|notify\.windows\.com)/'),
  p256dh text not null check (length(p256dh) < 200),
  auth text not null check (length(auth) < 100),
  created_at timestamptz not null default now()
);
create index push_devices_user on public.push_devices(user_id);
alter table public.push_devices enable row level security;
revoke all on public.push_devices from anon, authenticated;
grant select, delete on public.push_devices to service_role;

create function public.save_push_device(p_endpoint text, p_p256dh text, p_auth text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'Please sign in again.'; end if;
  insert into push_devices (user_id, endpoint, p256dh, auth) values (auth.uid(), p_endpoint, p_p256dh, p_auth)
  on conflict (endpoint) do update set user_id = excluded.user_id, p256dh = excluded.p256dh, auth = excluded.auth;
  -- Keep the ten newest devices per person
  delete from push_devices where id in (select id from push_devices where user_id = auth.uid() order by created_at desc offset 10);
end; $$;

create function public.remove_push_device(p_endpoint text) returns void
language sql security definer set search_path = public as $$
  delete from push_devices where endpoint = p_endpoint and user_id = auth.uid();
$$;

-- Everything waiting for an editor: stories in review plus suggested changes to live stories
create function public.desk_waiting() returns int
language sql stable security definer set search_path = public as $$
  select (select count(*) from articles where status = 'submitted')::int
       + (select count(*) from article_revisions r join articles a on a.id = r.article_id where r.status = 'submitted' and a.status = 'published')::int;
$$;

create function public.desk_notify(p_title text, p_body text, p_url text, p_tag text, p_except uuid default null, p_quiet boolean default false) returns void
language plpgsql security definer set search_path = public as $$
declare v_secret text;
begin
  select hook_secret into v_secret from push_config;
  perform net.http_post(
    url := 'https://uxqwjiruectuaktxuscd.supabase.co/functions/v1/notify',
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-desk-secret', v_secret),
    body := jsonb_build_object('action', 'editors', 'title', p_title, 'body', p_body, 'url', p_url, 'tag', p_tag,
      'except', p_except, 'quiet', p_quiet, 'waiting', public.desk_waiting()),
    timeout_milliseconds := 10000);
exception when others then
  -- A failed notification must never stop a writer from submitting
  raise warning 'notify: %', sqlerrm;
end; $$;

create function public.articles_notify() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  -- auth.uid() is empty for the news assistant's drafts: those go in the morning summary
  if new.status = 'submitted' and auth.uid() is not null and (tg_op = 'INSERT' or old.status is distinct from 'submitted') then
    perform desk_notify(coalesce((select full_name from profiles where id = auth.uid()), 'A writer') || ' submitted a story',
      new.title, '/admin/story/' || new.id, 'story-' || new.id, auth.uid());
  end if;
  return null;
end; $$;
create trigger articles_notify after insert or update on public.articles for each row execute function public.articles_notify();

create function public.revisions_notify() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.status = 'submitted' and auth.uid() is not null and (tg_op = 'INSERT' or old.status is distinct from 'submitted') then
    perform desk_notify(coalesce((select full_name from profiles where id = auth.uid()), 'A writer') ||
      case when new.kind = 'correction' then ' sent a correction' else ' suggested an update' end,
      new.title, '/admin/story/' || new.article_id || '/update', 'update-' || new.article_id, auth.uid());
  end if;
  return null;
end; $$;
create trigger revisions_notify after insert or update on public.article_revisions for each row execute function public.revisions_notify();

create function public.desk_morning_summary() returns void
language plpgsql security definer set search_path = public as $$
declare v_all int := desk_waiting(); v_ai int; v_team int;
begin
  if v_all = 0 then return; end if;
  select count(*) into v_ai from articles where status = 'submitted' and (editor_note like 'News alert%' or editor_note like 'Catch-up%');
  v_team := v_all - v_ai;
  perform desk_notify('Waiting for your review',
    concat_ws(' and ',
      case when v_team > 0 then v_team || case when v_team = 1 then ' story from your writers' else ' stories from your writers' end end,
      case when v_ai > 0 then v_ai || case when v_ai = 1 then ' news draft' else ' news drafts' end end),
    '/admin?tab=submitted', 'morning', null, true);
end; $$;

revoke execute on function public.save_push_device(text, text, text), public.remove_push_device(text) from public, anon;
grant execute on function public.save_push_device(text, text, text), public.remove_push_device(text) to authenticated;
revoke execute on function public.desk_waiting(), public.desk_notify(text, text, text, text, uuid, boolean),
  public.articles_notify(), public.revisions_notify(), public.desk_morning_summary() from public, anon, authenticated;

-- 8:00 in Nairobi, every day
select cron.schedule('desk-morning-summary', '0 5 * * *', 'select public.desk_morning_summary()');
