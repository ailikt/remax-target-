-- Doğum günü / ofis yıldönümü, portföy takibi, yapay zekâ asistanı kullanım kaydı
alter table public.consultants add column if not exists birth_date date;
alter table public.consultants add column if not exists join_date date;

create table if not exists public.portfolio_counts (
  id uuid primary key default gen_random_uuid(),
  competition_id uuid not null references public.competitions(id) on delete cascade,
  consultant_id uuid not null references public.consultants(id) on delete cascade,
  as_of_date date not null,
  active_listings int not null check (active_listings >= 0),
  new_listings int not null check (new_listings >= 0),
  source text not null check (source in ('manual','import')),
  created_by text not null,
  created_at timestamptz not null default now()
);
create index if not exists portfolio_counts_idx on public.portfolio_counts (competition_id, consultant_id, as_of_date desc);
alter table public.portfolio_counts enable row level security;
drop policy if exists admin_all on public.portfolio_counts;
create policy admin_all on public.portfolio_counts for all to authenticated using (public.is_admin()) with check (public.is_admin());
grant all on public.portfolio_counts to service_role;

alter table public.access_log drop constraint if exists access_log_event_check;
alter table public.access_log add constraint access_log_event_check check (event in ('login','view','ai'));
