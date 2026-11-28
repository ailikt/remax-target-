/**
 * DEMO VERİLERİ — tamamen kurgusaldır, gerçek danışmanlarla ilgisi yoktur.
 * Yalnızca demo modunda (yerel dosya deposu) yüklenir; Supabase'e asla yazılmaz.
 */
import bcrypt from "bcryptjs";
import { SEASON_2026_LEAGUES, SEASON_2026_RULES } from "../defaults";
import { computeStandings } from "../engine/engine";
import type {
  Competition, Consultant, Dataset, League, Participation, Profile, RankingSnapshot, Referral, RevenueTotal, Team, Transaction,
} from "../types";

export const DEMO_PASSWORD = "Demo1234!";
export const DEMO_ADMIN_EMAIL = "admin@demo.targetleague";

const NOW = "2026-11-01T08:00:00.000Z";
const COMP_ID = "comp-2026";

// [kod, ad soyad, lig, takım, hedef doğrulanmış ciro]
const PEOPLE: [string, string, string, string | null, number][] = [
  ["TL001", "Deniz Aksoy", "GLADYATOR", "aslan", 3_150_000],
  ["TL002", "Kerem Yalçın", "GLADYATOR", "aslan", 2_380_000],
  ["TL003", "Selin Arslan", "GLADYATOR", "kartal", 2_120_000],
  ["TL004", "Burak Demirtaş", "GLADYATOR", "yildiz", 1_840_000],
  ["TL005", "Ece Korkmaz", "GLADYATOR", "zirve", 1_510_000],
  ["TL006", "Mert Öztürk", "GLADYATOR", null, 960_000],
  ["TL007", "Zeynep Şahin", "GLADYATOR", "firtina", 640_000],
  ["TL008", "Onur Çelik", "KIRMIZI", "aslan", 1_650_000],
  ["TL009", "İrem Güneş", "KIRMIZI", "zirve", 1_650_000],
  ["TL010", "Cem Kaya", "KIRMIZI", "kartal", 1_420_000],
  ["TL011", "Duygu Erdem", "KIRMIZI", "yildiz", 1_180_000],
  ["TL012", "Emre Polat", "KIRMIZI", "firtina", 990_000],
  ["TL013", "Gizem Aydın", "KIRMIZI", "aslan", 870_000],
  ["TL014", "Hakan Kılıç", "KIRMIZI", null, 510_000],
  ["TL015", "Pınar Doğan", "KIRMIZI", "zirve", 450_000],
  ["TL016", "Tolga Avcı", "KIRMIZI", "yildiz", 0],
  ["TL017", "Melis Tunç", "MAVI", "zirve", 1_240_000],
  ["TL018", "Serkan Uysal", "MAVI", "aslan", 1_190_000],
  ["TL019", "Buse Karaca", "MAVI", "kartal", 1_030_000],
  ["TL020", "Ozan Bulut", "MAVI", "firtina", 880_000],
  ["TL021", "Aslı Yurt", "MAVI", "yildiz", 0],
  ["TL022", "Kaan Sezer", "MAVI", "zirve", 690_000],
  ["TL023", "Nazlı Ekinci", "MAVI", "firtina", 430_000],
  ["TL024", "Barış Önal", "MAVI", "kartal", 310_000],
  ["TL025", "Ceren Acar", "MAVI", "yildiz", 0],
  ["TL026", "Volkan Taş", "MAVI", "firtina", 260_000],
  ["TL027", "Ebru Koç", "MAVI", "kartal", 0],
  ["TL028", "Yiğit Ateş", "MAVI", "zirve", 0],
];

const TEAMS: { key: string; name: string; leader: string }[] = [
  { key: "aslan", name: "Target Aslanları", leader: "TL001" },
  { key: "kartal", name: "Ege Kartalları", leader: "TL003" },
  { key: "yildiz", name: "Körfez Yıldızları", leader: "TL004" },
  { key: "zirve", name: "Zirve Takımı", leader: "TL005" },
  { key: "firtina", name: "Fırtına Takımı", leader: "TL012" },
];

// Aktiflik istisnaları
const PASSIVE = new Set(["TL027"]); // Ege Kartalları: pasif üye → 4 aktif kalır
const UNVERIFIED = new Set(["TL028"]); // Zirve: aktiflik onayı bekliyor

function rng(seed: number) {
  let s = seed;
  return () => ((s = (s * 1664525 + 1013904223) % 4294967296) / 4294967296);
}

export function buildDemoSeed() {
  const rand = rng(20261101);
  const competition: Competition = {
    id: COMP_ID,
    name: "Şampiyonlar Sezonu 2026–2027",
    slug: "sampiyonlar-sezonu-2026-2027",
    start_date: "2026-11-01",
    end_date: "2027-01-31",
    status: "active",
    rules: structuredClone(SEASON_2026_RULES),
    finalized_at: null,
    created_at: NOW,
  };
  const leagues: League[] = SEASON_2026_LEAGUES.map((l) => ({ ...l, id: `lg-${l.code.toLowerCase()}`, competition_id: COMP_ID }));
  const teams: Team[] = TEAMS.map((t) => ({ id: `tm-${t.key}`, competition_id: COMP_ID, name: t.name, leader_consultant_id: `c-${t.leader}` }));

  const consultants: Consultant[] = [];
  const participations: Participation[] = [];
  const transactions: Transaction[] = [];
  const totals: RevenueTotal[] = [];
  let txSeq = 1000;

  const mkTx = (cid: string, date: string, amount: number, extra: Partial<Transaction> = {}): Transaction => ({
    id: `tx-${txSeq}`,
    competition_id: COMP_ID,
    consultant_id: cid,
    external_ref: `ISL-2026-${txSeq++}`,
    transaction_date: date,
    amount,
    description: rand() > 0.5 ? "Konut satışı" : "Ticari satış",
    status: "completed",
    title_deed_transferred: true,
    office_share_collected: true,
    documents_verified: true,
    verified_by: "demo-admin",
    verified_at: `${date}T15:00:00.000Z`,
    voided: false,
    void_reason: null,
    source: "manual",
    import_batch_id: null,
    created_by: "demo-admin",
    created_at: `${date}T15:00:00.000Z`,
    updated_at: `${date}T15:00:00.000Z`,
    ...extra,
  });

  const days = ["2026-11-03", "2026-11-06", "2026-11-10", "2026-11-13", "2026-11-17", "2026-11-20", "2026-11-24", "2026-11-26"];

  for (const [code, name, league, team, target] of PEOPLE) {
    const id = `c-${code}`;
    consultants.push({ id, code, full_name: name, email: `${code.toLowerCase()}@demo.targetleague`, phone: null, photo_url: null, created_at: NOW });
    participations.push({
      id: `p-${code}`,
      competition_id: COMP_ID,
      consultant_id: id,
      league_id: `lg-${league.toLowerCase()}`,
      team_id: team ? `tm-${team}` : null,
      active_status: PASSIVE.has(code) ? "passive" : "active",
      active_verified: !UNVERIFIED.has(code),
      active_document_url: null,
      active_verified_by: UNVERIFIED.has(code) ? null : "demo-admin",
      active_verified_at: UNVERIFIED.has(code) ? null : NOW,
      prize_eligible: true,
      ineligible_reason: null,
    });

    if (code === "TL010") {
      // Toplam ciro kaydı örneği: 15 Kasım itibarıyla doğrulanmış toplam + sonrası işlemler
      totals.push({
        id: `tot-${code}`, competition_id: COMP_ID, consultant_id: id, verified_total: 900_000, completed_count: 2,
        approved_referrals: null, as_of_date: "2026-11-15", verified_confirmation: true, source: "manual", import_batch_id: null,
        note: "Muhasebe mutabakatı", created_by: "demo-admin", created_at: "2026-11-16T09:00:00.000Z", superseded: false,
      });
      transactions.push(mkTx(id, "2026-11-22", 520_000));
      continue;
    }
    if (target > 0) {
      const n = Math.max(1, Math.min(4, Math.round(target / 600_000)));
      let left = target;
      const picks = [...days].sort(() => rand() - 0.5).slice(0, n).sort();
      picks.forEach((d, i) => {
        const amt = i === n - 1 ? left : Math.round((target / n) * (0.8 + rand() * 0.4) / 10_000) * 10_000;
        left -= amt;
        transactions.push(mkTx(id, d, amt));
      });
    }
  }

  // Ciroya DAHİL EDİLMEYEN örnek kayıtlar (kural motoru testi)
  transactions.push(mkTx("c-TL002", "2026-11-25", 450_000, { status: "deposit", title_deed_transferred: false, description: "Kapora alındı" }));
  transactions.push(mkTx("c-TL006", "2026-11-27", 380_000, { status: "offer", title_deed_transferred: false, office_share_collected: false, documents_verified: false, description: "Teklif aşamasında" }));
  transactions.push(mkTx("c-TL011", "2026-11-26", 300_000, { status: "bank_entry", description: "Banka girişi yapıldı" }));
  transactions.push(mkTx("c-TL017", "2026-11-27", 210_000, { documents_verified: false, verified_by: null, verified_at: null, description: "Belgeler bekleniyor" }));
  transactions.push(mkTx("c-TL019", "2026-11-26", 160_000, { office_share_collected: false, description: "Ofis payı tahsil edilmedi" }));
  transactions.push(mkTx("c-TL020", "2026-10-28", 500_000, { description: "Yarışma öncesi işlem" }));

  const referrals: Referral[] = [];
  const addRef = (who: string, recruit: string, date: string, status: Referral["status"]) =>
    referrals.push({
      id: `ref-${referrals.length + 1}`, competition_id: COMP_ID, referrer_consultant_id: `c-${who}`, recruit_name: recruit,
      recruit_join_date: date, status, note: null, reviewed_by: status === "pending" ? null : "demo-admin",
      reviewed_at: status === "pending" ? null : `${date}T12:00:00.000Z`, created_by: "demo-admin", created_at: `${date}T10:00:00.000Z`,
    });
  ["Ahmet Yıldız", "Seda Kurt", "Mehmet Er", "Leyla Tan"].forEach((n, i) => addRef("TL008", n, `2026-11-0${i + 3}`, "approved"));
  ["Can Özer", "Elif Sarı", "Murat Bal"].forEach((n, i) => addRef("TL017", n, `2026-11-1${i + 1}`, "approved"));
  addRef("TL017", "Derya Ay", "2026-11-25", "pending");
  addRef("TL004", "Umut Gök", "2026-11-12", "approved");
  addRef("TL021", "Tuna Ilgaz", "2026-11-20", "rejected");

  // Kullanıcı hesapları (demo)
  const hash = bcrypt.hashSync(DEMO_PASSWORD, 8);
  const profiles: Profile[] = [
    { id: "demo-admin", email: DEMO_ADMIN_EMAIL, role: "admin", consultant_id: null, display_name: "Demo Yönetici", password_hash: hash },
    ...consultants.map((c) => ({ id: `u-${c.code}`, email: c.email!, role: "consultant" as const, consultant_id: c.id, display_name: c.full_name, password_hash: hash })),
  ];

  const base: Dataset = { competition, leagues, teams, consultants, participations, transactions, totals, referrals, decisions: [] };
  const cut = (d: string): Dataset => ({
    ...base,
    transactions: transactions.filter((t) => t.transaction_date <= d),
    totals: totals.filter((t) => t.as_of_date <= d),
    referrals: referrals.filter((r) => r.recruit_join_date <= d),
  });
  const snapshots: RankingSnapshot[] = [
    { id: "snap-w2", competition_id: COMP_ID, label: "2. Hafta (14 Kasım)", week_start: "2026-11-08", published_at: "2026-11-14T18:00:00.000Z", published_by: "Demo Yönetici", archived: true, data: computeStandings(cut("2026-11-14"), "2026-11-14") },
    { id: "snap-w3", competition_id: COMP_ID, label: "3. Hafta (21 Kasım)", week_start: "2026-11-15", published_at: "2026-11-21T18:00:00.000Z", published_by: "Demo Yönetici", archived: false, data: computeStandings(cut("2026-11-21"), "2026-11-21") },
  ];

  return {
    competitions: [competition],
    leagues,
    teams,
    consultants,
    participations,
    transactions,
    revenue_totals: totals,
    referrals,
    decisions: [],
    ranking_snapshots: snapshots,
    import_batches: [],
    audit_log: [
      { id: "audit-seed", competition_id: COMP_ID, actor_id: "system", actor_name: "Sistem", action: "demo.seed", entity: "competition", entity_id: COMP_ID, before: null, after: { note: "Demo verileri yüklendi" }, at: NOW },
    ],
    profiles,
  };
}
