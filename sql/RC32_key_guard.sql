-- RC32 (beta.46) — never mint an automatic sync key over an account that already
-- has a cloud copy.
-- Why: RC31 minted a fresh random key on any device that had no local passphrase.
-- For an account whose cloud copy was encrypted with a passphrase the teacher typed
-- before RC31 existed, that new key can never open the copy: the device shows
-- "تعذر فك النسخة" and the teacher has no way forward except guessing.
-- What this changes: app_sync_key_bootstrap_v1 keeps its signature and behaviour
-- for every account that already has a key (it returns that key, so a second device
-- of an RC31 account still syncs by itself) and for accounts with no cloud copy
-- (it creates the key as before). The only new case is: a cloud copy exists and the
-- account has no key yet. There it raises SYNC_KEY_REQUIRES_PASSPHRASE and creates
-- nothing, and the client asks the teacher for the passphrase he already uses.
-- Nothing is dropped, truncated, deleted or rewritten. No existing row changes.
-- Rollback: re-run sql/RC31_auto_sync_key.sql (restores the function without the guard).

create or replace function public.app_sync_key_bootstrap_v1()
returns text
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid uuid := auth.uid();
  v_key text;
  v_has_copy boolean := false;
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

  -- RC32 guard: an existing encrypted copy was written with a key this account does
  -- not have. Creating one here would only replace "type your passphrase" with a
  -- dead end, so refuse and let the client ask for the passphrase.
  select coalesce(s.revision, 0) > 0 into v_has_copy
  from public.account_sync s where s.owner_user_id = v_uid;
  if coalesce(v_has_copy, false) then
    raise exception 'SYNC_KEY_REQUIRES_PASSPHRASE';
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
