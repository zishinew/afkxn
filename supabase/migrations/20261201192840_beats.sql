-- Beats afkxn uploads from /admin. Applied with `supabase db push --remote`.
-- Like stars, the table is only read and written by the site's server with the service role
-- key (src/lib/beats.ts), so RLS is on with no policies.

create table if not exists public.beats (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(title) between 1 and 60),
  -- Paths inside the `beats` storage bucket; the site turns them into public URLs.
  audio_path text not null,
  cover_path text,
  bpm smallint check (bpm between 40 and 300),
  key text check (char_length(key) <= 20),
  duration_seconds smallint check (duration_seconds between 1 and 1200),
  tags text[] not null default '{}' check (cardinality(tags) <= 4),
  -- Untick to hide a beat from the site without deleting it.
  published boolean not null default true,
  created_at timestamptz not null default now()
);

create index if not exists beats_newest on public.beats (created_at desc) where published;

alter table public.beats enable row level security;

-- Audio and cover art. Public, so the site can play and show them by URL, but only the
-- server can hand out upload links. The size and type limits match src/data/beats.ts.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'beats', 'beats', true, 52428800,
  array['audio/mpeg', 'audio/mp3', 'audio/wav', 'audio/x-wav', 'audio/wave', 'audio/vnd.wave', 'audio/mp4', 'audio/x-m4a', 'audio/aac', 'audio/ogg', 'image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;
