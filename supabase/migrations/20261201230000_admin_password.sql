-- The admin password, once afkxn changes it in /admin: a scrypt hash, never the password
-- itself. Until this row exists, ADMIN_PASSWORD is the password. Delete the row to go
-- back to ADMIN_PASSWORD (for example if the new one is forgotten).
-- Read and written only by the site's server with the service role key, so RLS is on with no policies.

create table if not exists public.admin_auth (
  id boolean primary key default true check (id),
  password_hash text not null,
  updated_at timestamptz not null default now()
);

alter table public.admin_auth enable row level security;
