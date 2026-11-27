-- Fully automatic editing: failure state, self-serve remakes, per-plan limits.

alter table public.orders add column if not exists error text;
alter table public.orders add column if not exists remakes int not null default 0;
alter table public.orders drop constraint if exists orders_status_check;
alter table public.orders add constraint orders_status_check
  check (status in ('new', 'awaiting_payment', 'in_progress', 'delivered', 'failed', 'cancelled'));

create or replace function public.plan_videos(p text) returns int language sql immutable as $$
  select case p when 'starter' then 1 when 'growth' then 3 when 'pro' then 10 else 1 end;
$$;
create or replace function public.plan_remakes(p text) returns int language sql immutable as $$
  select case p when 'starter' then 1 when 'growth' then 3 when 'pro' then 10 else 1 end;
$$;

-- Enforce the plan's video limit when ordering.
create or replace function public.place_order(payload jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  o public.orders;
  v jsonb;
  n int := 0;
  p text := coalesce(payload->>'plan', 'growth');
begin
  if coalesce(trim(payload->>'name'), '') = '' or coalesce(payload->>'email', '') !~ '^[^@\s]+@[^@\s]+\.[^@\s]{2,}$' then
    raise exception 'Please enter your name and a valid email.';
  end if;
  if jsonb_typeof(payload->'videos') <> 'array' or jsonb_array_length(payload->'videos') = 0 then
    raise exception 'Add at least one video.';
  end if;
  if jsonb_array_length(payload->'videos') > public.plan_videos(p) then
    raise exception 'This plan takes up to % video(s) per order.', public.plan_videos(p);
  end if;

  insert into public.orders (name, email, handle, notes, plan, platforms, caption_style, clip_length)
  values (
    left(trim(payload->>'name'), 120),
    lower(left(trim(payload->>'email'), 200)),
    nullif(left(trim(coalesce(payload->>'handle', '')), 120), ''),
    nullif(left(trim(coalesce(payload->>'notes', '')), 4000), ''),
    p,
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

-- Order page data now includes progress timing, errors and remakes.
create or replace function public.get_order(p_id uuid, p_token text) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'order', jsonb_build_object('id', o.id, 'created_at', o.created_at, 'updated_at', o.updated_at, 'name', o.name, 'email', o.email, 'plan', o.plan,
      'platforms', o.platforms, 'caption_style', o.caption_style, 'clip_length', o.clip_length, 'status', o.status, 'paid', o.paid,
      'notes', o.notes, 'error', o.error, 'remakes', o.remakes),
    'videos', coalesce((select jsonb_agg(jsonb_build_object('id', v.id, 'kind', v.kind, 'url', v.url, 'file_name', v.file_name) order by v.created_at) from public.order_videos v where v.order_id = o.id), '[]'),
    'deliveries', coalesce((select jsonb_agg(to_jsonb(d) - 'order_id' order by d.created_at) from public.deliveries d where d.order_id = o.id), '[]'),
    'revisions', '[]'::jsonb
  )
  from public.orders o where o.id = p_id and o.token = p_token;
$$;

-- Customer asks for a fresh cut in another style/length; the worker picks it up automatically.
create or replace function public.remake_order(p_id uuid, p_token text, p_style text, p_length text) returns boolean
language plpgsql security definer set search_path = public as $$
declare o public.orders;
begin
  select * into o from public.orders where id = p_id and token = p_token for update;
  if not found then raise exception 'Order not found.'; end if;
  if o.status in ('new', 'in_progress') then raise exception 'Your clips are being edited right now — try again when they are ready.'; end if;
  if o.status = 'cancelled' then raise exception 'This order was cancelled.'; end if;
  if o.remakes >= public.plan_remakes(o.plan) then raise exception 'No free remakes left on the % plan.', initcap(o.plan); end if;
  if p_style not in ('bold', 'clean', 'karaoke') or p_length not in ('short', 'mid', 'auto') then raise exception 'Unknown style or length.'; end if;
  delete from public.deliveries where order_id = o.id;
  update public.orders set caption_style = p_style, clip_length = p_length, status = 'new', error = null, remakes = remakes + 1 where id = o.id;
  return true;
end; $$;

revoke all on function public.remake_order(uuid, text, text, text) from public;
grant execute on function public.remake_order(uuid, text, text, text) to anon, authenticated;
grant execute on function public.place_order(jsonb) to anon, authenticated;
grant execute on function public.get_order(uuid, text) to anon, authenticated;

notify pgrst, 'reload schema';
