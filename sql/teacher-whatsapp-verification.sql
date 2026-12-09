-- Teacher WhatsApp phone verification + owner panel settings
-- We Live Quran / quran-tracker — STAGING FIRST.
-- Run on the staging project before production. Idempotent: safe to run twice.
-- No destructive statements: nothing is dropped, no data is rewritten.

create extension if not exists pgcrypto with schema extensions;

-- ─────────────────────────────────────────────────────────────
-- 1) Teacher phone fields (guardian phones stay hashed in their own table)
-- ─────────────────────────────────────────────────────────────
alter table public.app_users add column if not exists phone text;
alter table public.app_users add column if not exists phone_verified_at timestamptz;
alter table public.app_users add column if not exists phone_verified_via text
  check (phone_verified_via is null or phone_verified_via in ('whatsapp_reply','whatsapp_code','owner'));

comment on column public.app_users.phone is
  'Teacher WhatsApp number normalized to 20XXXXXXXXXX. Visible to the account owner and to app owners only (RLS on app_users).';
comment on column public.app_users.phone_verified_via is
  'How the number was proven: whatsapp_reply (teacher sent the code from that WhatsApp), whatsapp_code (teacher typed a code), owner (owner confirmed by hand).';

-- ─────────────────────────────────────────────────────────────
-- 2) Owner-editable settings (academy WhatsApp number and similar)
-- ─────────────────────────────────────────────────────────────
create table if not exists public.app_settings (
  key text primary key,
  value text not null default '',
  updated_at timestamptz not null default now(),
  updated_by uuid
);

alter table public.app_settings enable row level security;
revoke all on table public.app_settings from anon, authenticated;

insert into public.app_settings(key,value) values('whatsapp_verify_number','')
  on conflict (key) do nothing;

create or replace function public.app_owner_settings_get()
returns jsonb
language plpgsql
security definer
set search_path = public, extensions, pg_temp
as $$
declare v_uid uuid := auth.uid(); v_out jsonb;
begin
  if v_uid is null or not public.is_app_owner() then raise exception 'OWNER_REQUIRED'; end if;
  select coalesce(jsonb_object_agg(key,value),'{}'::jsonb) into v_out from public.app_settings;
  return v_out;
end;
$$;

create or replace function public.app_owner_settings_set(p_key text, p_value text)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions, pg_temp
as $$
declare v_uid uuid := auth.uid(); v_key text := lower(coalesce(p_key,''));
begin
  if v_uid is null or not public.is_app_owner() then raise exception 'OWNER_REQUIRED'; end if;
  if v_key !~ '^[a-z0-9_]{3,40}$' then raise exception 'INVALID_KEY'; end if;
  insert into public.app_settings(key,value,updated_at,updated_by)
    values(v_key, coalesce(p_value,''), now(), v_uid)
    on conflict (key) do update set value=excluded.value, updated_at=now(), updated_by=v_uid;
  return jsonb_build_object('key',v_key,'value',coalesce(p_value,''));
end;
$$;

-- ─────────────────────────────────────────────────────────────
-- 3) One-time codes per teacher account
-- ─────────────────────────────────────────────────────────────
create table if not exists public.app_teacher_phone_codes (
  user_id uuid primary key references public.app_users(user_id) on delete cascade,
  phone text not null,
  code_hash text not null,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null,
  attempts int not null default 0,
  consumed_at timestamptz
);

alter table public.app_teacher_phone_codes enable row level security;
revoke all on table public.app_teacher_phone_codes from anon, authenticated;

create or replace function public.app_teacher_phone_code_hash(p_user_id uuid, p_code text)
returns text
language sql
immutable
security definer
set search_path = public, extensions, pg_temp
as $$
  select encode(digest('teacher-whatsapp-v1|' || p_user_id::text || '|' || coalesce(p_code,''), 'sha256'), 'hex');
$$;

revoke all on function public.app_teacher_phone_code_hash(uuid,text) from public;

-- Public read of the academy WhatsApp number (it is the number teachers send
-- the code to, so it is not private).
create or replace function public.app_whatsapp_verify_number()
returns text
language sql
stable
security definer
set search_path = public, extensions, pg_temp
as $$
  select coalesce((select value from public.app_settings where key = 'whatsapp_verify_number'), '');
$$;

revoke all on function public.app_whatsapp_verify_number() from public;
grant execute on function public.app_whatsapp_verify_number() to anon, authenticated;

-- Teacher asks for a verification code for their own number.
-- The code is returned to the signed-in teacher on purpose: the teacher has to
-- send it from their own WhatsApp, which is what proves the number is theirs.
create or replace function public.app_teacher_phone_request(p_phone text)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions, pg_temp
as $$
declare
  v_uid uuid := auth.uid();
  v_phone text;
  v_code text;
  v_row public.app_teacher_phone_codes;
  v_expires timestamptz := now() + interval '15 minutes';
begin
  if v_uid is null then raise exception 'AUTH_REQUIRED'; end if;
  if not exists(select 1 from public.app_users u where u.user_id = v_uid) then
    raise exception 'ACCESS_PROFILE_MISSING';
  end if;

  v_phone := public.guardian_portal_normalize_phone(p_phone);  -- raises INVALID_PHONE

  select * into v_row from public.app_teacher_phone_codes c where c.user_id = v_uid;
  if found and v_row.consumed_at is null and v_row.created_at > now() - interval '60 seconds' then
    raise exception 'RATE_LIMITED';
  end if;

  v_code := lpad((floor(random() * 1000000))::int::text, 6, '0');

  insert into public.app_teacher_phone_codes(user_id, phone, code_hash, created_at, expires_at, attempts, consumed_at)
    values(v_uid, v_phone, public.app_teacher_phone_code_hash(v_uid, v_code), now(), v_expires, 0, null)
    on conflict (user_id) do update
      set phone = excluded.phone,
          code_hash = excluded.code_hash,
          created_at = excluded.created_at,
          expires_at = excluded.expires_at,
          attempts = 0,
          consumed_at = null;

  -- Record the claimed number right away, unverified, so the owner can see it.
  update public.app_users
     set phone = v_phone,
         phone_verified_at = null,
         phone_verified_via = null
   where user_id = v_uid;

  return jsonb_build_object('phone', v_phone, 'code', v_code, 'expires_at', v_expires);
end;
$$;

-- Teacher status for their own account (used by the pending gate).
create or replace function public.app_teacher_phone_status()
returns jsonb
language plpgsql
security definer
set search_path = public, extensions, pg_temp
as $$
declare v_uid uuid := auth.uid(); v_user public.app_users; v_exp timestamptz;
begin
  if v_uid is null then raise exception 'AUTH_REQUIRED'; end if;
  select * into v_user from public.app_users u where u.user_id = v_uid;
  if not found then raise exception 'ACCESS_PROFILE_MISSING'; end if;
  select c.expires_at into v_exp from public.app_teacher_phone_codes c
    where c.user_id = v_uid and c.consumed_at is null;
  return jsonb_build_object(
    'phone', v_user.phone,
    'verified_at', v_user.phone_verified_at,
    'verified_via', v_user.phone_verified_via,
    'status', v_user.status,
    'code_expires_at', v_exp
  );
end;
$$;

-- Teacher types a code that reached them (works with any delivery route).
create or replace function public.app_teacher_phone_confirm(p_code text)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions, pg_temp
as $$
declare
  v_uid uuid := auth.uid();
  v_row public.app_teacher_phone_codes;
  v_phone text;
begin
  if v_uid is null then raise exception 'AUTH_REQUIRED'; end if;
  select * into v_row from public.app_teacher_phone_codes c where c.user_id = v_uid;
  if not found or v_row.consumed_at is not null then raise exception 'CODE_MISSING'; end if;
  if v_row.expires_at < now() then raise exception 'CODE_EXPIRED'; end if;
  if v_row.attempts >= 5 then raise exception 'TOO_MANY_ATTEMPTS'; end if;

  if v_row.code_hash <> public.app_teacher_phone_code_hash(v_uid, trim(coalesce(p_code,''))) then
    update public.app_teacher_phone_codes set attempts = attempts + 1 where user_id = v_uid;
    raise exception 'CODE_INVALID';
  end if;

  select phone into v_phone from public.app_teacher_phone_codes where user_id = v_uid;
  update public.app_teacher_phone_codes set consumed_at = now() where user_id = v_uid;
  update public.app_users
     set phone = v_phone, phone_verified_at = now(), phone_verified_via = 'whatsapp_code'
   where user_id = v_uid;
  return jsonb_build_object('phone', v_phone, 'verified_at', now());
end;
$$;

-- Owner confirms the number by hand (teacher sent the code from that WhatsApp
-- to the academy number and the owner read it there).
create or replace function public.app_owner_confirm_phone(p_user_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions, pg_temp
as $$
declare v_uid uuid := auth.uid(); v_row public.app_teacher_phone_codes; v_phone text;
begin
  if v_uid is null or not public.is_app_owner() then raise exception 'OWNER_REQUIRED'; end if;
  if p_user_id = v_uid then raise exception 'CANNOT_CONFIRM_SELF'; end if;
  select * into v_row from public.app_teacher_phone_codes c where c.user_id = p_user_id;
  if found and v_row.consumed_at is null then
    if v_row.expires_at < now() then raise exception 'CODE_EXPIRED'; end if;
    v_phone := v_row.phone;
    update public.app_teacher_phone_codes set consumed_at = now() where user_id = p_user_id;
  else
    select u.phone into v_phone from public.app_users u where u.user_id = p_user_id;
  end if;
  if v_phone is null then raise exception 'NO_PHONE_ON_FILE'; end if;
  update public.app_users
     set phone = v_phone, phone_verified_at = now(), phone_verified_via = 'owner'
   where user_id = p_user_id;
  return jsonb_build_object('phone', v_phone, 'verified_at', now());
end;
$$;

-- Owner sets or replaces a teacher's number (existing teachers, corrections).
-- A number entered by the owner is stored but NOT marked as WhatsApp-verified.
create or replace function public.app_owner_set_teacher_phone(p_user_id uuid, p_phone text)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions, pg_temp
as $$
declare v_uid uuid := auth.uid(); v_phone text;
begin
  if v_uid is null or not public.is_app_owner() then raise exception 'OWNER_REQUIRED'; end if;
  v_phone := public.guardian_portal_normalize_phone(p_phone);
  update public.app_users
     set phone = v_phone, phone_verified_at = null, phone_verified_via = null
   where user_id = p_user_id;
  if not found then raise exception 'TEACHER_NOT_FOUND'; end if;
  delete from public.app_teacher_phone_codes where user_id = p_user_id;
  return jsonb_build_object('phone', v_phone);
end;
$$;

-- Webhook entry point for the Cloud API route (optional, used only if Sayed
-- picks the automatic route). Called by a Supabase Edge Function with the
-- service role and a shared secret; never granted to anon/authenticated.
create or replace function public.app_whatsapp_inbound(p_secret text, p_from text, p_body text)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions, pg_temp
as $$
declare
  v_expected text;
  v_phone text;
  v_code text;
  v_row public.app_teacher_phone_codes;
  v_uid uuid;
begin
  select value into v_expected from public.app_settings where key = 'whatsapp_webhook_secret';
  if v_expected is null or v_expected = '' or v_expected <> coalesce(p_secret,'') then
    raise exception 'WEBHOOK_UNAUTHORIZED';
  end if;

  begin
    v_phone := public.guardian_portal_normalize_phone(p_from);
  exception when others then
    return jsonb_build_object('ok', false, 'reason', 'INVALID_FROM');
  end;

  v_code := substring(coalesce(p_body,'') from '([0-9]{6})');
  if v_code is null then return jsonb_build_object('ok', false, 'reason', 'NO_CODE'); end if;

  select * into v_row from public.app_teacher_phone_codes c
    where c.phone = v_phone and c.consumed_at is null and c.expires_at > now()
    order by c.created_at desc limit 1;
  if not found then return jsonb_build_object('ok', false, 'reason', 'NO_PENDING_CODE'); end if;
  if v_row.code_hash <> public.app_teacher_phone_code_hash(v_row.user_id, v_code) then
    return jsonb_build_object('ok', false, 'reason', 'CODE_MISMATCH');
  end if;

  v_uid := v_row.user_id;
  update public.app_teacher_phone_codes set consumed_at = now() where user_id = v_uid;
  update public.app_users
     set phone = v_phone, phone_verified_at = now(), phone_verified_via = 'whatsapp_reply'
   where user_id = v_uid;
  return jsonb_build_object('ok', true, 'user_id', v_uid, 'phone', v_phone);
end;
$$;

-- ─────────────────────────────────────────────────────────────
-- 4) Grants: signed-in teachers may only touch their own row via the functions
-- ─────────────────────────────────────────────────────────────
revoke all on function public.app_owner_settings_get() from public;
revoke all on function public.app_owner_settings_set(text,text) from public;
revoke all on function public.app_teacher_phone_request(text) from public;
revoke all on function public.app_teacher_phone_status() from public;
revoke all on function public.app_teacher_phone_confirm(text) from public;
revoke all on function public.app_owner_confirm_phone(uuid) from public;
revoke all on function public.app_owner_set_teacher_phone(uuid,text) from public;
revoke all on function public.app_whatsapp_inbound(text,text,text) from public;

grant execute on function public.app_owner_settings_get() to authenticated;
grant execute on function public.app_owner_settings_set(text,text) to authenticated;
grant execute on function public.app_teacher_phone_request(text) to authenticated;
grant execute on function public.app_teacher_phone_status() to authenticated;
grant execute on function public.app_teacher_phone_confirm(text) to authenticated;
grant execute on function public.app_owner_confirm_phone(uuid) to authenticated;
grant execute on function public.app_owner_set_teacher_phone(uuid,text) to authenticated;
-- app_whatsapp_inbound: service_role only (Edge Function). No grant to authenticated.

-- ─────────────────────────────────────────────────────────────
-- 5) Owner reads every account row including phone (existing RLS already
--    allows app owners to select all rows; nothing new to widen).
-- ─────────────────────────────────────────────────────────────

-- ─────────────────────────────────────────────────────────────
-- 6) Activation guard — SHIPPED OFF.
--    While app_settings.phone_require_activation is not '1' this trigger does
--    nothing at all, so activating a teacher works exactly as it does today.
--    Turn it on only once the phone step is live and proven:
--      select public.app_owner_settings_set('phone_require_from', now()::text);
--      select public.app_owner_settings_set('phone_require_activation','1');
--    Accounts created before phone_require_from are never blocked, so existing
--    teachers and anyone who registered before the cutover keep working.
-- ─────────────────────────────────────────────────────────────
insert into public.app_settings(key,value) values('phone_require_activation','')
  on conflict (key) do nothing;
insert into public.app_settings(key,value) values('phone_require_from','')
  on conflict (key) do nothing;

create or replace function public.app_guard_teacher_activation()
returns trigger
language plpgsql
security definer
set search_path = public, extensions, pg_temp
as $$
declare
  v_on text;
  v_from timestamptz;
begin
  if new.status is not distinct from old.status then return new; end if;
  if new.status <> 'active' then return new; end if;
  if coalesce(new.role,'teacher') = 'owner' then return new; end if;

  select value into v_on from public.app_settings where key = 'phone_require_activation';
  if coalesce(v_on,'') <> '1' then return new; end if;

  begin
    select nullif(value,'')::timestamptz into v_from
      from public.app_settings where key = 'phone_require_from';
  exception when others then
    v_from := null;
  end;

  if v_from is not null and new.created_at < v_from then return new; end if;

  if new.phone_verified_at is null then
    raise exception 'PHONE_VERIFICATION_REQUIRED';
  end if;
  return new;
end;
$$;

revoke all on function public.app_guard_teacher_activation() from public;

drop trigger if exists app_users_guard_activation on public.app_users;
create trigger app_users_guard_activation
  before update of status on public.app_users
  for each row execute function public.app_guard_teacher_activation();
