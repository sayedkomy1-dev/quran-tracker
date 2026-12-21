-- D1: طلبات الدعاء — مصحف الإمام
create table if not exists dua_requests (
  id          integer primary key autoincrement,
  name        text not null,
  body        text not null,
  status      text not null default 'pending' check (status in ('pending','approved','rejected','hidden')),
  day         text,
  duaa_count  integer not null default 0,
  device_hash text,
  created_at  text not null default (datetime('now')),
  approved_at text
);

create index if not exists dua_requests_status_day_idx on dua_requests (status, day);
create index if not exists dua_requests_created_idx on dua_requests (created_at);

create table if not exists dua_votes (
  request_id  integer not null,
  device_hash text not null,
  created_at  text not null default (datetime('now')),
  primary key (request_id, device_hash)
);

create table if not exists dua_settings (
  key   text primary key,
  value text not null
);

create table if not exists dua_rate (
  id         integer primary key autoincrement,
  bucket     text not null,
  created_at text not null default (datetime('now'))
);
create index if not exists dua_rate_bucket_idx on dua_rate (bucket, created_at);

create table if not exists dua_login (
  id         integer primary key autoincrement,
  bucket     text not null,
  created_at text not null default (datetime('now'))
);
create index if not exists dua_login_bucket_idx on dua_login (bucket, created_at);

insert or ignore into dua_settings (key, value) values ('enabled', '1');
