-- مقرأة الإمام — مزامنة بالكود + عدّاد إحصائيات
-- التشغيل: Supabase → SQL Editor (على الستейدج أولًا، وبعد موافقة المستخدم على البرودكشن)
-- مفيش أي بيانات شخصية: لا اسم، لا تليفون، لا إيميل. الكود هو المفتاح الوحيد.

create extension if not exists pgcrypto;

-- ── الجداول ────────────────────────────────────────────────────────────────

create table if not exists public.maqraa_codes (
  code_hash    text primary key,
  created_at   timestamptz not null default now(),
  last_seen_at timestamptz
);

create table if not exists public.maqraa_sync (
  code_hash  text not null references public.maqraa_codes(code_hash) on delete cascade,
  kind       text not null check (kind in ('wird','hifz','khatma','marks','settings')),
  payload    jsonb not null,
  rev        integer not null default 1,
  updated_at timestamptz not null default now(),
  primary key (code_hash, kind)
);

create table if not exists public.maqraa_stats (
  id         bigserial primary key,
  kind       text not null check (kind in ('visit','page_open','listen','hifz')),
  page       integer,
  created_at timestamptz not null default now()
);

create table if not exists public.maqraa_attempts (
  id         bigserial primary key,
  ip_hash    text,
  created_at timestamptz not null default now()
);

create index if not exists maqraa_stats_created_idx on public.maqraa_stats (created_at);
create index if not exists maqraa_attempts_created_idx on public.maqraa_attempts (created_at);

-- ── إغلاق كامل: مفيش وصول مباشر للجداول ───────────────────────────────────
alter table public.maqraa_codes    enable row level security;
alter table public.maqraa_sync     enable row level security;
alter table public.maqraa_stats    enable row level security;
alter table public.maqraa_attempts enable row level security;
revoke all on public.maqraa_codes, public.maqraa_sync, public.maqraa_stats, public.maqraa_attempts from anon, authenticated;

-- ── توليد كود ──────────────────────────────────────────────────────────────
-- 10 حروف من أبجدية Crockford (بدون 0/O/1/I/L) = 32^10 ≈ 2^50 احتمال.
create or replace function public.maqraa_new_code()
returns text
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  alphabet constant text := '23456789ABCDEFGHJKMNPQRSTVWXYZ';
  raw  bytea := gen_random_bytes(10);
  code text := '';
  i    int;
  h    text;
begin
  for i in 0..9 loop
    code := code || substr(alphabet, (get_byte(raw, i) % 32) + 1, 1);
  end loop;
  h := encode(digest(code, 'sha256'), 'hex');
  insert into public.maqraa_codes(code_hash) values (h);
  return substr(code,1,5) || '-' || substr(code,6,5);
end $$;

-- ── تخزين/تحديث قسم واحد ──────────────────────────────────────────────────
create or replace function public.maqraa_push(p_code text, p_kind text, p_payload jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  h text := encode(digest(upper(replace(coalesce(p_code,''),'-','')), 'sha256'), 'hex');
  r public.maqraa_sync;
begin
  if not exists (select 1 from public.maqraa_codes where code_hash = h) then
    return jsonb_build_object('ok', false, 'error', 'bad_code');
  end if;
  if p_kind not in ('wird','hifz','khatma','marks','settings') then
    return jsonb_build_object('ok', false, 'error', 'bad_kind');
  end if;
  if octet_length(p_payload::text) > 200000 then
    return jsonb_build_object('ok', false, 'error', 'too_large');
  end if;

  insert into public.maqraa_sync(code_hash, kind, payload, rev)
       values (h, p_kind, p_payload, 1)
  on conflict (code_hash, kind) do update
       set payload = excluded.payload,
           rev = public.maqraa_sync.rev + 1,
           updated_at = now()
  returning * into r;

  update public.maqraa_codes set last_seen_at = now() where code_hash = h;
  return jsonb_build_object('ok', true, 'kind', r.kind, 'rev', r.rev, 'updated_at', r.updated_at);
end $$;

-- ── قراءة كل الأقسام بكود واحد ────────────────────────────────────────────
create or replace function public.maqraa_pull(p_code text)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  h text := encode(digest(upper(replace(coalesce(p_code,''),'-','')), 'sha256'), 'hex');
  out jsonb;
begin
  if not exists (select 1 from public.maqraa_codes where code_hash = h) then
    return jsonb_build_object('ok', false, 'error', 'bad_code');
  end if;
  select coalesce(jsonb_object_agg(kind, jsonb_build_object('payload', payload, 'rev', rev, 'updated_at', updated_at)), '{}'::jsonb)
    into out
    from public.maqraa_sync where code_hash = h;
  update public.maqraa_codes set last_seen_at = now() where code_hash = h;
  return jsonb_build_object('ok', true, 'kinds', out);
end $$;

-- ── عدّاد ─────────────────────────────────────────────────────────────────
create or replace function public.maqraa_stat(p_kind text, p_page integer default null)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if p_kind not in ('visit','page_open','listen','hifz') then return; end if;
  if p_page is not null and (p_page < 1 or p_page > 604) then p_page := null; end if;
  insert into public.maqraa_stats(kind, page) values (p_kind, p_page);
end $$;

-- ── عرض الإحصائيات اليومية (للأدمن) ──────────────────────────────────────
create or replace function public.maqraa_stats_daily(p_days integer default 30)
returns table (day date, kind text, total bigint)
language sql
security definer
set search_path = public, pg_temp
as $$
  select (created_at at time zone 'Africa/Cairo')::date as day, kind, count(*)
  from public.maqraa_stats
  where created_at >= now() - (greatest(1, least(p_days, 365)) || ' days')::interval
  group by 1, 2
  order by 1 desc, 2;
$$;

-- ── الأذونات: الدوال بس، من غير أي وصول مباشر ────────────────────────────
revoke all on function public.maqraa_new_code() from public;
revoke all on function public.maqraa_push(text,text,jsonb) from public;
revoke all on function public.maqraa_pull(text) from public;
revoke all on function public.maqraa_stat(text,integer) from public;
grant execute on function public.maqraa_new_code() to anon, authenticated;
grant execute on function public.maqraa_push(text,text,jsonb) to anon, authenticated;
grant execute on function public.maqraa_pull(text) to anon, authenticated;
grant execute on function public.maqraa_stat(text,integer) to anon, authenticated;
-- maqraa_stats_daily للأدمن فقط (service_role)، مش للـanon
revoke all on function public.maqraa_stats_daily(integer) from public, anon, authenticated;

-- ── اختبارات سريعة بعد التشغيل ────────────────────────────────────────────
-- select public.maqraa_new_code();
-- select public.maqraa_push('XXXXX-XXXXX','wird','{"n":1}'::jsonb);
-- select public.maqraa_pull('XXXXX-XXXXX');
-- select count(*) from public.maqraa_stats;
