-- Full-text search column on notes
alter table notes add column if not exists fts tsvector
  generated always as (
    to_tsvector('english',
      coalesce(title, '') || ' ' ||
      coalesce(summary, '') || ' ' ||
      coalesce(full_text, '')
    )
  ) stored;

create index if not exists notes_fts on notes using gin(fts);
