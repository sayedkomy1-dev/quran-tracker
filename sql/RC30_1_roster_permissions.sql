-- RC30.1 additive repair. Apply after RC30. No reset/drop/truncate of application tables.
-- Cloud recovery/history retention: last 90 days. JSON backups are unencrypted; sync history payload remains encrypted.
begin;
create index if not exists app_account_sync_history_owner_saved_idx on public.app_account_sync_history(owner_user_id,saved_at desc);
create index if not exists app_teacher_recovery_backups_teacher_saved_idx on public.app_teacher_recovery_backups(teacher_user_id,saved_at desc);
create or replace function public.app_account_sync_history_capture() returns trigger
language plpgsql security definer set search_path=public,pg_temp as $$
begin
  if tg_op='UPDATE' then insert into public.app_account_sync_history(owner_user_id,revision,payload,saved_at)
    values(old.owner_user_id,old.revision,old.payload,old.updated_at) on conflict do nothing; end if;
  insert into public.app_account_sync_history(owner_user_id,revision,payload,saved_at)
    values(new.owner_user_id,new.revision,new.payload,new.updated_at) on conflict do nothing;
  delete from public.app_account_sync_history where owner_user_id=new.owner_user_id and saved_at < now() - interval '90 days';
  return new;
end; $$;
create or replace function public.app_teacher_backup_save_v1(p_payload jsonb,p_revision bigint,p_force boolean default false) returns jsonb
language plpgsql security definer set search_path=public,pg_temp as $$
declare actor uuid:=auth.uid(); rev bigint; d date:=(now() at time zone 'Africa/Cairo')::date; stamp timestamptz; clean jsonb; tombstones jsonb; tombstone_count integer:=0;
begin
  if actor is null or not exists(select 1 from public.app_users where user_id=actor and status='active' and role in ('owner','teacher')) then raise exception 'ACTIVE_TEACHER_REQUIRED'; end if;
  if p_payload is null or jsonb_typeof(p_payload) is distinct from 'object' or p_payload->>'accountUserId' is distinct from actor::text or octet_length(p_payload::text)>20000000 then raise exception 'INVALID_BACKUP'; end if;
  if jsonb_typeof(p_payload->'students') is distinct from 'array' or jsonb_typeof(p_payload->'sessions') is distinct from 'array' or jsonb_typeof(p_payload->'tasks') is distinct from 'array' or jsonb_typeof(p_payload->'settings') is distinct from 'object' then raise exception 'INVALID_BACKUP_COLLECTIONS'; end if;
  tombstones:=p_payload->'settings'->'syncTombstones';
  if jsonb_typeof(tombstones)='object' then
    tombstone_count:=
      case when jsonb_typeof(tombstones->'students')='object' then (select count(*)::integer from jsonb_object_keys(tombstones->'students')) else 0 end+
      case when jsonb_typeof(tombstones->'sessions')='object' then (select count(*)::integer from jsonb_object_keys(tombstones->'sessions')) else 0 end+
      case when jsonb_typeof(tombstones->'tasks')='object' then (select count(*)::integer from jsonb_object_keys(tombstones->'tasks')) else 0 end;
  end if;
  if jsonb_array_length(p_payload->'students')+jsonb_array_length(p_payload->'sessions')+jsonb_array_length(p_payload->'tasks')=0
    and tombstone_count=0 then raise exception 'EMPTY_BACKUP_BLOCKED'; end if;
  select revision into rev from public.account_sync where owner_user_id=actor for update;
  if not found or p_revision is distinct from rev then raise exception 'BACKUP_REVISION_CONFLICT'; end if;
  select saved_at into stamp from public.app_teacher_recovery_backups where teacher_user_id=actor and backup_day=d and (not coalesce(p_force,false) or revision=rev) order by saved_at desc limit 1;
  if found then return jsonb_build_object('ok',true,'saved_at',stamp,'existing',true); end if;
  clean:=public.app_backup_scrub_v1(jsonb_build_object('meta',p_payload->'meta','accountUserId',actor,'students',p_payload->'students','sessions',p_payload->'sessions','tasks',p_payload->'tasks','settings',p_payload->'settings'));
  insert into public.app_teacher_recovery_backups(teacher_user_id,revision,backup_day,payload) values(actor,rev,d,clean) returning saved_at into stamp;
  delete from public.app_teacher_recovery_backups where teacher_user_id=actor and saved_at < now() - interval '90 days';
  return jsonb_build_object('ok',true,'saved_at',stamp);
end; $$;
create or replace function public.app_teacher_roster_publish_safe_v1(p_students jsonb,p_batch uuid,p_deleted_refs text[])
returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$
declare v_actor uuid:=auth.uid(); v_row jsonb; v_count integer; v_ref text; v_name text;
  v_deleted_refs text[]:=coalesce(p_deleted_refs,array[]::text[]); v_deleted_count integer:=0;
begin
  if v_actor is null or not exists(select 1 from public.app_users where user_id=v_actor and status='active' and role in ('owner','teacher'))
    then raise exception 'ACTIVE_TEACHER_REQUIRED'; end if;
  if p_batch is null or p_students is null or jsonb_typeof(p_students)<>'array' or octet_length(p_students::text)>180000
    then raise exception 'INVALID_ROSTER'; end if;
  v_count:=jsonb_array_length(p_students);
  if array_position(v_deleted_refs,null) is not null then raise exception 'INVALID_DELETION_REFS'; end if;
  if v_count=0 and cardinality(v_deleted_refs)=0 then raise exception 'EMPTY_ROSTER_BLOCKED'; end if;
  if v_count>500 or cardinality(v_deleted_refs)>500 then raise exception 'ROSTER_TOO_LARGE'; end if;
  if (select count(distinct value->>'ref') from jsonb_array_elements(p_students))<>v_count then raise exception 'DUPLICATE_ROSTER'; end if;
  if (select count(distinct d) from unnest(v_deleted_refs) as x(d))<>cardinality(v_deleted_refs) then raise exception 'DUPLICATE_DELETION_REFS'; end if;
  if exists(select 1 from unnest(v_deleted_refs) as x(d) where d !~ '^[0-9a-f]{64}$') then raise exception 'INVALID_DELETION_REFS'; end if;
  if exists(select 1 from jsonb_array_elements(p_students) e where e->>'ref'=any(v_deleted_refs)) then raise exception 'CONFLICTING_ROSTER_OPERATION'; end if;
  perform pg_advisory_xact_lock(hashtextextended('imam-roster:'||v_actor::text,0));
  if exists(select 1 from public.app_teacher_supervision_roster r
    join public.app_teacher_supervision_roster_state st on st.teacher_user_id=r.teacher_user_id and st.batch_id=r.batch_id
    where r.teacher_user_id=v_actor
      and not exists(select 1 from jsonb_array_elements(p_students) e where e->>'ref'=r.student_ref)
      and not (r.student_ref=any(v_deleted_refs))
  ) then raise exception 'PARTIAL_ROSTER_BLOCKED'; end if;
  for v_row in select value from jsonb_array_elements(p_students) loop
    v_ref:=v_row->>'ref'; v_name:=btrim(coalesce(v_row->>'name',''));
    if v_ref is null or v_ref !~ '^[0-9a-f]{64}$' or char_length(v_name) not between 1 and 120
      or char_length(coalesce(v_row->>'group',''))>100 or char_length(coalesce(v_row->>'level',''))>80
      or coalesce(v_row->>'present','0') !~ '^[0-9]{1,5}$' or coalesce(v_row->>'absent','0') !~ '^[0-9]{1,5}$'
      then raise exception 'INVALID_ROSTER_STUDENT'; end if;
    insert into public.app_teacher_supervision_roster(teacher_user_id,student_ref,student_name,group_name,level_name,present_count,absent_count,batch_id)
    values(v_actor,v_ref,v_name,coalesce(v_row->>'group',''),coalesce(v_row->>'level',''),
      coalesce(v_row->>'present','0')::integer,coalesce(v_row->>'absent','0')::integer,p_batch)
    on conflict(teacher_user_id,student_ref) do update set student_name=excluded.student_name,group_name=excluded.group_name,
      level_name=excluded.level_name,present_count=excluded.present_count,absent_count=excluded.absent_count,batch_id=excluded.batch_id,updated_at=now();
  end loop;
  delete from public.app_teacher_supervision_roster where teacher_user_id=v_actor and student_ref=any(v_deleted_refs);
  get diagnostics v_deleted_count = row_count;
  insert into public.app_teacher_supervision_roster_state(teacher_user_id,batch_id)
  values(v_actor,p_batch) on conflict(teacher_user_id) do update set batch_id=excluded.batch_id,synced_at=now();
  return jsonb_build_object('ok',true,'count',v_count,'deleted',v_deleted_count);
end;
$$;
revoke all on function public.app_teacher_backup_save_v1(jsonb,bigint,boolean) from public,anon,authenticated;
grant execute on function public.app_teacher_backup_save_v1(jsonb,bigint,boolean) to authenticated;
revoke all on function public.app_teacher_roster_publish_safe_v1(jsonb,uuid,text[]) from public,anon;
grant execute on function public.app_teacher_roster_publish_safe_v1(jsonb,uuid,text[]) to authenticated;
commit;
