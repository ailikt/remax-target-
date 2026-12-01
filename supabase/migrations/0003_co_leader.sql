-- Bir takımda birden fazla (ortak) lider
alter table public.participations add column if not exists co_leader boolean not null default false;
