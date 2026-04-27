-- ── concepts: wiki entries / nodes in the knowledge graph ────────────────────
create table if not exists concepts (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null,

  name        text not null,
  aliases     jsonb not null default '[]',
  description text,                          -- LLM-synthesized wiki paragraph
  category    text,                          -- e.g. Tech / Product / Concept

  note_count  int not null default 0,        -- denormalized for sorting

  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),

  unique (user_id, name)
);

create index if not exists concepts_user on concepts (user_id, updated_at desc);
create index if not exists concepts_user_count on concepts (user_id, note_count desc);

-- Full-text search across name + aliases + description
alter table concepts add column if not exists fts tsvector
  generated always as (
    to_tsvector('simple',
      coalesce(name, '') || ' ' ||
      coalesce(aliases::text, '') || ' ' ||
      coalesce(description, '')
    )
  ) stored;
create index if not exists concepts_fts on concepts using gin(fts);


-- ── note_concepts: many-to-many between notes and concepts ────────────────────
create table if not exists note_concepts (
  note_id     uuid not null references notes(id) on delete cascade,
  concept_id  uuid not null references concepts(id) on delete cascade,
  relevance   real not null default 0.5,
  created_at  timestamptz not null default now(),

  primary key (note_id, concept_id)
);

create index if not exists note_concepts_concept on note_concepts (concept_id);
create index if not exists note_concepts_note    on note_concepts (note_id);


-- ── concept_links: edges in the concept graph ────────────────────────────────
create table if not exists concept_links (
  from_id     uuid not null references concepts(id) on delete cascade,
  to_id       uuid not null references concepts(id) on delete cascade,
  relation    text not null default 'related-to',
                check (relation in ('related-to', 'part-of', 'prerequisite', 'contrasts-with')),
  description text,
  created_at  timestamptz not null default now(),

  primary key (from_id, to_id, relation),
  check (from_id <> to_id)
);

create index if not exists concept_links_from on concept_links (from_id);
create index if not exists concept_links_to   on concept_links (to_id);


-- ── trigger: keep concepts.note_count in sync ────────────────────────────────
create or replace function update_concept_note_count() returns trigger as $$
begin
  if (TG_OP = 'INSERT') then
    update concepts set note_count = note_count + 1, updated_at = now()
      where id = NEW.concept_id;
    return NEW;
  elsif (TG_OP = 'DELETE') then
    update concepts set note_count = greatest(note_count - 1, 0), updated_at = now()
      where id = OLD.concept_id;
    return OLD;
  end if;
  return null;
end;
$$ language plpgsql;

drop trigger if exists trg_note_concepts_count on note_concepts;
create trigger trg_note_concepts_count
  after insert or delete on note_concepts
  for each row execute function update_concept_note_count();
