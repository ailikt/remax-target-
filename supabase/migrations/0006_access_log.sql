create table if not exists public.access_log (
  id uuid primary key default gen_random_uuid(),
  user_id text not null,
  user_name text not null,
  role text not null,
  event text not null check (event in ('login','view')),
  path text,
  at timestamptz not null default now()
);
create index if not exists access_log_at_idx on public.access_log (at desc);
create index if not exists access_log_user_idx on public.access_log (user_id, at desc);
alter table public.access_log enable row level security;
drop policy if exists admin_all on public.access_log;
create policy admin_all on public.access_log for all to authenticated using (public.is_admin()) with check (public.is_admin());
grant all on public.access_log to service_role;
