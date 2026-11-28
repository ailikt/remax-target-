import type { CompetitionRules } from "./types";

export const SEASON_2026_RULES: CompetitionRules = {
  officeChampion: { minRevenue: 2_500_000, prize: "iPhone 18 Pro Max" },
  team: {
    minRevenue: 5_000_000,
    minActiveMembers: 5,
    minTransactingRatio: 0.6,
    includeLeader: true,
    prize: "Türkiye'de her şey dahil otel konaklaması",
  },
  referral: { minRecruits: 4, prize: "Kendisi ve bir misafiri için Türkiye içi seyahat" },
  officeChampionExcludedFromLeague: true,
  officialTerms: [
    "Yarışma dönemi 1 Kasım 2026 – 31 Ocak 2027 tarihleri arasıdır.",
    "Danışmanın 1 Kasım 2026 tarihindeki resmi ligi yarışma boyunca sabit kalır.",
    "Ciroya yalnızca yarışma döneminde tamamlanmış, tapu devri gerçekleşmiş, ofis payı tahsil edilmiş ve belgelerle doğrulanmış işlemler dahil edilir.",
    "Kapora, banka girişi, teklif ve tamamlanmamış işlemler ciroya dahil edilmez.",
    "Ofis Ciro Şampiyonu: minimum 2.500.000 TL ciro ve ofis birinciliği. Ödül: iPhone 18 Pro Max.",
    "Ofis Ciro Şampiyonu lig ödülü alamaz; lig ödülü minimum ciroyu sağlayan sıradaki en yüksek cirolu uygun danışmana verilir.",
    "Gladyatör Lig minimum 2.000.000 TL, Kırmızı Lig minimum 1.500.000 TL, Mavi Lig minimum 1.000.000 TL ciro şartı arar.",
    "Her ligde minimum ciro koşulunu sağlayan ve ödüle uygun en yüksek cirolu bir danışman yurt dışı tatil kazanır.",
    "Minimum ciro koşulu sağlanmadığında ödül verilmez.",
    "Takım Şampiyonu: minimum 5.000.000 TL takım cirosu ve takım birinciliği. Ödül: Türkiye'de her şey dahil otel konaklaması.",
    "Takımda lider dahil en az 5 aktif danışman bulunmalıdır; aktiflik belge ve yönetim onayıyla doğrulanır.",
    "Aktif takım üyelerinin en az %60'ı işlem yapmış olmalıdır (gerekli üye sayısı yukarı yuvarlanır).",
    "Takım ödülüne lider ve aktif üyeler dahildir; aktif olmayan üyeler hariç tutulur.",
    "Referans Ödülü: yarışma döneminde en az 4 yeni danışman kazandıran her danışmana kendisi ve bir misafiri için Türkiye içi seyahat.",
    "Resmi şartlarda açıklanmayan durumlarda (ör. eşit ciro) karar yönetime aittir.",
  ],
};

export const SEASON_2026_LEAGUES = [
  { code: "GLADYATOR", name: "Gladyatör Lig", min_revenue: 2_000_000, prize: "Yurt dışı tatil", color: "gold", sort_order: 1 },
  { code: "KIRMIZI", name: "Kırmızı Lig", min_revenue: 1_500_000, prize: "Yurt dışı tatil", color: "crimson", sort_order: 2 },
  { code: "MAVI", name: "Mavi Lig", min_revenue: 1_000_000, prize: "Yurt dışı tatil", color: "royal", sort_order: 3 },
];

export const TX_STATUS_LABELS: Record<string, string> = {
  completed: "Tamamlandı",
  deposit: "Kapora",
  bank_entry: "Banka girişi",
  offer: "Teklif",
  pending: "Tamamlanmadı",
  cancelled: "İptal",
};
