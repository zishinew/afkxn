-- Who afkxn made each beat with, and notes about it (how it was made, detune amounts, anything).
-- The limits match src/data/beats.ts. Applied with `supabase db push --remote`.

alter table public.beats
  add column if not exists collaborators text[] not null default '{}' check (cardinality(collaborators) <= 6),
  add column if not exists notes text check (char_length(notes) <= 500);
