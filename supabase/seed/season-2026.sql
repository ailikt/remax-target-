-- GERÇEK SEZON KURULUMU — Şampiyonlar Sezonu 2026–2027 (danışman verisi içermez)
with c as (
  insert into public.competitions (name, slug, start_date, end_date, status, rules)
  select 'Şampiyonlar Sezonu 2026–2027', 'sampiyonlar-sezonu-2026-2027', '2026-11-01', '2027-01-31', 'active', '{
    "officeChampion": {"minRevenue": 2500000, "prize": "iPhone 18 Pro Max"},
    "team": {"minRevenue": 5000000, "minActiveMembers": 5, "minTransactingRatio": 0.6, "includeLeader": true, "prize": "Türkiye''de her şey dahil otel konaklaması"},
    "referral": {"minRecruits": 4, "prize": "Kendisi ve bir misafiri için Türkiye içi seyahat"},
    "officeChampionExcludedFromLeague": true,
    "officialTerms": [
      "Yarışma dönemi 1 Kasım 2026 – 31 Ocak 2027 tarihleri arasıdır.",
      "Danışmanın 1 Kasım 2026 tarihindeki resmi ligi yarışma boyunca sabit kalır.",
      "Ciroya yalnızca yarışma döneminde tamamlanmış, tapu devri gerçekleşmiş, ofis payı tahsil edilmiş ve belgelerle doğrulanmış işlemler dahil edilir.",
      "Kapora, banka girişi, teklif ve tamamlanmamış işlemler ciroya dahil edilmez.",
      "Ofis Ciro Şampiyonu: minimum 2.500.000 TL ciro ve ofis birinciliği. Ödül: iPhone 18 Pro Max.",
      "Ofis Ciro Şampiyonu lig ödülü alamaz; lig ödülü minimum ciroyu sağlayan sıradaki en yüksek cirolu uygun danışmana verilir.",
      "Gladyatör Lig minimum 2.000.000 TL, Kırmızı Lig minimum 1.500.000 TL, Mavi Lig minimum 1.000.000 TL ciro şartı arar.",
      "Her ligde minimum ciro koşulunu sağlayan ve ödüle uygun en yüksek cirolu bir danışman yurt dışı tatil kazanır.",
      "Minimum ciro koşulu sağlanmadığında ödül verilmez.",
      "Takım Şampiyonu: minimum 5.000.000 TL takım cirosu ve takım birinciliği. Ödül: Türkiye''de her şey dahil otel konaklaması.",
      "Takımda lider dahil en az 5 aktif danışman bulunmalıdır; aktiflik belge ve yönetim onayıyla doğrulanır.",
      "Aktif takım üyelerinin en az %60''ı işlem yapmış olmalıdır (gerekli üye sayısı yukarı yuvarlanır).",
      "Takım ödülüne lider ve aktif üyeler dahildir; aktif olmayan üyeler hariç tutulur.",
      "Referans Ödülü: yarışma döneminde en az 4 yeni danışman kazandıran her danışmana kendisi ve bir misafiri için Türkiye içi seyahat.",
      "Resmi şartlarda açıklanmayan durumlarda (ör. eşit ciro) karar yönetime aittir."
    ]}'::jsonb
  where not exists (select 1 from public.competitions where slug = 'sampiyonlar-sezonu-2026-2027')
  returning id
)
insert into public.leagues (competition_id, code, name, min_revenue, prize, color, sort_order)
select c.id, l.code, l.name, l.min, 'Yurt dışı tatil', l.color, l.ord from c,
  (values ('GLADYATOR','Gladyatör Lig',2000000,'gold',1), ('KIRMIZI','Kırmızı Lig',1500000,'crimson',2), ('MAVI','Mavi Lig',1000000,'royal',3)) as l(code,name,min,color,ord);
