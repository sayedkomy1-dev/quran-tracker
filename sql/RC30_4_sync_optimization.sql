-- RC30.4 sync storage + privacy fix. Idempotent. Apply after RC30 and RC30.1.
-- History cap was applied to production on 2026-12-01. The scrub function was first applied with a phone-stripping regex and reverted the same day to the version here.
begin;
-- 1) History cap: keep last 10 revisions per owner + newest revision per Cairo day for the last 14 days.
create or replace function public.app_account_sync_history_prune(p_owner uuid) returns integer
language plpgsql security definer set search_path=public,pg_temp as $$
declare n integer;
begin
  delete from public.app_account_sync_history h
  where h.owner_user_id=p_owner
    and h.revision not in (select x.revision from public.app_account_sync_history x where x.owner_user_id=p_owner order by x.revision desc limit 10)
    and not (
      h.saved_at >= now() - interval '14 days'
      and h.revision = (select max(h2.revision) from public.app_account_sync_history h2
        where h2.owner_user_id=h.owner_user_id
          and (h2.saved_at at time zone 'Africa/Cairo')::date=(h.saved_at at time zone 'Africa/Cairo')::date)
    );
  get diagnostics n = row_count;
  return n;
end; $$;
revoke all on function public.app_account_sync_history_prune(uuid) from public,anon,authenticated;
-- Trigger: store only the NEW revision (the old one is already stored), then prune.
create or replace function public.app_account_sync_history_capture() returns trigger
language plpgsql security definer set search_path=public,pg_temp as $$
begin
  insert into public.app_account_sync_history(owner_user_id,revision,payload,saved_at)
    values(new.owner_user_id,new.revision,new.payload,new.updated_at) on conflict do nothing;
  perform public.app_account_sync_history_prune(new.owner_user_id);
  return new;
end; $$;
revoke all on function public.app_account_sync_history_capture() from public,anon,authenticated;
-- 2) Backup scrub: secrets only. Phone, WhatsApp and other contact numbers are kept in backups on purpose.
--    Plain PIN codes (keys ending in pin) and passcodes are stripped because they are access keys.
create or replace function public.app_backup_scrub_v1(p jsonb) returns jsonb
language plpgsql immutable set search_path=public,pg_temp as $$
declare result jsonb;
begin
  if jsonb_typeof(p)='object' then
    select coalesce(jsonb_object_agg(k,public.app_backup_scrub_v1(v)),'{}'::jsonb) into result from jsonb_each(p) e(k,v)
    where regexp_replace(lower(k),'[^a-z0-9]','','g') !~ '(password|passphrase|passcode|secret|token|credential|pinhash|pinsalt|pinkdf|piniterations|apikey|privatekey|authkey|pin$|^security$|^sync$|^accountowner$)';
    return result;
  elsif jsonb_typeof(p)='array' then select coalesce(jsonb_agg(public.app_backup_scrub_v1(v) order by n),'[]'::jsonb) into result from jsonb_array_elements(p) with ordinality e(v,n);return result;
  end if; return p;
end; $$;
revoke all on function public.app_backup_scrub_v1(jsonb) from public,anon,authenticated;
-- 3) Revision-only read so clients can skip downloading the whole snapshot when nothing changed.
create or replace function public.account_sync_revision_v1() returns bigint
language plpgsql stable security definer set search_path=public,pg_temp as $$
declare v_uid uuid:=auth.uid(); r bigint;
begin
  if v_uid is null then raise exception 'AUTH_REQUIRED'; end if;
  select revision into r from public.account_sync where owner_user_id=v_uid;
  return coalesce(r,0);
end; $$;
revoke all on function public.account_sync_revision_v1() from public,anon;
grant execute on function public.account_sync_revision_v1() to authenticated;
commit;
