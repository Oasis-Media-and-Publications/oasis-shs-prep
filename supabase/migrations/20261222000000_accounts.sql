-- Accounts for Oasis SHS Prep: student profiles, saved progress, parent links and admins.
--
-- Browsers use the public API key, so these rules are what keeps data private. No table can be
-- read or written directly. Everything goes through the functions at the bottom, and each one
-- checks who is asking. The file runs once, on an empty Supabase project.

create table public.profiles (
  user_id    uuid primary key references auth.users on delete cascade,
  name       text not null check (char_length(name) between 1 and 60),
  year       smallint check (year between 1 and 3),           -- null: finished school, or a teacher
  school     text check (char_length(school) between 1 and 80),
  agreed_at  timestamptz not null,                            -- 18 or over, or a parent agreed
  created_at timestamptz not null default now(),
  seen_at    timestamptz not null default now(),
  cleared_at bigint not null default 0                        -- tries up to this time (ms) were cleared
);

-- Every try at a question. seq gives each device a place to continue from.
create table public.tries (
  user_id uuid not null references public.profiles on delete cascade,
  qid     text not null check (char_length(qid) <= 40),
  at      bigint not null,
  via     text not null check (via in ('q', 'set', 'daily', 'check', 'mock')),
  f       real not null check (f between 0 and 1),
  w       real not null check (w between 0 and 1),
  detail  jsonb check (char_length(detail::text) <= 6000),    -- marks by skill and marks lost
  seq     bigint generated always as identity,
  primary key (user_id, qid, at)
);
create index tries_seq on public.tries (user_id, seq);

-- Small saved items: the study plan, mock results and settings.
create table public.saves (
  user_id uuid not null references public.profiles on delete cascade,
  key     text not null check (key in ('qb-plan-v1', 'qb-sessions-v1', 'qb-years-v1', 'qb-check-v1', 'qb-mocks-v1')),
  data    jsonb not null check (char_length(data::text) <= 60000),
  rev     bigint generated always as identity,
  primary key (user_id, key)
);

create table public.parent_links (
  token      text primary key default replace(gen_random_uuid()::text, '-', ''),
  user_id    uuid not null references public.profiles on delete cascade,
  label      text not null check (char_length(label) between 1 and 40),
  created_at timestamptz not null default now(),
  opened_at  timestamptz
);
create index parent_links_user on public.parent_links (user_id);

create table public.admins (
  user_id uuid primary key references auth.users on delete cascade
);

alter table public.profiles     enable row level security;
alter table public.tries        enable row level security;
alter table public.saves        enable row level security;
alter table public.parent_links enable row level security;
alter table public.admins       enable row level security;
revoke all on public.profiles, public.tries, public.saves, public.parent_links, public.admins from anon, authenticated;

-- Helpers, kept out of the public API.
create schema private;

create function private.uid() returns uuid language plpgsql stable set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'not signed in' using errcode = '28000'; end if;
  return auth.uid();
end $$;

create function private.check_admin() returns void language plpgsql stable set search_path = '' as $$
begin
  if not exists (select 1 from public.admins where user_id = private.uid()) then
    raise exception 'admins only' using errcode = '42501';
  end if;
end $$;

-- What a parent or an admin sees: the latest result for each question, work by day and mock scores.
create function private.report(p_user uuid) returns jsonb language sql stable set search_path = '' as $$
  select jsonb_build_object(
    'name', p.name, 'year', p.year, 'seen_at', p.seen_at,
    'latest', coalesce((select jsonb_agg(jsonb_build_array(t.qid, t.f, t.w)) from (
        select distinct on (qid) qid, f, w from public.tries where user_id = p.user_id order by qid, at desc) t), '[]'),
    'days', coalesce((select jsonb_agg(jsonb_build_array(d.day, d.n, d.fw, d.w)) from (
        select floor(at / 864e5)::int as day, count(*) as n, sum(f * w) as fw, sum(w) as w from public.tries
        where user_id = p.user_id and at > extract(epoch from now()) * 1000 - 43 * 864e5 group by 1) d), '[]'),
    'mocks', coalesce((select data from public.saves where user_id = p.user_id and key = 'qb-mocks-v1'), '[]'))
  from public.profiles p where p.user_id = p_user
$$;

-- The signed-in person: profile (null until they fill it in), parent links, and whether they are an admin.
create function public.me() returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare me uuid := private.uid();
begin
  return jsonb_build_object(
    'id', me,
    'admin', exists (select 1 from public.admins where user_id = me),
    'profile', (select jsonb_build_object('name', name, 'year', year, 'school', school) from public.profiles where user_id = me),
    'links', coalesce((select jsonb_agg(jsonb_build_object('token', token, 'label', label, 'opened_at', opened_at) order by created_at)
                       from public.parent_links where user_id = me), '[]'));
end $$;

create function public.save_profile(p_name text, p_year int, p_school text, p_agreed boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare me uuid := private.uid();
begin
  if p_agreed is not true then raise exception 'agreement needed' using errcode = '22023'; end if;
  insert into public.profiles (user_id, name, year, school, agreed_at)
  values (me, trim(p_name), p_year, nullif(trim(p_school), ''), now())
  on conflict (user_id) do update set name = excluded.name, year = excluded.year, school = excluded.school;
end $$;

-- Sends this device's new work and returns what other devices have added since p_cursor.
-- p_tries: [[qid, at, via, f, w, detail], ...]; p_saves: {key: data}; p_clear: clear tries up to this time (ms).
create function public.sync(p_cursor bigint, p_save_rev bigint, p_tries jsonb, p_saves jsonb, p_clear bigint) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := private.uid();
  cleared bigint;
  page jsonb;
  top bigint;
  got int;
begin
  if jsonb_array_length(p_tries) > 500 then raise exception 'too many tries' using errcode = '22023'; end if;
  -- One sync at a time for each student, so no device's cursor can pass work that is still being saved.
  update public.profiles set seen_at = now(), cleared_at = greatest(cleared_at, p_clear)
    where user_id = me returning cleared_at into cleared;
  if not found then raise exception 'no profile' using errcode = 'P0002'; end if;

  if p_clear > 0 then
    delete from public.tries where user_id = me and at <= p_clear;
    delete from public.saves where user_id = me;
  end if;

  insert into public.tries (user_id, qid, at, via, f, w, detail)
    select me, t->>0, (t->>1)::bigint, t->>2, (t->>3)::real, (t->>4)::real, nullif(t->5, 'null')
    from jsonb_array_elements(p_tries) t where (t->>1)::bigint > cleared
    on conflict do nothing;
  -- Keep the newest 4000, the same as the app does on a device.
  if jsonb_array_length(p_tries) > 0 then
    delete from public.tries where user_id = me and at < (
      select at from public.tries where user_id = me order by at desc offset 3999 limit 1);
  end if;

  delete from public.saves where user_id = me and key in (select jsonb_object_keys(p_saves));
  insert into public.saves (user_id, key, data) select me, key, value from jsonb_each(p_saves);

  select coalesce(jsonb_agg(jsonb_build_array(qid, at, via, f, w, detail) order by seq), '[]'), max(seq), count(*)
    into page, top, got
    from (select * from public.tries where user_id = me and seq > p_cursor order by seq limit 1000) x;
  return jsonb_build_object(
    'cleared_at', cleared, 'tries', page, 'cursor', coalesce(top, p_cursor), 'more', got = 1000,
    'saves', coalesce((select jsonb_agg(jsonb_build_array(key, data, rev) order by rev) from public.saves where user_id = me and rev > p_save_rev), '[]'));
end $$;

create function public.add_parent_link(p_label text) returns text language plpgsql security definer set search_path = '' as $$
declare
  me uuid := private.uid();
  made text;
begin
  perform 1 from public.profiles where user_id = me for update;
  if (select count(*) from public.parent_links where user_id = me) >= 2 then
    raise exception 'two links at most' using errcode = '22023';
  end if;
  insert into public.parent_links (user_id, label) values (me, trim(p_label)) returning token into made;
  return made;
end $$;

create function public.remove_parent_link(p_token text) returns void language sql security definer set search_path = '' as $$
  delete from public.parent_links where token = p_token and user_id = private.uid()
$$;

-- Open to anyone who has the link. Returns null for a link that is wrong or switched off.
create function public.parent_report(p_token text) returns jsonb language plpgsql security definer set search_path = '' as $$
declare who uuid;
begin
  update public.parent_links set opened_at = now() where token = p_token returning user_id into who;
  if who is null then return null; end if;
  return private.report(who);
end $$;

-- Deletes the account and everything saved in it.
create function public.delete_my_account() returns void language plpgsql security definer set search_path = '' as $$
begin
  if exists (select 1 from public.admins where user_id = private.uid()) then
    raise exception 'admins cannot delete themselves' using errcode = '22023';
  end if;
  delete from auth.users where id = private.uid();
end $$;

create function public.admin_stats() returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.check_admin();
  return jsonb_build_object(
    'students', (select count(*) from public.profiles),
    'new_week', (select count(*) from public.profiles where created_at > now() - interval '7 days'),
    'active_week', (select count(*) from public.profiles where seen_at > now() - interval '7 days'),
    'answers_week', (select count(*) from public.tries where at > extract(epoch from now() - interval '7 days') * 1000));
end $$;

create function public.admin_students(p_search text, p_offset int) returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.check_admin();
  return coalesce((select jsonb_agg(to_jsonb(s)) from (
    select p.user_id as id, p.name, p.year, p.school, u.email, p.created_at, p.seen_at,
           (select count(*) from public.tries t where t.user_id = p.user_id) as answers,
           exists (select 1 from public.admins a where a.user_id = p.user_id) as admin
    from public.profiles p join auth.users u on u.id = p.user_id
    where p_search = '' or strpos(lower(concat_ws(' ', p.name, p.school, u.email)), lower(p_search)) > 0
    order by p.seen_at desc, p.user_id limit 51 offset p_offset) s), '[]');
end $$;

create function public.admin_report(p_user uuid) returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.check_admin();
  return private.report(p_user);
end $$;

create function public.admin_set_admin(p_user uuid, p_on boolean) returns void language plpgsql security definer set search_path = '' as $$
begin
  perform private.check_admin();
  if p_user = private.uid() then raise exception 'ask another admin' using errcode = '22023'; end if;
  if p_on then insert into public.admins values (p_user) on conflict do nothing;
  else delete from public.admins where user_id = p_user; end if;
end $$;

create function public.admin_delete_student(p_user uuid) returns void language plpgsql security definer set search_path = '' as $$
begin
  perform private.check_admin();
  if exists (select 1 from public.admins where user_id = p_user) then
    raise exception 'remove admin access first' using errcode = '22023';
  end if;
  delete from auth.users where id = p_user;
end $$;

-- Supabase lets everyone call new functions by default, so take that away and list what is allowed.
revoke execute on all functions in schema public from public, anon, authenticated;
revoke all on schema private from public;
revoke execute on all functions in schema private from public;
grant execute on function
  public.me(), public.save_profile(text, int, text, boolean), public.sync(bigint, bigint, jsonb, jsonb, bigint),
  public.add_parent_link(text), public.remove_parent_link(text), public.delete_my_account(),
  public.admin_stats(), public.admin_students(text, int), public.admin_report(uuid),
  public.admin_set_admin(uuid, boolean), public.admin_delete_student(uuid) to authenticated;
grant execute on function public.parent_report(text) to anon, authenticated;
