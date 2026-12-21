-- D1: قاعدة مزامنة مقرأة الإمام + العدّاد
create table if not exists codes (
  code_hash    text primary key,
  created_at   text not null default (datetime('now')),
  last_seen_at text
);

create table if not exists sync_items (
  code_hash  text not null,
  kind       text not null check (kind in ('wird','hifz','khatma','marks','settings')),
  payload    text not null,
  rev        integer not null default 1,
  updated_at text not null default (datetime('now')),
  primary key (code_hash, kind)
);

create table if not exists stats (
  id         integer primary key autoincrement,
  kind       text not null check (kind in ('visit','page_open','listen','hifz')),
  page       integer,
  created_at text not null default (datetime('now'))
);

create table if not exists attempts (
  id         integer primary key autoincrement,
  ip_hash    text,
  created_at text not null default (datetime('now'))
);

create index if not exists stats_created_idx on stats (created_at);
create index if not exists attempts_created_idx on attempts (created_at);
