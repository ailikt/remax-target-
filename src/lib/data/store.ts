import type {
  AccessEntry, AuditEntry, Competition, OfficeMember, PortfolioCount, ResetRequest, Consultant, Decision, ImportBatch, League, Participation, Profile,
  RankingSnapshot, Referral, RevenueTotal, Team, Transaction, Listing, ListingActivity, ListingReport, ListingStat, PerformanceDeal, PerformanceSummary,
} from "../types";

export interface Tables {
  competitions: Competition;
  leagues: League;
  teams: Team;
  consultants: Consultant;
  participations: Participation;
  transactions: Transaction;
  revenue_totals: RevenueTotal;
  referrals: Referral;
  decisions: Decision;
  ranking_snapshots: RankingSnapshot;
  import_batches: ImportBatch;
  audit_log: AuditEntry;
  access_log: AccessEntry;
  portfolio_counts: PortfolioCount;
  reset_requests: ResetRequest;
  office_members: OfficeMember;
  listings: Listing;
  listing_activities: ListingActivity;
  listing_reports: ListingReport;
  listing_stats: ListingStat;
  performance_deals: PerformanceDeal;
  performance_summaries: PerformanceSummary;
  profiles: Profile;
}
export type TableName = keyof Tables;

/** Veri deposu soyutlaması: demo (yerel dosya) ve Supabase (PostgreSQL) aynı arayüzü uygular. */
export interface Store {
  list<K extends TableName>(table: K, filter?: Partial<Tables[K]>): Promise<Tables[K][]>;
  get<K extends TableName>(table: K, id: string): Promise<Tables[K] | null>;
  insert<K extends TableName>(table: K, rows: Tables[K][]): Promise<void>;
  update<K extends TableName>(table: K, id: string, patch: Partial<Tables[K]>): Promise<Tables[K]>;
  remove<K extends TableName>(table: K, id: string): Promise<void>;
  /** Her yazmada artan veri sürümü — ekranların otomatik yenilenmesi için */
  version(): Promise<string>;
  saveFile(bucket: "avatars" | "documents", name: string, data: Buffer, contentType: string): Promise<string>;
  readFile(bucket: "avatars" | "documents", name: string): Promise<{ data: Buffer; contentType: string } | null>;
}
