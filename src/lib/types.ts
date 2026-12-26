// TARGET LEAGUE — ortak veri modelleri (veritabanı tablolarıyla birebir)

/** admin: tam yetki · viewer: broker, tüm yönetim panelini görür (rapor indirebilir) · observer: izleyici, yalnızca ana ekranlar, indirme/dışa aktarma yok · consultant: danışman */
export type Role = "admin" | "viewer" | "observer" | "consultant";

export interface CompetitionRules {
  officeChampion: { minRevenue: number; prize: string };
  team: {
    minRevenue: number;
    minActiveMembers: number;
    minTransactingRatio: number; // 0.6 → aktif üyelerin %60'ı
    includeLeader: boolean;
    prize: string;
  };
  referral: { minRecruits: number; prize: string };
  /** Ofis şampiyonu lig ödülü alamaz */
  officeChampionExcludedFromLeague: boolean;
  officialTerms: string[];
}

export interface Competition {
  id: string;
  name: string;
  slug: string;
  start_date: string; // YYYY-MM-DD (dahil)
  end_date: string; // YYYY-MM-DD (dahil)
  status: "draft" | "active" | "finalized";
  rules: CompetitionRules;
  finalized_at: string | null;
  created_at: string;
}

export interface League {
  id: string;
  competition_id: string;
  code: string; // GLADYATOR, KIRMIZI, MAVI
  name: string;
  min_revenue: number;
  prize: string;
  color: string; // tailwind token: gold | crimson | royal
  sort_order: number;
}

export interface Team {
  id: string;
  competition_id: string;
  name: string;
  leader_consultant_id: string | null;
}

export interface Consultant {
  id: string;
  code: string;
  full_name: string;
  email: string | null;
  phone: string | null;
  photo_url: string | null;
  created_at: string;
  /** Doğum tarihi (YYYY-MM-DD) — yalnızca gün/ay gösterilir, yaş gösterilmez */
  birth_date?: string | null;
  /** Ofise katılım tarihi (YYYY-MM-DD) */
  join_date?: string | null;
  /** Taşınmaz ticareti yetki belgesi no (raporlarda gösterilir) */
  license_no?: string | null;
}

/** Ofis ekibi: yarışmada yer almayan çalışanlar (yönetici, broker, asistan…); yalnızca kutlamalarda görünür */
export interface OfficeMember {
  id: string;
  full_name: string;
  title: string | null;
  photo_url: string | null;
  birth_date: string | null;
  join_date: string | null;
  created_by: string;
  created_at: string;
}

/** Portföy durumu: belirli bir tarih itibarıyla aktif ilan ve yarışma dönemindeki toplam yeni portföy */
export interface PortfolioCount {
  id: string;
  competition_id: string;
  consultant_id: string;
  as_of_date: string;
  active_listings: number;
  new_listings: number;
  source: "manual" | "import";
  created_by: string;
  created_at: string;
}

export type ActiveStatus = "active" | "passive";

export interface Participation {
  id: string;
  competition_id: string;
  consultant_id: string;
  /** 1 Kasım (yarışma başlangıcı) itibarıyla resmi lig — yarışma boyunca sabit */
  league_id: string | null;
  team_id: string | null;
  active_status: ActiveStatus;
  /** Aktiflik belge + yönetim onayıyla doğrulandı mı */
  active_verified: boolean;
  active_document_url: string | null;
  active_verified_by: string | null;
  active_verified_at: string | null;
  /** Bireysel ödüle uygunluk (yönetim diskalifiye edebilir) */
  prize_eligible: boolean;
  ineligible_reason: string | null;
  /** Takımın ortak lideri (bir takımda birden fazla lider olabilir) */
  co_leader?: boolean;
}

export type TxStatus = "completed" | "deposit" | "bank_entry" | "offer" | "pending" | "cancelled";

export interface Transaction {
  id: string;
  competition_id: string;
  consultant_id: string;
  /** İşlem / sözleşme numarası — tekrar eklemeyi engelleyen benzersiz anahtar */
  external_ref: string;
  transaction_date: string; // tapu devri tarihi
  amount: number; // ofis cirosu (TL)
  description: string | null;
  status: TxStatus;
  title_deed_transferred: boolean;
  office_share_collected: boolean;
  documents_verified: boolean;
  verified_by: string | null;
  verified_at: string | null;
  voided: boolean;
  void_reason: string | null;
  source: "manual" | "import";
  import_batch_id: string | null;
  created_by: string;
  created_at: string;
  updated_at: string;
}

/**
 * Yönetici tarafından girilen doğrulanmış toplam sezon cirosu kaydı (snapshot).
 * as_of_date tarihine kadarki TÜM doğrulanmış işlemleri kapsar.
 * Etkin ciro = son toplam kaydı + as_of_date'ten SONRA tarihli uygun işlemler.
 */
export interface RevenueTotal {
  id: string;
  competition_id: string;
  consultant_id: string;
  verified_total: number;
  completed_count: number;
  approved_referrals: number | null;
  as_of_date: string;
  verified_confirmation: boolean; // zorunlu: true
  source: "manual" | "import";
  import_batch_id: string | null;
  note: string | null;
  created_by: string;
  created_at: string;
  superseded: boolean;
}

export interface Referral {
  id: string;
  competition_id: string;
  referrer_consultant_id: string;
  recruit_name: string;
  recruit_join_date: string;
  status: "pending" | "approved" | "rejected";
  note: string | null;
  reviewed_by: string | null;
  reviewed_at: string | null;
  created_by: string;
  created_at: string;
}

export type DecisionCategory = string; // "office" | `league:${id}` | "team"

export interface Decision {
  id: string;
  competition_id: string;
  category: DecisionCategory;
  winner_id: string; // consultant_id veya team_id
  candidate_ids: string[];
  note: string;
  decided_by: string;
  decided_at: string;
  revoked: boolean;
}

export interface RankingSnapshot {
  id: string;
  competition_id: string;
  label: string;
  week_start: string;
  published_at: string;
  published_by: string;
  archived: boolean;
  data: import("./engine/types").StandingsResult;
}

export interface ImportBatch {
  id: string;
  competition_id: string;
  kind: "totals" | "transactions" | "consultants";
  file_name: string;
  file_hash: string;
  status: "preview" | "applied" | "cancelled";
  preview: unknown;
  created_by: string;
  created_at: string;
  applied_at: string | null;
}

export interface AuditEntry {
  id: string;
  competition_id: string | null;
  actor_id: string;
  actor_name: string;
  action: string;
  entity: string;
  entity_id: string | null;
  before: unknown;
  after: unknown;
  at: string;
}

/** Giriş ve ekran görüntüleme kaydı (yalnızca yönetici görür) */
export interface AccessEntry {
  id: string;
  user_id: string;
  user_name: string;
  role: string;
  event: "login" | "view" | "ai";
  path: string | null;
  at: string;
}

/** "Şifremi unuttum" talebi — e-posta gerektirmez; yönetim geçici şifre verir */
export interface ResetRequest {
  id: string;
  profile_id: string;
  login: string;
  display_name: string;
  status: "pending" | "done";
  created_at: string;
  handled_by: string | null;
  handled_at: string | null;
}

export interface Profile {
  id: string; // auth user id
  email: string;
  role: Role;
  consultant_id: string | null;
  display_name: string;
  password_hash?: string | null; // yalnızca demo modunda
  must_change?: boolean; // yalnızca demo modunda (Supabase'de user_metadata)
}

export interface Dataset {
  competition: Competition;
  leagues: League[];
  teams: Team[];
  consultants: Consultant[];
  participations: Participation[];
  transactions: Transaction[];
  totals: RevenueTotal[];
  referrals: Referral[];
  decisions: Decision[];
  portfolio?: PortfolioCount[];
  office?: OfficeMember[];
}

// ---------------------------------------------------------------- İLAN RAPORLARI
export type ListingKind = "sale" | "rent";
export type ListingStatus = "active" | "closed" | "passive";
export interface Listing {
  id: string;
  consultant_id: string;
  title: string;
  portfolio_no: string | null;
  kind: ListingKind;
  district: string | null;
  price: number | null;
  owner_name: string | null;
  /** Yalnızca danışman ve yönetim görür; rapor sayfasında gösterilmez */
  owner_phone: string | null;
  auth_start: string | null;
  auth_end: string | null;
  status: ListingStatus;
  created_at: string;
  updated_at: string;
}
export interface ListingActivity {
  id: string;
  listing_id: string;
  kind: string;
  activity_date: string;
  quantity: number | null;
  amount: number | null;
  offer_status: "pending" | "rejected" | "countered" | "accepted" | null;
  note: string | null;
  created_by: string;
  created_at: string;
}
/** Portal sayaçları: belirli bir tarihteki birikimli değerler (platform başına) */
export interface ListingStat {
  id: string;
  listing_id: string;
  as_of: string;
  platform: string;
  /** İlan no / bağlantı */
  ref: string | null;
  views: number | null;
  favorites: number | null;
  messages: number | null;
  note: string | null;
  created_by: string;
  created_at: string;
}
export interface ListingReport {
  id: string;
  listing_id: string;
  /** Aynı mal sahibinin rapora dahil edilen tüm ilanları (ilk eleman = listing_id) */
  listing_ids?: string[] | null;
  /** Mal sahibine gönderilen tahmin edilemez bağlantı anahtarı */
  token: string;
  period_start: string;
  period_end: string;
  summary_note: string | null;
  next_plan: string | null;
  expires_at: string;
  view_count: number;
  last_viewed_at: string | null;
  created_by: string;
  created_at: string;
}

/** Yıllık performans: yarışmadan bağımsız işlem payı (MyRE/MAX dışa aktarımından) */
export interface PerformanceDeal {
  id: string;
  consultant_id: string;
  /** "MyRE/MAX Kod / Danışman Kodu" — aynı pay iki kez eklenmez, yeniden yüklemede güncellenir */
  external_ref: string;
  deal_date: string;
  /** Danışmanın payına düşen hizmet bedeli (KDV dahil) */
  amount: number;
  /** Danışmanın işlem payı (ortak işlemde 0,5 gibi) */
  share: number;
  deal_type: string | null;
  portfolio_no: string | null;
  /** approved = MyRE/MAX "Onaylandı" (sayılır); pending / cancelled sayılmaz */
  status: "approved" | "pending" | "cancelled";
  partners: string | null;
  created_by: string;
  created_at: string;
  updated_at: string;
}

/** Yıllık performans: MyRE/MAX "danışman performans raporu" satırı (yıl başına son yükleme geçerli) */
export interface PerformanceSummary {
  id: string;
  year: string;
  /** Raporun hangi tarihe kadarki verileri kapsadığı */
  as_of: string;
  name: string;
  consultant_id: string | null;
  role: string | null;
  office_join: string | null;
  office_left: string | null;
  sale_revenue: number;
  rent_revenue: number;
  total_revenue: number;
  deal_count: number;
  listed_sale: number;
  listed_rent: number;
  listed_total: number;
  sold: number;
  rented: number;
  closed_total: number;
  report_count: number;
  review_count: number;
  created_by: string;
  created_at: string;
}
