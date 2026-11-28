import { describe, expect, it } from "vitest";
import { computeStandings, requiredTransacting, transactionEligibility } from "@/lib/engine/engine";
import { buildDemoSeed } from "@/lib/data/demo-seed";
import type { Dataset, Transaction } from "@/lib/types";

function demo(): Dataset {
  const s = buildDemoSeed();
  return { competition: s.competitions[0], leagues: s.leagues, teams: s.teams, consultants: s.consultants, participations: s.participations, transactions: s.transactions, totals: s.revenue_totals, referrals: s.referrals, decisions: [] };
}
const TODAY = "2026-11-28";
const rev = (ds: Dataset, code: string) => computeStandings(ds, TODAY).consultants.find((c) => c.code === code)!;

let seq = 0;
function tx(cid: string, amount: number, extra: Partial<Transaction> = {}): Transaction {
  seq++;
  return {
    id: `t${seq}`, competition_id: "comp-2026", consultant_id: cid, external_ref: `T-${seq}`, transaction_date: "2026-11-20", amount, description: null,
    status: "completed", title_deed_transferred: true, office_share_collected: true, documents_verified: true, verified_by: "a", verified_at: "x",
    voided: false, void_reason: null, source: "manual", import_batch_id: null, created_by: "a", created_at: "x", updated_at: "x", ...extra,
  };
}

describe("ciro uygunluğu", () => {
  const period = { start: "2026-11-01", end: "2027-01-31" };
  it("yalnızca tamamlanmış + tapu + ofis payı + belge doğrulamalı işlemler dahil", () => {
    expect(transactionEligibility(tx("x", 100), period).eligible).toBe(true);
    for (const status of ["deposit", "bank_entry", "offer", "pending", "cancelled"] as const)
      expect(transactionEligibility(tx("x", 100, { status }), period).eligible).toBe(false);
    expect(transactionEligibility(tx("x", 100, { title_deed_transferred: false }), period).eligible).toBe(false);
    expect(transactionEligibility(tx("x", 100, { office_share_collected: false }), period).eligible).toBe(false);
    expect(transactionEligibility(tx("x", 100, { documents_verified: false }), period).eligible).toBe(false);
    expect(transactionEligibility(tx("x", 100, { voided: true }), period).eligible).toBe(false);
    expect(transactionEligibility(tx("x", 100, { transaction_date: "2026-10-31" }), period).eligible).toBe(false);
    expect(transactionEligibility(tx("x", 100, { transaction_date: "2027-02-01" }), period).eligible).toBe(false);
    expect(transactionEligibility(tx("x", 100, { transaction_date: "2027-01-31" }), period).eligible).toBe(true);
  });
  it("demo: kapora, teklif, banka girişi, belge/ofis payı eksik ve dönem dışı işlemler ciroya girmez", () => {
    const ds = demo();
    expect(rev(ds, "TL002").revenue).toBe(2_380_000);
    expect(rev(ds, "TL002").excluded.count).toBe(1);
    expect(rev(ds, "TL017").revenue).toBe(1_240_000);
    expect(rev(ds, "TL020").revenue).toBe(880_000);
  });
  it("toplam ciro kaydı + sonrası işlemler, çift sayım yok", () => {
    const ds = demo();
    const r = rev(ds, "TL010");
    expect(r.revenue).toBe(1_420_000);
    ds.transactions.push(tx("c-TL010", 300_000, { transaction_date: "2026-11-10" })); // toplamın kapsamında
    expect(rev(ds, "TL010").revenue).toBe(1_420_000);
    ds.transactions.push(tx("c-TL010", 100_000, { transaction_date: "2026-11-27" }));
    expect(rev(ds, "TL010").revenue).toBe(1_520_000);
  });
});

describe("ofis şampiyonu ve lig ödülleri", () => {
  it("ofis şampiyonu lig ödülü alamaz, ödül sıradakine aktarılır", () => {
    const st = computeStandings(demo(), TODAY);
    expect(st.office.winnerId).toBe("c-TL001");
    expect(st.office.status).toBe("leader"); // sezon devam ediyor → kesin kazanan değil
    const glad = st.leagues.find((l) => l.leagueId === "lg-gladyator")!;
    expect(glad.winnerId).toBe("c-TL002");
    expect(glad.transferNote).toMatch(/Ofis Ciro Şampiyonu/);
  });
  it("minimum ciro sağlanmazsa ödül verilmez", () => {
    const ds = demo();
    ds.transactions = ds.transactions.filter((t) => t.consultant_id !== "c-TL001");
    const st = computeStandings(ds, TODAY);
    expect(st.office.status).toBe("no_candidate");
    expect(st.office.winnerId).toBeNull();
    // TL002 artık lig lideri (aktarım yok)
    expect(st.leagues.find((l) => l.leagueId === "lg-gladyator")!.winnerId).toBe("c-TL002");
  });
  it("lig minimumu sağlanmazsa ödül yok; aktarım minimumu sağlayana yapılır", () => {
    const ds = demo();
    ds.transactions = ds.transactions.filter((t) => t.consultant_id !== "c-TL002" && t.consultant_id !== "c-TL003");
    const glad = computeStandings(ds, TODAY).leagues.find((l) => l.leagueId === "lg-gladyator")!;
    // TL004 1.84M < 2M → kimse uygun değil
    expect(glad.status).toBe("no_candidate");
    expect(glad.winnerId).toBeNull();
  });
  it("eşit ciroda otomatik kazanan yok, yönetim kararı istenir; karar sonrası uygulanır", () => {
    const ds = demo();
    let kir = computeStandings(ds, TODAY).leagues.find((l) => l.leagueId === "lg-kirmizi")!;
    expect(kir.status).toBe("tie_pending_decision");
    expect(kir.winnerId).toBeNull();
    expect(kir.tiedIds.sort()).toEqual(["c-TL008", "c-TL009"]);
    ds.decisions.push({ id: "d1", competition_id: "comp-2026", category: "league:lg-kirmizi", winner_id: "c-TL009", candidate_ids: kir.tiedIds, note: "Yönetim kurulu", decided_by: "x", decided_at: "2026-11-28", revoked: false });
    kir = computeStandings(ds, TODAY).leagues.find((l) => l.leagueId === "lg-kirmizi")!;
    expect(kir.winnerId).toBe("c-TL009");
    expect(kir.status).toBe("leader");
  });
  it("ofis şampiyonluğunda eşitlik → ilgili lig karara bağlı", () => {
    const ds = demo();
    ds.transactions.push(tx("c-TL002", 770_000));
    const st = computeStandings(ds, TODAY);
    expect(st.office.status).toBe("tie_pending_decision");
    expect(st.leagues.find((l) => l.leagueId === "lg-gladyator")!.status).toBe("awaiting_dependency");
  });
  it("ödüle uygun olmayan danışman atlanır", () => {
    const ds = demo();
    ds.participations.find((p) => p.consultant_id === "c-TL017")!.prize_eligible = false;
    expect(computeStandings(ds, TODAY).leagues.find((l) => l.leagueId === "lg-mavi")!.winnerId).toBe("c-TL018");
  });
  it("kesinleşen yarışmada kazanan gösterilir", () => {
    const ds = demo();
    ds.competition.status = "finalized";
    const st = computeStandings(ds, "2027-02-05");
    expect(st.phase).toBe("finalized");
    expect(st.office.status).toBe("winner");
  });
});

describe("takım kuralları", () => {
  it("%60 kuralı yukarı yuvarlanır", () => {
    expect(requiredTransacting(5, 0.6)).toBe(3);
    expect(requiredTransacting(6, 0.6)).toBe(4);
    expect(requiredTransacting(7, 0.6)).toBe(5);
    expect(requiredTransacting(10, 0.6)).toBe(6);
    expect(requiredTransacting(8, 0.6)).toBe(5);
  });
  it("demo takımları", () => {
    const st = computeStandings(demo(), TODAY);
    const t = (id: string) => st.teams.find((x) => x.teamId === id)!;
    expect(t("tm-aslan").eligible).toBe(true);
    expect(t("tm-kartal").checks.minActive).toBe(false); // pasif üye hariç → 4 aktif
    expect(t("tm-kartal").rewardMemberIds).not.toContain("c-TL027");
    expect(t("tm-yildiz").checks.transactingRatio).toBe(false); // 5 aktif, 2 işlem < 3
    expect(t("tm-zirve").activeCount).toBe(5); // onaysız üye sayılmaz
    expect(t("tm-zirve").eligible).toBe(true);
    expect(t("tm-firtina").checks.minRevenue).toBe(false);
    expect(st.teamCategory.winnerId).toBe("tm-aslan");
    expect(t("tm-aslan").rewardMemberIds).toContain("c-TL001"); // lider dahil
  });
});

describe("referans ödülü", () => {
  it("dönem içinde en az 4 onaylı referans", () => {
    const st = computeStandings(demo(), TODAY);
    expect(st.referrals.find((r) => r.consultantId === "c-TL008")!.qualifies).toBe(true);
    const r17 = st.referrals.find((r) => r.consultantId === "c-TL017")!;
    expect(r17.count).toBe(3);
    expect(r17.pending).toBe(1);
    expect(r17.qualifies).toBe(false);
  });
});
