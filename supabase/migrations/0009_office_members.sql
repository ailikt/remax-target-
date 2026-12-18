-- Ofis ekibi (yarışma dışı çalışanlar; yalnızca kutlamalar)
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
alter table public.office_members enable row level security;
drop policy if exists admin_all on public.office_members;
create policy admin_all on public.office_members for all to authenticated using (public.is_admin()) with check (public.is_admin());
grant all on public.office_members to service_role;
