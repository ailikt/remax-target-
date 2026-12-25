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
