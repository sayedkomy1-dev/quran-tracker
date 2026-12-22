-- مزامنة مصحف الإمام — D1 (خطة مجانية) — النسخة ٢
-- البيانات تُخزَّن عادية (غير مشفَّرة) بناءً على طلب صاحب الموقع، وله مسار إداري محمي.
create table if not exists counter (id integer primary key check (id = 1), v integer not null default 0);
insert or ignore into counter (id, v) values (1, 0);

create table if not exists users (
  id          integer primary key autoincrement,
  code_hash   text not null unique,
  created_at  text not null default (datetime('now')),
  last_seen   text,
  bytes_used  integer not null default 0,
  items_count integer not null default 0
);

create table if not exists items (
  user_id       integer not null,
  kind          text not null,
  item_id       text not null,
  rev           integer not null,
  deleted       integer not null default 0,
  payload       text,
  payload_bytes integer not null default 0,
  seq           integer not null,
  updated_at    text not null,
  primary key (user_id, kind, item_id)
);
create index if not exists items_user_seq_idx on items (user_id, seq);

create table if not exists rate (
  id         integer primary key autoincrement,
  bucket     text not null,
  created_at text not null default (datetime('now'))
);
create index if not exists rate_bucket_idx on rate (bucket, created_at);

create table if not exists challenges (
  id         integer primary key autoincrement,
  join_code  text not null unique,
  name       text not null,
  owner_id   integer not null,
  visibility text not null default 'members',
  created_at text not null default (datetime('now'))
);

create table if not exists challenge_members (
  challenge_id integer not null,
  user_id      integer not null,
  nickname     text not null,
  joined_at    text not null default (datetime('now')),
  primary key (challenge_id, user_id)
);

create table if not exists challenge_days (
  challenge_id integer not null,
  user_id      integer not null,
  day          text not null,
  pages        integer not null default 0,
  updated_at   text not null default (datetime('now')),
  primary key (challenge_id, user_id, day)
);
