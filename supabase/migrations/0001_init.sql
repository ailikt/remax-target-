-- İlan raporları: danışmanın ilanları, ilan faaliyetleri ve mal sahibine gönderilen haftalık raporlar
create table if not exists public.listings (
  id uuid primary key default gen_random_uuid(),
  consultant_id uuid not null references public.consultants(id) on delete cascade,
  title text not null,
  portfolio_no text,
  kind text not null default 'sale' check (kind in ('sale','rent')),
  district text,
  price numeric,
  owner_name text,
  owner_phone text,
  auth_start date,
  auth_end date,
  status text not null default 'active' check (status in ('active','closed','passive')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists listings_consultant_idx on public.listings(consultant_id);

create table if not exists public.listing_activities (
  id uuid primary key default gen_random_uuid(),
  listing_id uuid not null references public.listings(id) on delete cascade,
  kind text not null,
  activity_date date not null,
  quantity numeric,
  amount numeric,
  offer_status text,
  note text,
  created_by text not null,
  created_at timestamptz not null default now()
);
create index if not exists listing_activities_listing_idx on public.listing_activities(listing_id);

create table if not exists public.listing_reports (
  id uuid primary key default gen_random_uuid(),
  listing_id uuid not null references public.listings(id) on delete cascade,
  token text not null unique,
  period_start date not null,
  period_end date not null,
  summary_note text,
  next_plan text,
  expires_at timestamptz not null,
  view_count integer not null default 0,
  last_viewed_at timestamptz,
  created_by text not null,
  created_at timestamptz not null default now()
);
create index if not exists listing_reports_listing_idx on public.listing_reports(listing_id);

-- Uygulama sunucu tarafında (service role) erişir; doğrudan erişim yalnızca yöneticiye
alter table public.listings enable row level security;
alter table public.listing_activities enable row level security;
alter table public.listing_reports enable row level security;
drop policy if exists admin_all on public.listings;
drop policy if exists admin_all on public.listing_activities;
drop policy if exists admin_all on public.listing_reports;
create policy admin_all on public.listings for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy admin_all on public.listing_activities for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy admin_all on public.listing_reports for all to authenticated using (public.is_admin()) with check (public.is_admin());
grant all on public.listings, public.listing_activities, public.listing_reports to service_role;
-- Portföy raporu: portal sayaçları, çoklu ilanlı rapor, danışman yetki belgesi no
create table if not exists public.listing_stats (
  id uuid primary key default gen_random_uuid(),
  listing_id uuid not null references public.listings(id) on delete cascade,
  as_of date not null,
  platform text not null,
  ref text,
  views integer,
  favorites integer,
  messages integer,
  note text,
  created_by text not null,
  created_at timestamptz not null default now()
);
create index if not exists listing_stats_listing_idx on public.listing_stats(listing_id, as_of);
alter table public.listing_stats enable row level security;
drop policy if exists admin_all on public.listing_stats;
create policy admin_all on public.listing_stats for all to authenticated using (public.is_admin()) with check (public.is_admin());
grant all on public.listing_stats to service_role;
alter table public.listing_reports add column if not exists listing_ids jsonb;
alter table public.consultants add column if not exists license_no text;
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
