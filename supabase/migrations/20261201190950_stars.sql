-- Visitors' stars. Applied with `supabase db push`.
-- The site reads and writes this table only from its server (src/lib/star-store.ts) with
-- the service role key, so RLS is on with no policies: nobody can touch it from a browser.

create table if not exists public.stars (
  id uuid primary key default gen_random_uuid(),
  name text not null default '' check (char_length(name) <= 24),
  message text not null check (char_length(message) between 1 and 140),
  color text not null check (color in ('butter', 'peach', 'sky', 'mint', 'lilac', 'cloud')),
  shape text not null check (shape in ('star', 'sparkle', 'burst', 'moon')),
  face text not null check (face in ('smile', 'sleepy', 'wink', 'none')),
  x real not null check (x between 0 and 1),
  y real not null check (y between 0 and 1),
  -- Tick this in the table editor to take a star down without deleting it.
  hidden boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists stars_newest on public.stars (created_at desc) where not hidden;

alter table public.stars enable row level security;
