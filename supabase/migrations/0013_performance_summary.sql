-- Yıllık performans: MyRE/MAX danışman performans raporu (yıl başına son yükleme)
create table if not exists public.performance_summaries (
  id uuid primary key default gen_random_uuid(),
  year text not null,
  as_of date not null,
  name text not null,
  consultant_id uuid references public.consultants(id) on delete set null,
  role text, office_join date, office_left date,
  sale_revenue numeric not null default 0, rent_revenue numeric not null default 0, total_revenue numeric not null default 0,
  deal_count numeric not null default 0,
  listed_sale integer not null default 0, listed_rent integer not null default 0, listed_total integer not null default 0,
  sold integer not null default 0, rented integer not null default 0, closed_total integer not null default 0,
  report_count integer not null default 0, review_count integer not null default 0,
  created_by text not null,
  created_at timestamptz not null default now()
);
create index if not exists performance_summaries_year_idx on public.performance_summaries(year);
alter table public.performance_summaries enable row level security;
drop policy if exists admin_all on public.performance_summaries;
create policy admin_all on public.performance_summaries for all to authenticated using (public.is_admin()) with check (public.is_admin());
grant all on public.performance_summaries to service_role;
