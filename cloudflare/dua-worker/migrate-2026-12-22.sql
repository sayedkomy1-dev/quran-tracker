-- إضافة: متابعة طلب صاحبه (key_hash) والإبلاغات (dua_reports)
alter table dua_requests add column key_hash text;
create table if not exists dua_reports (
  request_id  integer not null,
  device_hash text not null,
  created_at  text not null default (datetime('now')),
  primary key (request_id, device_hash)
);
create index if not exists dua_reports_request_idx on dua_reports (request_id);
