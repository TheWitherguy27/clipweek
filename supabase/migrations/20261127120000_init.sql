-- Clipweek schema: orders placed anonymously (private tracking token), admin studio via Supabase Auth.

create extension if not exists pgcrypto;

-- ---------- Tables ----------
create table public.orders (
  id uuid primary key default gen_random_uuid(),
  token text not null default encode(gen_random_bytes(18), 'hex'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  name text not null check (char_length(name) between 1 and 120),
  email text not null check (char_length(email) between 3 and 200),
  handle text check (char_length(handle) <= 120),
  notes text check (char_length(notes) <= 4000),
  plan text not null check (plan in ('starter', 'growth', 'pro')),
  platforms text[] not null default '{}',
  caption_style text not null default 'bold' check (caption_style in ('bold', 'clean', 'karaoke')),
  clip_length text not null default 'auto' check (clip_length in ('short', 'mid', 'auto')),
  status text not null default 'new' check (status in ('new', 'awaiting_payment', 'in_progress', 'delivered', 'cancelled')),
  paid boolean not null default false
);
create index on public.orders (created_at desc);

create table public.order_videos (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  kind text not null check (kind in ('link', 'file')),
  url text check (char_length(url) <= 2000),
  storage_path text check (char_length(storage_path) <= 500),
  file_name text check (char_length(file_name) <= 300),
  size_bytes bigint,
  duration text,
  created_at timestamptz not null default now()
);
create index on public.order_videos (order_id);

create table public.deliveries (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  title text not null,
  url text not null,
  platform text,
  caption text,
  created_at timestamptz not null default now()
);
create index on public.deliveries (order_id);

create table public.revisions (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  delivery_id uuid references public.deliveries(id) on delete set null,
  message text not null check (char_length(message) between 1 and 2000),
  resolved boolean not null default false,
  created_at timestamptz not null default now()
);
create index on public.revisions (order_id);

create table public.messages (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 120),
  email text not null check (char_length(email) between 3 and 200),
  message text not null check (char_length(message) between 1 and 4000),
  handled boolean not null default false,
  created_at timestamptz not null default now()
);

create table public.admins (
  user_id uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);

-- One-time code that lets the owner claim the admin role (hash only).
create table public.setup (
  id int primary key default 1 check (id = 1),
  code_hash text not null
);

-- ---------- Helpers ----------
create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.admins where user_id = auth.uid());
$$;

create or replace function public.touch_updated_at() returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end; $$;
create trigger orders_touch before update on public.orders for each row execute function public.touch_updated_at();

-- ---------- RLS ----------
alter table public.orders enable row level security;
alter table public.order_videos enable row level security;
alter table public.deliveries enable row level security;
alter table public.revisions enable row level security;
alter table public.messages enable row level security;
alter table public.admins enable row level security;
alter table public.setup enable row level security;

-- Only admins touch tables directly; customers go through the RPCs below.
create policy admin_all on public.orders for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy admin_all on public.order_videos for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy admin_all on public.deliveries for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy admin_all on public.revisions for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy admin_all on public.messages for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy admin_read on public.admins for select to authenticated using (public.is_admin());
-- public.setup: no policies at all (only reachable from security definer functions).

-- ---------- Customer RPCs ----------
create or replace function public.place_order(payload jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  o public.orders;
  v jsonb;
  n int := 0;
begin
  if coalesce(trim(payload->>'name'), '') = '' or coalesce(payload->>'email', '') !~ '^[^@\s]+@[^@\s]+\.[^@\s]{2,}$' then
    raise exception 'Please enter your name and a valid email.';
  end if;
  if jsonb_typeof(payload->'videos') <> 'array' or jsonb_array_length(payload->'videos') = 0 then
    raise exception 'Add at least one video.';
  end if;
  if jsonb_array_length(payload->'videos') > 20 then
    raise exception 'Too many videos in one order (max 20).';
  end if;

  insert into public.orders (name, email, handle, notes, plan, platforms, caption_style, clip_length)
  values (
    left(trim(payload->>'name'), 120),
    lower(left(trim(payload->>'email'), 200)),
    nullif(left(trim(coalesce(payload->>'handle', '')), 120), ''),
    nullif(left(trim(coalesce(payload->>'notes', '')), 4000), ''),
    coalesce(payload->>'plan', 'growth'),
    coalesce(array(select t.x from jsonb_array_elements_text(coalesce(payload->'platforms', '[]'::jsonb)) as t(x) where t.x in ('tiktok', 'reels', 'shorts')), '{}'),
    coalesce(payload->>'caption_style', 'bold'),
    coalesce(payload->>'clip_length', 'auto')
  ) returning * into o;

  for v in select * from jsonb_array_elements(payload->'videos') loop
    if v->>'kind' = 'link' and coalesce(v->>'url', '') ~* '^https?://' then
      insert into public.order_videos (order_id, kind, url) values (o.id, 'link', left(v->>'url', 2000));
      n := n + 1;
    elsif v->>'kind' = 'file' and coalesce(v->>'storage_path', '') like 'incoming/%' then
      insert into public.order_videos (order_id, kind, storage_path, file_name, size_bytes, duration)
      values (o.id, 'file', left(v->>'storage_path', 500), left(v->>'file_name', 300), nullif(v->>'size_bytes', '')::bigint, left(v->>'duration', 20));
      n := n + 1;
    end if;
  end loop;
  if n = 0 then raise exception 'Add at least one valid video link or file.'; end if;

  return jsonb_build_object('id', o.id, 'token', o.token);
end; $$;

create or replace function public.get_order(p_id uuid, p_token text) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'order', jsonb_build_object('id', o.id, 'created_at', o.created_at, 'name', o.name, 'email', o.email, 'plan', o.plan,
      'platforms', o.platforms, 'caption_style', o.caption_style, 'clip_length', o.clip_length, 'status', o.status, 'paid', o.paid, 'notes', o.notes),
    'videos', coalesce((select jsonb_agg(jsonb_build_object('id', v.id, 'kind', v.kind, 'url', v.url, 'file_name', v.file_name) order by v.created_at) from public.order_videos v where v.order_id = o.id), '[]'),
    'deliveries', coalesce((select jsonb_agg(to_jsonb(d) - 'order_id' order by d.created_at) from public.deliveries d where d.order_id = o.id), '[]'),
    'revisions', coalesce((select jsonb_agg(jsonb_build_object('id', r.id, 'message', r.message, 'resolved', r.resolved, 'delivery_id', r.delivery_id) order by r.created_at) from public.revisions r where r.order_id = o.id), '[]')
  )
  from public.orders o where o.id = p_id and o.token = p_token;
$$;

create or replace function public.request_revision(p_id uuid, p_token text, p_message text, p_delivery uuid default null) returns boolean
language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from public.orders where id = p_id and token = p_token) then raise exception 'Order not found.'; end if;
  if (select count(*) from public.revisions where order_id = p_id and created_at > now() - interval '1 hour') >= 10 then
    raise exception 'Too many requests — please wait a bit.';
  end if;
  insert into public.revisions (order_id, delivery_id, message)
  values (p_id, (select id from public.deliveries where id = p_delivery and order_id = p_id), left(trim(p_message), 2000));
  return true;
end; $$;

create or replace function public.send_message(p_name text, p_email text, p_message text) returns boolean
language plpgsql security definer set search_path = public as $$
begin
  if coalesce(p_email, '') !~ '^[^@\s]+@[^@\s]+\.[^@\s]{2,}$' then raise exception 'Please enter a valid email.'; end if;
  if (select count(*) from public.messages where created_at > now() - interval '1 minute') >= 20 then
    raise exception 'We are getting a lot of messages — please try again in a minute.';
  end if;
  insert into public.messages (name, email, message) values (left(trim(p_name), 120), left(trim(p_email), 200), left(trim(p_message), 4000));
  return true;
end; $$;

-- ---------- Admin RPCs ----------
create or replace function public.admin_status() returns text
language sql stable security definer set search_path = public as $$
  select case
    when auth.uid() is null then 'none'
    when exists (select 1 from public.admins where user_id = auth.uid()) then 'admin'
    when not exists (select 1 from public.admins) then 'claimable'
    else 'none' end;
$$;

create or replace function public.claim_admin(p_code text) returns boolean
language plpgsql security definer set search_path = public, extensions as $$
begin
  if auth.uid() is null then raise exception 'Sign in first.'; end if;
  if exists (select 1 from public.admins) then raise exception 'The studio already has an admin.'; end if;
  if not exists (select 1 from public.setup where code_hash = encode(digest(coalesce(p_code, ''), 'sha256'), 'hex')) then
    raise exception 'That setup code is not valid.';
  end if;
  insert into public.admins (user_id) values (auth.uid());
  return true;
end; $$;

revoke all on function public.place_order(jsonb) from public;
revoke all on function public.get_order(uuid, text) from public;
revoke all on function public.request_revision(uuid, text, text, uuid) from public;
revoke all on function public.send_message(text, text, text) from public;
revoke all on function public.admin_status() from public;
revoke all on function public.claim_admin(text) from public;
grant execute on function public.place_order(jsonb) to anon, authenticated;
grant execute on function public.get_order(uuid, text) to anon, authenticated;
grant execute on function public.request_revision(uuid, text, text, uuid) to anon, authenticated;
grant execute on function public.send_message(text, text, text) to anon, authenticated;
grant execute on function public.admin_status() to authenticated;
grant execute on function public.claim_admin(text) to authenticated;

-- ---------- Storage ----------
-- uploads: private source videos. Anyone may add a file under incoming/, only admins can read.
insert into storage.buckets (id, name, public, file_size_limit)
values ('uploads', 'uploads', false, 52428800)
on conflict (id) do nothing;
-- deliveries: finished clips, public URLs with unguessable paths.
insert into storage.buckets (id, name, public, file_size_limit)
values ('deliveries', 'deliveries', true, 52428800)
on conflict (id) do nothing;

create policy "anyone uploads source videos" on storage.objects for insert to anon, authenticated
  with check (bucket_id = 'uploads' and name like 'incoming/%');
create policy "admins read source videos" on storage.objects for select to authenticated
  using (bucket_id = 'uploads' and public.is_admin());
create policy "admins manage deliveries" on storage.objects for all to authenticated
  using (bucket_id = 'deliveries' and public.is_admin())
  with check (bucket_id = 'deliveries' and public.is_admin());

-- ---------- Realtime for the studio ----------
alter publication supabase_realtime add table public.orders, public.messages;
