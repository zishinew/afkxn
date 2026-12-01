-- What afkxn changes from /admin besides beats: the page's text and links, and the track
-- that plays on entry. One row only. Applied with `supabase db push --remote`.
-- Read and written only by the site's server with the service role key, so RLS is on with no policies.

create table if not exists public.site_settings (
  id boolean primary key default true check (id),
  -- Name, about text, links and button labels (checked by parseSiteContent in
  -- src/data/site.ts). Anything missing falls back to what's written there.
  content jsonb not null default '{}'::jsonb,
  -- The track that loops once a visitor clicks in: a file in the `beats` bucket, or null
  -- for the one built into the site (public/media).
  entry_music_path text,
  entry_music_title text check (char_length(entry_music_title) <= 60),
  updated_at timestamptz not null default now()
);

insert into public.site_settings (id) values (true) on conflict (id) do nothing;

alter table public.site_settings enable row level security;
