-- TARGET LEAGUE — Supabase şeması, güvenlik politikaları (RLS) ve depolama
-- Çalıştırma: Supabase SQL Editor'da veya `supabase db push` ile.

create extension if not exists pgcrypto;

-- ------------------------------------------------------------------ TABLOLAR
create table if not exists public.consultants (
  id uuid primary key default gen_random_uuid(),
  code text not null,
  full_name text not null,
  email text,
  phone text,
  photo_url text,
  birth_date date,
  join_date date,
  created_at timestamptz not null default now()
);
create unique index if not exists consultants_code_uq on public.consultants (upper(code));

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  role text not null check (role in ('admin','viewer','observer','consultant')),
  consultant_id uuid references public.consultants(id) on delete set null,
  display_name text not null
);
create unique index if not exists profiles_consultant_uq on public.profiles (consultant_id) where consultant_id is not null;

create table if not exists public.competitions (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text not null,
  start_date date not null,
  end_date date not null check (end_date >= start_date),
  status text not null default 'draft' check (status in ('draft','active','finalized')),
  rules jsonb not null,
  finalized_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists public.leagues (
  id uuid primary key default gen_random_uuid(),
  competition_id uuid not null references public.competitions(id) on delete cascade,
  code text not null,
  name text not null,
  min_revenue numeric(14,2) not null check (min_revenue >= 0),
  prize text not null,
  color text not null default 'gold',
  sort_order int not null default 1
);

create table if not exists public.teams (
  id uuid primary key default gen_random_uuid(),
  competition_id uuid not null references public.competitions(id) on delete cascade,
  name text not null,
  leader_consultant_id uuid references public.consultants(id) on delete set null
);
create unique index if not exists teams_name_uq on public.teams (competition_id, lower(name));

create table if not exists public.participations (
  id uuid primary key default gen_random_uuid(),
  competition_id uuid not null references public.competitions(id) on delete cascade,
  consultant_id uuid not null references public.consultants(id) on delete cascade,
  league_id uuid references public.leagues(id) on delete restrict,
  team_id uuid references public.teams(id) on delete set null,
  active_status text not null default 'active' check (active_status in ('active','passive')),
  active_verified boolean not null default false,
  active_document_url text,
  active_verified_by text,
  active_verified_at timestamptz,
  prize_eligible boolean not null default true,
  ineligible_reason text,
  co_leader boolean not null default false,
  unique (competition_id, consultant_id)
);

create table if not exists public.transactions (
  id uuid primary key default gen_random_uuid(),
  competition_id uuid not null references public.competitions(id) on delete cascade,
  consultant_id uuid not null references public.consultants(id) on delete restrict,
  external_ref text not null,
  transaction_date date not null,
  amount numeric(14,2) not null check (amount > 0),
  description text,
  status text not null check (status in ('completed','deposit','bank_entry','offer','pending','cancelled')),
  title_deed_transferred boolean not null default false,
  office_share_collected boolean not null default false,
  documents_verified boolean not null default false,
  verified_by text,
  verified_at timestamptz,
  voided boolean not null default false,
  void_reason text,
  source text not null default 'manual' check (source in ('manual','import')),
  import_batch_id uuid,
  created_by text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
-- Aynı işlem ikinci kez eklenemez (veritabanı seviyesinde garanti)
create unique index if not exists transactions_ref_uq on public.transactions (competition_id, upper(external_ref));
create index if not exists transactions_consultant_idx on public.transactions (competition_id, consultant_id);

create table if not exists public.revenue_totals (
  id uuid primary key default gen_random_uuid(),
  competition_id uuid not null references public.competitions(id) on delete cascade,
  consultant_id uuid not null references public.consultants(id) on delete restrict,
  verified_total numeric(14,2) not null check (verified_total >= 0),
  completed_count numeric(8,2) not null check (completed_count >= 0), -- paylaşımlı işlemler: 0,5 / 1,5
  approved_referrals int check (approved_referrals >= 0),
  as_of_date date not null,
  verified_confirmation boolean not null check (verified_confirmation = true), -- doğrulanmış ciro zorunlu
  source text not null check (source in ('manual','import')),
  import_batch_id uuid,
  note text,
  created_by text not null,
  created_at timestamptz not null default now(),
  superseded boolean not null default false
);

create table if not exists public.referrals (
  id uuid primary key default gen_random_uuid(),
  competition_id uuid not null references public.competitions(id) on delete cascade,
  referrer_consultant_id uuid not null references public.consultants(id) on delete restrict,
  recruit_name text not null,
  recruit_join_date date not null,
  status text not null default 'pending' check (status in ('pending','approved','rejected')),
  note text,
  reviewed_by text,
  reviewed_at timestamptz,
  created_by text not null,
  created_at timestamptz not null default now()
);

create table if not exists public.decisions (
  id uuid primary key default gen_random_uuid(),
  competition_id uuid not null references public.competitions(id) on delete cascade,
  category text not null,
  winner_id uuid not null,
  candidate_ids uuid[] not null,
  note text not null,
  decided_by text not null,
  decided_at timestamptz not null default now(),
  revoked boolean not null default false
);

create table if not exists public.ranking_snapshots (
  id uuid primary key default gen_random_uuid(),
  competition_id uuid not null references public.competitions(id) on delete cascade,
  label text not null,
  week_start date not null,
  published_at timestamptz not null default now(),
  published_by text not null,
  archived boolean not null default false,
  data jsonb not null
);

create table if not exists public.import_batches (
  id uuid primary key default gen_random_uuid(),
  competition_id uuid not null references public.competitions(id) on delete cascade,
  kind text not null check (kind in ('totals','transactions','consultants')),
  file_name text not null,
  file_hash text not null,
  status text not null check (status in ('preview','applied','cancelled')),
  preview jsonb,
  created_by text not null,
  created_at timestamptz not null default now(),
  applied_at timestamptz
);
-- Aynı dosya aynı türde ikinci kez uygulanamaz
create unique index if not exists import_batches_applied_uq on public.import_batches (competition_id, kind, file_hash) where status = 'applied';

create table if not exists public.audit_log (
  id uuid primary key default gen_random_uuid(),
  competition_id uuid references public.competitions(id) on delete set null,
  actor_id text not null,
  actor_name text not null,
  action text not null,
  entity text not null,
  entity_id text,
  before jsonb,
  after jsonb,
  at timestamptz not null default now()
);
create index if not exists audit_log_at_idx on public.audit_log (at desc);

create table if not exists public.access_log (
  id uuid primary key default gen_random_uuid(),
  user_id text not null,
  user_name text not null,
  role text not null,
  event text not null check (event in ('login','view','ai')),
  path text,
  at timestamptz not null default now()
);
create index if not exists access_log_at_idx on public.access_log (at desc);
create index if not exists access_log_user_idx on public.access_log (user_id, at desc);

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

create table if not exists public.reset_requests (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles(id) on delete cascade,
  login text not null,
  display_name text not null,
  status text not null check (status in ('pending','done')),
  created_at timestamptz not null default now(),
  handled_by text,
  handled_at timestamptz
);

create table if not exists public.office_members (
  id uuid primary key default gen_random_uuid(),
  full_name text not null,
  title text,
  photo_url text,
  birth_date date,
  join_date date,
  created_by text not null,
  created_at timestamptz not null default now()
);

create table if not exists public.app_meta (key text primary key, value bigint not null default 0);
insert into public.app_meta (key, value) values ('data_version', 1) on conflict do nothing;

-- Denetim kaydı değiştirilemez / silinemez
create or replace function public.audit_immutable() returns trigger language plpgsql as $$
begin raise exception 'Denetim kayıtları değiştirilemez'; end $$;
drop trigger if exists audit_no_update on public.audit_log;
create trigger audit_no_update before update or delete on public.audit_log for each row execute function public.audit_immutable();

-- Veri sürümü: ekranların otomatik yenilenmesi için
create or replace function public.bump_data_version() returns void language sql security definer set search_path = public as $$
  update public.app_meta set value = value + 1 where key = 'data_version';
$$;
revoke all on function public.bump_data_version() from public, anon, authenticated;

-- ------------------------------------------------------------------ YETKİ YARDIMCILARI
create or replace function public.is_admin() returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role = 'admin');
$$;
create or replace function public.my_consultant_id() returns uuid language sql stable security definer set search_path = public as $$
  select consultant_id from public.profiles where id = auth.uid();
$$;

-- ------------------------------------------------------------------ RLS
do $$
declare t text;
begin
  foreach t in array array['consultants','profiles','competitions','leagues','teams','participations','transactions','revenue_totals','referrals','decisions','ranking_snapshots','import_batches','audit_log','access_log','portfolio_counts','reset_requests','office_members','app_meta']
  loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists admin_all on public.%I', t);
    execute format('create policy admin_all on public.%I for all to authenticated using (public.is_admin()) with check (public.is_admin())', t);
  end loop;
end $$;

-- Danışmanlar: yalnızca OKUMA, yalnızca kendi verisi + yarışma genel bilgileri. Hiçbir yazma izni yok.
drop policy if exists read_competitions on public.competitions;
create policy read_competitions on public.competitions for select to authenticated using (status <> 'draft');
drop policy if exists read_leagues on public.leagues;
create policy read_leagues on public.leagues for select to authenticated using (true);
drop policy if exists read_teams on public.teams;
create policy read_teams on public.teams for select to authenticated using (true);
drop policy if exists read_snapshots on public.ranking_snapshots;
create policy read_snapshots on public.ranking_snapshots for select to authenticated using (true);
drop policy if exists own_profile on public.profiles;
create policy own_profile on public.profiles for select to authenticated using (id = auth.uid());
drop policy if exists own_consultant on public.consultants;
create policy own_consultant on public.consultants for select to authenticated using (id = public.my_consultant_id());
drop policy if exists own_participation on public.participations;
create policy own_participation on public.participations for select to authenticated using (consultant_id = public.my_consultant_id());
drop policy if exists own_transactions on public.transactions;
create policy own_transactions on public.transactions for select to authenticated using (consultant_id = public.my_consultant_id());
drop policy if exists own_totals on public.revenue_totals;
create policy own_totals on public.revenue_totals for select to authenticated using (consultant_id = public.my_consultant_id());
drop policy if exists own_referrals on public.referrals;
create policy own_referrals on public.referrals for select to authenticated using (referrer_consultant_id = public.my_consultant_id());
drop policy if exists read_meta on public.app_meta;
create policy read_meta on public.app_meta for select to authenticated using (true);

-- anon rolüne hiçbir tablo erişimi verilmez (RLS + politika yok = erişim yok)

-- ------------------------------------------------------------------ API ERİŞİM YETKİLERİ
-- (Supabase'in "Grant API access" ayarından bağımsız olarak açıkça verilir; satır erişimini RLS sınırlar)
grant usage on schema public to anon, authenticated, service_role;
grant all on all tables in schema public to service_role;
grant select, insert, update, delete on all tables in schema public to authenticated;
revoke all on all tables in schema public from anon;
grant execute on function public.is_admin() to authenticated, service_role;
grant execute on function public.my_consultant_id() to authenticated, service_role;
grant execute on function public.bump_data_version() to service_role;

-- ------------------------------------------------------------------ DEPOLAMA
insert into storage.buckets (id, name, public) values ('avatars', 'avatars', false) on conflict do nothing;
insert into storage.buckets (id, name, public) values ('documents', 'documents', false) on conflict do nothing;
drop policy if exists avatars_read on storage.objects;
create policy avatars_read on storage.objects for select to authenticated using (bucket_id = 'avatars');
drop policy if exists storage_admin on storage.objects;
create policy storage_admin on storage.objects for all to authenticated using (bucket_id in ('avatars','documents') and public.is_admin()) with check (bucket_id in ('avatars','documents') and public.is_admin());
