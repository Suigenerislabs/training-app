create table version (v bigint not null);
insert into version values (1);
create table people (who text primary key, profile jsonb not null default '{}', found jsonb, garmin text not null default 'none', watch text not null default 'none', checked_at timestamptz);
create table things (
  id uuid primary key, who text not null, kind text not null, day date not null, data jsonb not null default '{}', gone boolean not null default false,
  changed_at timestamptz not null default now()
);
create index things_who_day on things (who, day) where not gone;
create table acts (id text primary key, who text not null, day date not null, data jsonb not null);
create index acts_who_day on acts (who, day);
create table mornings (who text not null, day date not null, data jsonb not null, primary key (who, day));
create table watch_sent (session uuid primary key, who text not null, day date not null, hash text not null, sent_at timestamptz not null default now());
create table phones (endpoint text primary key, user_id text not null, who text not null, keys jsonb not null);
create table app_keys (name text primary key, value text not null);
create table sent (key text primary key, at timestamptz not null default now());
create table ai_use (who text not null, day date not null, what text not null, n int not null default 0, primary key (who, day, what));
