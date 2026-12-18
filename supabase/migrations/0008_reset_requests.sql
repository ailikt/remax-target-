-- "Şifremi unuttum" talepleri (e-posta gerektirmez; yönetim geçici şifre verir)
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
alter table public.reset_requests enable row level security;
drop policy if exists admin_all on public.reset_requests;
create policy admin_all on public.reset_requests for all to authenticated using (public.is_admin()) with check (public.is_admin());
grant all on public.reset_requests to service_role;
