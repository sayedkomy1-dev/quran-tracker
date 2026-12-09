-- RC31 — automatic cloud sync key per teacher account. Additive and reversible.
-- Why: cloud sync needs an encryption passphrase of 8+ characters. Teachers who
-- never type one never sync, so their students and sessions exist only on their
-- own device and no recovery backup is written (app_teacher_backup_save_v1 needs
-- an account_sync row).
-- What this adds:
--   1) public.app_teacher_sync_keys — one random key per account, no browser role
--      can read the table directly.
--   2) public.app_sync_key_bootstrap_v1() — returns the caller's own key, creating
--      it on first call. Every device of that account reads the same key, so sync
--      starts on its own and a second device can decrypt the first device's upload.
-- Nothing existing is altered, dropped or rewritten. No data is moved.
-- Rollback: drop function public.app_sync_key_bootstrap_v1();
--           drop table public.app_teacher_sync_keys;
-- (Client falls back to the manual passphrase field when the function is absent.)

create table if not exists public.app_teacher_sync_keys (
  owner_user_id uuid primary key references auth.users(id) on delete cascade,
  sync_key text not null check (char_length(sync_key) between 32 and 128),
  created_at timestamptz not null default now()
);

alter table public.app_teacher_sync_keys enable row level security;
revoke all on table public.app_teacher_sync_keys from public, anon, authenticated;

create or replace function public.app_sync_key_bootstrap_v1()
returns text
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid uuid := auth.uid();
  v_key text;
begin
  if v_uid is null then
    raise exception 'AUTH_REQUIRED';
  end if;
  if not exists (
    select 1 from public.app_users u
    where u.user_id = v_uid and u.status = 'active' and u.role in ('owner','teacher')
  ) then
    raise exception 'ACTIVE_TEACHER_REQUIRED';
  end if;

  select k.sync_key into v_key from public.app_teacher_sync_keys k where k.owner_user_id = v_uid;
  if v_key is not null then
    return v_key;
  end if;

  -- Two devices booting at the same moment must not mint two different keys.
  perform pg_advisory_xact_lock(hashtextextended('imam-sync-key:'||v_uid::text,0));
  select k.sync_key into v_key from public.app_teacher_sync_keys k where k.owner_user_id = v_uid;
  if v_key is not null then
    return v_key;
  end if;

  v_key := replace(gen_random_uuid()::text,'-','')||replace(gen_random_uuid()::text,'-','');
  insert into public.app_teacher_sync_keys(owner_user_id,sync_key)
  values(v_uid,v_key) on conflict (owner_user_id) do nothing;

  select k.sync_key into v_key from public.app_teacher_sync_keys k where k.owner_user_id = v_uid;
  return v_key;
end;
$$;

revoke all on function public.app_sync_key_bootstrap_v1() from public, anon;
grant execute on function public.app_sync_key_bootstrap_v1() to authenticated;
