-- Yıllık danışman performansı (yarışmadan bağımsız, MyRE/MAX işlem dökümünden)
create table if not exists public.performance_deals (
  id uuid primary key default gen_random_uuid(),
  consultant_id uuid not null references public.consultants(id) on delete cascade,
  external_ref text not null unique,
  deal_date date not null,
  amount numeric not null,
  share numeric not null default 1,
  deal_type text,
  portfolio_no text,
  status text not null default 'approved' check (status in ('approved','pending','cancelled')),
  partners text,
  created_by text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists performance_deals_date_idx on public.performance_deals(deal_date);
create index if not exists performance_deals_consultant_idx on public.performance_deals(consultant_id);
alter table public.performance_deals enable row level security;
drop policy if exists admin_all on public.performance_deals;
create policy admin_all on public.performance_deals for all to authenticated using (public.is_admin()) with check (public.is_admin());
grant all on public.performance_deals to service_role;
