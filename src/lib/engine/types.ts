export type Phase = "upcoming" | "live" | "ended" | "finalized";

/**
 * no_candidate          → minimum şartı sağlayan uygun aday yok, ödül verilmez
 * leader                → sezon devam ediyor / sonuçlar kesinleşmedi: güncel lider
 * winner                → yarışma kesinleşti, resmi kazanan
 * tie_pending_decision  → eşitlik: resmi şartlarda tanımlı değil, yönetim kararı gerekli
 * awaiting_dependency   → başka bir kategorinin kararı bekleniyor (ör. ofis şampiyonu eşitliği)
 */
export type CategoryStatus = "no_candidate" | "leader" | "winner" | "tie_pending_decision" | "awaiting_dependency";

export interface CategoryCandidate {
  id: string; // consultant_id veya team_id
  name: string;
  revenue: number;
}

export interface CategoryResult {
  key: string; // "office" | "league:<id>" | "team" | "referral"
  title: string;
  prize: string;
  minRevenue: number;
  status: CategoryStatus;
  /** Lider/kazanan (karar verilmişse) */
  winnerId: string | null;
  /** Eşitlik durumunda adaylar */
  tiedIds: string[];
  /** Minimum şartı sağlayan, ödüle uygun adaylar (sıralı) */
  candidates: CategoryCandidate[];
  /** Ofis şampiyonu nedeniyle ödülün aktarıldığı kişi bilgisi */
  transferNote: string | null;
  decisionId: string | null;
  note: string | null;
}

export interface ConsultantStanding {
  consultantId: string;
  code: string;
  name: string;
  photoUrl: string | null;
  leagueId: string | null;
  leagueName: string | null;
  teamId: string | null;
  teamName: string | null;
  isTeamLeader: boolean;
  revenue: number;
  txCount: number;
  breakdown: { fromTotal: number; totalAsOf: string | null; fromTransactions: number; transactionsCount: number };
  /** Ciroya dahil edilmeyen (kapora, teklif, belge eksik vb.) işlemler */
  excluded: { count: number; amount: number };
  officeRank: number;
  leagueRank: number | null;
  teamRank: number | null;
  referralCount: number;
  /** Portföy: son kayıt itibarıyla aktif ilan ve dönem içi yeni portföy (kayıt yoksa null) */
  activeListings: number | null;
  newListings: number | null;
  portfolioAsOf: string | null;
  activeStatus: "active" | "passive";
  activeVerified: boolean;
  prizeEligible: boolean;
  leagueMin: number | null;
  progressPct: number; // lig minimumuna göre
  remainingToMin: number;
  meetsLeagueMin: boolean;
  meetsOfficeMin: boolean;
}

export interface TeamMemberStanding {
  consultantId: string;
  name: string;
  isLeader: boolean;
  counted: boolean; // aktif + doğrulanmış
  activeStatus: "active" | "passive";
  activeVerified: boolean;
  revenue: number;
  transacted: boolean;
}

export interface TeamStanding {
  teamId: string;
  name: string;
  leaderId: string | null;
  leaderName: string | null;
  members: TeamMemberStanding[];
  activeCount: number;
  transactingCount: number;
  requiredTransacting: number;
  revenue: number;
  rank: number;
  checks: { minActive: boolean; transactingRatio: boolean; minRevenue: boolean; hasLeader: boolean };
  eligible: boolean;
  rewardMemberIds: string[];
  issues: string[];
}

export interface ReferralStanding {
  consultantId: string;
  name: string;
  count: number;
  pending: number;
  qualifies: boolean;
  remaining: number;
}

export interface StandingsResult {
  competitionId: string;
  generatedAt: string;
  asOfDate: string;
  phase: Phase;
  daysLeft: number;
  consultants: ConsultantStanding[];
  office: CategoryResult;
  leagues: (CategoryResult & { leagueId: string; color: string })[];
  teams: TeamStanding[];
  teamCategory: CategoryResult;
  referrals: ReferralStanding[];
  referralMin: number;
  warnings: string[];
}
