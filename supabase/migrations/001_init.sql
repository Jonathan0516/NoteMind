create table if not exists notes (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null,

  title         text,
  source        text not null default 'youtube',
  url           text not null,
  content_type  text not null default 'video',

  summary       text,
  key_points    jsonb not null default '[]',
  full_text     text,

  category      text,
  tags          jsonb not null default '[]',

  status        text not null default 'processing'
                  check (status in ('processing', 'done', 'failed')),
  error_message text,

  created_at    timestamptz not null default now()
);

create index if not exists notes_user_created on notes (user_id, created_at desc);
create index if not exists notes_user_category on notes (user_id, category);
create index if not exists notes_user_status   on notes (user_id, status);
