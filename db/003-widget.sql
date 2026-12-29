create table widget_keys (who text primary key, hash text not null unique, made_at timestamptz not null default now());
