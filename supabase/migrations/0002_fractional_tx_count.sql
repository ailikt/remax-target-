-- Paylaşımlı işlemler için ondalık işlem sayısı (ör. 0,5 / 1,5)
alter table public.revenue_totals alter column completed_count type numeric(8,2);
