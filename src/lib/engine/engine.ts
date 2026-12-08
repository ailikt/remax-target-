/**
 * TARGET LEAGUE OTOMATİK KURAL MOTORU
 * Saf (yan etkisiz) fonksiyonlar — yalnızca sunucuda çalıştırılır, testlerle doğrulanır.
 */
import type { Dataset, Decision, Participation, RevenueTotal, Transaction } from "../types";
import type {
  CategoryCandidate,
  CategoryResult,
  ConsultantStanding,
  Phase,
  ReferralStanding,
  StandingsResult,
  TeamStanding,
} from "./types";

const EPS = 1e-9;

/** Bir işlemin yarışma cirosuna dahil edilip edilmeyeceği ve nedeni */
export function transactionEligibility(
  tx: Pick<Transaction, "status" | "title_deed_transferred" | "office_share_collected" | "documents_verified" | "voided" | "transaction_date" | "amount">,
  period: { start: string; end: string },
): { eligible: boolean; reasons: string[] } {
  const reasons: string[] = [];
  if (tx.voided) reasons.push("İptal edilmiş / hatalı kayıt");
  if (tx.status !== "completed") {
    const map: Record<string, string> = {
      deposit: "Kapora — ciroya dahil edilmez",
      bank_entry: "Banka girişi — ciroya dahil edilmez",
      offer: "Teklif — ciroya dahil edilmez",
      pending: "Tamamlanmamış işlem",
      cancelled: "İptal edilen işlem",
    };
    reasons.push(map[tx.status] ?? "Tamamlanmamış işlem");
  }
  if (!tx.title_deed_transferred) reasons.push("Tapu devri gerçekleşmedi");
  if (!tx.office_share_collected) reasons.push("Ofis payı tahsil edilmedi");
  if (!tx.documents_verified) reasons.push("Belgelerle doğrulanmadı");
  if (tx.transaction_date < period.start || tx.transaction_date > period.end) reasons.push("Yarışma dönemi dışında");
  if (!(tx.amount > 0)) reasons.push("Geçersiz tutar");
  return { eligible: reasons.length === 0, reasons };
}

export function latestTotal(totals: RevenueTotal[], consultantId: string): RevenueTotal | null {
  let best: RevenueTotal | null = null;
  for (const t of totals) {
    if (t.consultant_id !== consultantId || t.superseded || !t.verified_confirmation) continue;
    if (!best || t.as_of_date > best.as_of_date || (t.as_of_date === best.as_of_date && t.created_at > best.created_at)) best = t;
  }
  return best;
}

/** Aktif sayılma: aktif durumda + belge ve yönetim onayıyla doğrulanmış */
export function isCountedActive(p: Participation): boolean {
  return p.active_status === "active" && p.active_verified;
}

export function requiredTransacting(activeCount: number, ratio: number): number {
  return Math.ceil(activeCount * ratio - EPS);
}

export function computePhase(today: string, start: string, end: string, finalized: boolean): Phase {
  if (finalized) return "finalized";
  if (today < start) return "upcoming";
  if (today > end) return "ended";
  return "live";
}

export function daysBetween(a: string, b: string): number {
  const da = Date.UTC(+a.slice(0, 4), +a.slice(5, 7) - 1, +a.slice(8, 10));
  const db = Date.UTC(+b.slice(0, 4), +b.slice(5, 7) - 1, +b.slice(8, 10));
  return Math.round((db - da) / 86400000);
}

/** Yarışmalı sıralama (eşitler aynı sırayı alır: 1,1,3) */
function rankBy<T>(items: T[], value: (t: T) => number): Map<T, number> {
  const sorted = [...items].sort((a, b) => value(b) - value(a));
  const ranks = new Map<T, number>();
  let prev: number | null = null;
  let prevRank = 0;
  sorted.forEach((it, i) => {
    const v = value(it);
    const r = prev !== null && Math.abs(v - prev) < 0.005 ? prevRank : i + 1;
    ranks.set(it, r);
    prev = v;
    prevRank = r;
  });
  return ranks;
}

function activeDecision(decisions: Decision[], category: string, tiedIds: string[]): Decision | null {
  const set = new Set(tiedIds);
  const ds = decisions
    .filter((d) => !d.revoked && d.category === category && set.has(d.winner_id))
    .sort((a, b) => (a.decided_at < b.decided_at ? 1 : -1));
  return ds[0] ?? null;
}

/** Kategori kazananı/lideri: en yüksek ciro, eşitlikte yönetim kararı */
function resolveCategory(args: {
  key: string;
  title: string;
  prize: string;
  minRevenue: number;
  candidates: CategoryCandidate[];
  decisions: Decision[];
  finalized: boolean;
}): CategoryResult {
  const candidates = [...args.candidates].sort((a, b) => b.revenue - a.revenue || a.name.localeCompare(b.name, "tr"));
  const base: CategoryResult = {
    key: args.key,
    title: args.title,
    prize: args.prize,
    minRevenue: args.minRevenue,
    status: "no_candidate",
    winnerId: null,
    tiedIds: [],
    candidates,
    transferNote: null,
    decisionId: null,
    note: null,
  };
  if (candidates.length === 0) {
    base.note = "Minimum ciro şartını sağlayan uygun aday yok — ödül verilmez.";
    return base;
  }
  const top = candidates[0].revenue;
  const tied = candidates.filter((c) => Math.abs(c.revenue - top) < 0.005);
  if (tied.length > 1) {
    const d = activeDecision(args.decisions, args.key, tied.map((t) => t.id));
    if (!d) {
      return {
        ...base,
        status: "tie_pending_decision",
        tiedIds: tied.map((t) => t.id),
        note: "Eşit ciro — resmi şartlarda tanımlı değil. Otomatik kazanan belirlenmedi, yönetim kararı gerekli.",
      };
    }
    return {
      ...base,
      status: args.finalized ? "winner" : "leader",
      winnerId: d.winner_id,
      tiedIds: tied.map((t) => t.id),
      decisionId: d.id,
      note: `Eşitlik yönetim kararıyla çözüldü: ${d.note}`,
    };
  }
  return { ...base, status: args.finalized ? "winner" : "leader", winnerId: candidates[0].id };
}

export function computeStandings(ds: Dataset, today: string): StandingsResult {
  const { competition: c, leagues, teams, consultants, participations, transactions, totals, referrals, decisions } = ds;
  const rules = c.rules;
  const period = { start: c.start_date, end: c.end_date };
  const finalized = c.status === "finalized";
  const phase = computePhase(today, c.start_date, c.end_date, finalized);
  const warnings: string[] = [];

  const consultantById = new Map(consultants.map((x) => [x.id, x]));
  const leagueById = new Map(leagues.map((l) => [l.id, l]));
  const teamById = new Map(teams.map((t) => [t.id, t]));
  const leaderIds = new Set(teams.map((t) => t.leader_consultant_id).filter(Boolean) as string[]);
  for (const p of participations) if (p.co_leader && p.team_id) leaderIds.add(p.consultant_id);

  // ---- Bireysel ciro hesabı ----
  const rows: ConsultantStanding[] = [];
  for (const p of participations) {
    const person = consultantById.get(p.consultant_id);
    if (!person) continue;
    const total = latestTotal(totals, p.consultant_id);
    let fromTx = 0;
    let txN = 0;
    let exN = 0;
    let exAmt = 0;
    for (const tx of transactions) {
      if (tx.consultant_id !== p.consultant_id || tx.competition_id !== c.id) continue;
      const el = transactionEligibility(tx, period);
      if (!el.eligible) {
        if (!tx.voided) {
          exN++;
          exAmt += tx.amount;
        }
        continue;
      }
      // Toplam kaydı as_of tarihine kadar olan işlemleri kapsar → çift sayım yok
      if (total && tx.transaction_date <= total.as_of_date) continue;
      fromTx += tx.amount;
      txN++;
    }
    const revenue = (total?.verified_total ?? 0) + fromTx;
    const txCount = (total?.completed_count ?? 0) + txN;

    // Referanslar
    let refCount = total?.approved_referrals ?? 0;
    for (const r of referrals) {
      if (r.referrer_consultant_id !== p.consultant_id || r.status !== "approved") continue;
      if (r.recruit_join_date < period.start || r.recruit_join_date > period.end) continue;
      if (total && total.approved_referrals != null && r.recruit_join_date <= total.as_of_date) continue;
      refCount++;
    }

    const pf = (ds.portfolio ?? []).filter((x) => x.consultant_id === p.consultant_id).sort((a, b) => (a.as_of_date + a.created_at < b.as_of_date + b.created_at ? 1 : -1))[0] ?? null;
    const league = p.league_id ? leagueById.get(p.league_id) ?? null : null;
    if (!league) warnings.push(`${person.full_name}: resmi lig ataması yok.`);
    const team = p.team_id ? teamById.get(p.team_id) ?? null : null;
    const leagueMin = league?.min_revenue ?? null;
    rows.push({
      consultantId: p.consultant_id,
      code: person.code,
      name: person.full_name,
      photoUrl: person.photo_url,
      leagueId: league?.id ?? null,
      leagueName: league?.name ?? null,
      teamId: team?.id ?? null,
      teamName: team?.name ?? null,
      isTeamLeader: leaderIds.has(p.consultant_id),
      revenue,
      txCount,
      breakdown: { fromTotal: total?.verified_total ?? 0, totalAsOf: total?.as_of_date ?? null, fromTransactions: fromTx, transactionsCount: txN },
      excluded: { count: exN, amount: exAmt },
      officeRank: 0,
      leagueRank: null,
      teamRank: null,
      referralCount: refCount,
      activeListings: pf ? pf.active_listings : null,
      newListings: pf ? pf.new_listings : null,
      portfolioAsOf: pf ? pf.as_of_date : null,
      activeStatus: p.active_status,
      activeVerified: p.active_verified,
      prizeEligible: p.prize_eligible,
      leagueMin,
      progressPct: leagueMin ? Math.min(100, (revenue / leagueMin) * 100) : 0,
      remainingToMin: leagueMin ? Math.max(0, leagueMin - revenue) : 0,
      meetsLeagueMin: leagueMin != null && revenue + EPS >= leagueMin,
      meetsOfficeMin: revenue + EPS >= rules.officeChampion.minRevenue,
    });
  }

  // Sıralar
  const office = rankBy(rows, (r) => r.revenue);
  rows.forEach((r) => (r.officeRank = office.get(r)!));
  for (const l of leagues) {
    const inL = rows.filter((r) => r.leagueId === l.id);
    const lr = rankBy(inL, (r) => r.revenue);
    inL.forEach((r) => (r.leagueRank = lr.get(r)!));
  }
  for (const t of teams) {
    const inT = rows.filter((r) => r.teamId === t.id);
    const tr = rankBy(inT, (r) => r.revenue);
    inT.forEach((r) => (r.teamRank = tr.get(r)!));
  }
  rows.sort((a, b) => a.officeRank - b.officeRank || a.name.localeCompare(b.name, "tr"));

  const cand = (r: ConsultantStanding): CategoryCandidate => ({ id: r.consultantId, name: r.name, revenue: r.revenue });

  // ---- Ofis Ciro Şampiyonu ----
  const officeRes = resolveCategory({
    key: "office",
    title: "Ofis Ciro Şampiyonu",
    prize: rules.officeChampion.prize,
    minRevenue: rules.officeChampion.minRevenue,
    candidates: rows.filter((r) => r.prizeEligible && r.meetsOfficeMin && r.revenue > 0).map(cand),
    decisions,
    finalized,
  });

  // ---- Lig ödülleri ----
  const leagueResults = [...leagues]
    .sort((a, b) => a.sort_order - b.sort_order)
    .map((l) => {
      const inLeague = rows.filter((r) => r.leagueId === l.id && r.prizeEligible && r.meetsLeagueMin && r.revenue > 0);
      let pool = inLeague;
      let transferNote: string | null = null;
      if (rules.officeChampionExcludedFromLeague && officeRes.winnerId) {
        const champ = inLeague.find((r) => r.consultantId === officeRes.winnerId);
        if (champ) {
          pool = inLeague.filter((r) => r.consultantId !== officeRes.winnerId);
          transferNote = `${champ.name} Ofis Ciro Şampiyonu olduğu için lig ödülü alamaz; ödül minimum ciroyu sağlayan sıradaki uygun danışmana aktarıldı.`;
        }
      }
      const res = resolveCategory({
        key: `league:${l.id}`,
        title: l.name,
        prize: l.prize,
        minRevenue: l.min_revenue,
        candidates: pool.map(cand),
        decisions,
        finalized,
      });
      res.transferNote = transferNote;
      if (transferNote && res.status === "no_candidate") {
        res.note = "Ofis şampiyonu dışında minimum ciroyu sağlayan uygun danışman yok — lig ödülü verilmez.";
      }
      // Ofis şampiyonluğu eşitlik nedeniyle belirsizse, ilgili lig sonucu da kararı bekler
      if (officeRes.status === "tie_pending_decision" && rules.officeChampionExcludedFromLeague) {
        const tiedHere = inLeague.filter((r) => officeRes.tiedIds.includes(r.consultantId));
        if (tiedHere.length > 0) {
          res.status = "awaiting_dependency";
          res.note = "Ofis Ciro Şampiyonu eşitliği için yönetim kararı bekleniyor; lig ödülü bu karara bağlı.";
        }
      }
      return { ...res, leagueId: l.id, color: l.color };
    });

  // ---- Takımlar ----
  const tr = rules.team;
  const teamRows: TeamStanding[] = teams.map((t) => {
    const memberParts = participations.filter((p) => p.team_id === t.id);
    const issues: string[] = [];
    if (t.leader_consultant_id && !memberParts.some((p) => p.consultant_id === t.leader_consultant_id)) {
      const lp = participations.find((p) => p.consultant_id === t.leader_consultant_id);
      if (lp) {
        memberParts.push(lp);
        issues.push("Takım lideri bu takıma üye olarak atanmamış.");
      }
    }
    const members = memberParts.map((p) => {
      const row = rows.find((r) => r.consultantId === p.consultant_id);
      const isLeader = p.consultant_id === t.leader_consultant_id || (!!p.co_leader && p.team_id === t.id);
      const counted = isCountedActive(p) && (tr.includeLeader || !isLeader);
      return {
        consultantId: p.consultant_id,
        name: consultantById.get(p.consultant_id)?.full_name ?? "?",
        isLeader,
        counted,
        activeStatus: p.active_status,
        activeVerified: p.active_verified,
        revenue: row?.revenue ?? 0,
        transacted: (row?.txCount ?? 0) > 0,
      };
    });
    const counted = members.filter((m) => m.counted);
    const activeCount = counted.length;
    const transactingCount = counted.filter((m) => m.transacted).length;
    const required = requiredTransacting(activeCount, tr.minTransactingRatio);
    const revenue = counted.reduce((s, m) => s + m.revenue, 0);
    const unverified = members.filter((m) => m.activeStatus === "active" && !m.activeVerified).length;
    if (unverified) issues.push(`${unverified} üyenin aktiflik durumu belge/yönetim onayı bekliyor (sayılmıyor).`);
    if (!t.leader_consultant_id) issues.push("Takım lideri belirlenmemiş.");
    const checks = {
      minActive: activeCount >= tr.minActiveMembers,
      transactingRatio: activeCount > 0 && transactingCount >= required,
      minRevenue: revenue + EPS >= tr.minRevenue,
      hasLeader: !!t.leader_consultant_id,
    };
    return {
      teamId: t.id,
      name: t.name,
      leaderId: t.leader_consultant_id,
      leaderName: [t.leader_consultant_id, ...memberParts.filter((p) => p.co_leader && p.consultant_id !== t.leader_consultant_id).map((p) => p.consultant_id)]
        .filter(Boolean).map((id) => consultantById.get(id!)?.full_name).filter(Boolean).join(" & ") || null,
      members: members.sort((a, b) => Number(b.isLeader) - Number(a.isLeader) || b.revenue - a.revenue),
      activeCount,
      transactingCount,
      requiredTransacting: required,
      revenue,
      rank: 0,
      checks,
      eligible: checks.minActive && checks.transactingRatio && checks.minRevenue && checks.hasLeader,
      rewardMemberIds: counted.map((m) => m.consultantId),
      issues,
    };
  });
  const teamRanks = rankBy(teamRows, (t) => t.revenue);
  teamRows.forEach((t) => (t.rank = teamRanks.get(t)!));
  teamRows.sort((a, b) => a.rank - b.rank || a.name.localeCompare(b.name, "tr"));

  const teamCategory = resolveCategory({
    key: "team",
    title: "Takım Şampiyonu",
    prize: tr.prize,
    minRevenue: tr.minRevenue,
    candidates: teamRows.filter((t) => t.eligible).map((t) => ({ id: t.teamId, name: t.name, revenue: t.revenue })),
    decisions,
    finalized,
  });
  if (teamCategory.status === "no_candidate") {
    teamCategory.note = "Tüm takım katılım şartlarını (min. aktif üye, %60 işlem oranı, minimum takım cirosu) sağlayan takım yok — ödül verilmez.";
  }

  // ---- Referans ödülü (eşik ödülü: şartı sağlayan herkes kazanır) ----
  const refMin = rules.referral.minRecruits;
  const referralRows: ReferralStanding[] = rows
    .map((r) => ({
      consultantId: r.consultantId,
      name: r.name,
      count: r.referralCount,
      pending: referrals.filter((x) => x.referrer_consultant_id === r.consultantId && x.status === "pending").length,
      qualifies: r.referralCount >= refMin && r.prizeEligible,
      remaining: Math.max(0, refMin - r.referralCount),
    }))
    .filter((r) => r.count > 0 || r.pending > 0)
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, "tr"));

  return {
    competitionId: c.id,
    generatedAt: new Date().toISOString(),
    asOfDate: today,
    phase,
    daysLeft: Math.max(0, daysBetween(today, c.end_date) + 1),
    consultants: rows,
    office: officeRes,
    leagues: leagueResults,
    teams: teamRows,
    teamCategory,
    referrals: referralRows,
    referralMin: refMin,
    warnings,
  };
}

export interface RankDelta {
  revenueDelta: number | null;
  rankDelta: number | null; // pozitif = yükseldi
  leagueRankDelta: number | null;
  previousLabel: string | null;
}

export function deltaVsSnapshot(current: StandingsResult, consultantId: string, prev: { label: string; data: StandingsResult } | null): RankDelta {
  const cur = current.consultants.find((c) => c.consultantId === consultantId);
  if (!prev || !cur) return { revenueDelta: null, rankDelta: null, leagueRankDelta: null, previousLabel: prev?.label ?? null };
  const old = prev.data.consultants.find((c) => c.consultantId === consultantId);
  if (!old) return { revenueDelta: cur.revenue, rankDelta: null, leagueRankDelta: null, previousLabel: prev.label };
  return {
    revenueDelta: cur.revenue - old.revenue,
    rankDelta: old.officeRank - cur.officeRank,
    leagueRankDelta: old.leagueRank != null && cur.leagueRank != null ? old.leagueRank - cur.leagueRank : null,
    previousLabel: prev.label,
  };
}
