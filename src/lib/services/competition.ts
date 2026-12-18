import { cookies } from "next/headers";
import { getStore } from "../data";
import { computeStandings } from "../engine/engine";
import type { StandingsResult } from "../engine/types";
import type { Competition, CompetitionRules, Dataset } from "../types";
import { todayIso } from "../config";
import { SEASON_2026_LEAGUES, SEASON_2026_RULES } from "../defaults";
import { audit, type Actor } from "./audit";

export async function listCompetitions(): Promise<Competition[]> {
  const all = await getStore().list("competitions");
  return all.sort((a, b) => (a.start_date < b.start_date ? 1 : -1));
}

/** Seçili yarışma: çerez → aktif yarışma → en yeni */
export async function currentCompetition(): Promise<Competition | null> {
  const all = await listCompetitions();
  const chosen = (await cookies()).get("tl_comp")?.value;
  return all.find((c) => c.id === chosen) ?? all.find((c) => c.status === "active") ?? all[0] ?? null;
}

export async function loadDataset(competitionId: string): Promise<Dataset> {
  const s = getStore();
  const competition = await s.get("competitions", competitionId);
  if (!competition) throw new Error("Yarışma bulunamadı");
  const f = { competition_id: competitionId };
  const [leagues, teams, participations, transactions, totals, referrals, decisions, consultants] = await Promise.all([
    s.list("leagues", f), s.list("teams", f), s.list("participations", f), s.list("transactions", f),
    s.list("revenue_totals", f), s.list("referrals", f), s.list("decisions", f), s.list("consultants"),
  ]);
  // Portföy tablosu henüz kurulmamışsa (SQL çalıştırılmadıysa) boş kabul edilir
  const portfolio = await s.list("portfolio_counts", f).catch(() => []);
  const office = await s.list("office_members").catch(() => []);
  const ids = new Set(participations.map((p) => p.consultant_id));
  return { competition, leagues, teams, participations, transactions, totals, referrals, decisions, portfolio, office, consultants: consultants.filter((c) => ids.has(c.id)) };
}

/** Sunucu tarafında doğrulanan güncel sıralama */
export async function getStandings(competitionId: string): Promise<{ ds: Dataset; st: StandingsResult }> {
  const ds = await loadDataset(competitionId);
  return { ds, st: computeStandings(ds, todayIso()) };
}

export async function latestSnapshots(competitionId: string) {
  const snaps = (await getStore().list("ranking_snapshots", { competition_id: competitionId })).sort((a, b) => (a.published_at < b.published_at ? 1 : -1));
  return snaps;
}

export async function createCompetition(actor: Actor, input: { name: string; start_date: string; end_date: string; copyFrom?: string | null; copyParticipants?: boolean }) {
  const s = getStore();
  const id = crypto.randomUUID();
  let rules: CompetitionRules = structuredClone(SEASON_2026_RULES);
  let leagues = SEASON_2026_LEAGUES.map((l) => ({ ...l }));
  if (!input.name.trim()) throw new Error("Yarışma adı zorunlu");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.start_date) || !/^\d{4}-\d{2}-\d{2}$/.test(input.end_date) || input.end_date < input.start_date) throw new Error("Geçerli başlangıç/bitiş tarihleri girin");
  let srcLeagues: { id: string; code: string }[] = [];
  if (input.copyFrom) {
    const src = await s.get("competitions", input.copyFrom);
    if (src) {
      rules = structuredClone(src.rules);
      const sl = await s.list("leagues", { competition_id: src.id });
      srcLeagues = sl;
      leagues = sl.map(({ code, name, min_revenue, prize, color, sort_order }) => ({ code, name, min_revenue, prize, color, sort_order }));
    }
  }
  const comp: Competition = {
    id, name: input.name, slug: input.name.toLowerCase().replace(/[^a-z0-9ğüşıöç]+/gi, "-"), start_date: input.start_date, end_date: input.end_date,
    status: "draft", rules, finalized_at: null, created_at: new Date().toISOString(),
  };
  await s.insert("competitions", [comp]);
  const newLeagues = leagues.map((l) => ({ ...l, id: crypto.randomUUID(), competition_id: id }));
  await s.insert("leagues", newLeagues);
  if (input.copyFrom && input.copyParticipants) {
    // Danışmanlar yeni yarışmaya aktarılır; lig kodla eşlenir, takım ve aktiflik onayı yeniden yapılmalıdır
    const parts = await s.list("participations", { competition_id: input.copyFrom });
    await s.insert("participations", parts.map((p) => {
      const code = srcLeagues.find((l) => l.id === p.league_id)?.code;
      return {
        ...p, id: crypto.randomUUID(), competition_id: id, team_id: null, league_id: newLeagues.find((l) => l.code === code)?.id ?? null,
        active_verified: false, active_verified_by: null, active_verified_at: null, active_document_url: null,
      };
    }));
  }
  await audit(actor, "competition.create", "competition", id, null, comp, id);
  return comp;
}
