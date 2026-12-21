import type { ConsultantStanding, StandingsResult } from "./engine/types";

/**
 * Rozetler — tamamen hesaplanır (veritabanında saklanmaz). Kaynak: canlı sıralama +
 * yayınlanmış haftalık sıralamalar. Ciro/işlem kuralları yarışma motorundan gelir,
 * yani yalnızca doğrulanmış işlemler rozet kazandırır.
 */
export interface BadgeDef {
  id: string;
  icon: string;
  title: string;
  /** Nasıl kazanılır */
  how: string;
}

export interface EarnedBadge extends BadgeDef {
  /** Kazanılma gerekçesi (ör. "Gladyatör Lig 1.si") */
  detail?: string;
}

export const BADGES: BadgeDef[] = [
  { id: "ilk-islem", icon: "🎯", title: "İlk İşlem", how: "Sezonun ilk doğrulanmış işlemini yap" },
  { id: "bes-islem", icon: "🔥", title: "5 İşlem", how: "Sezonda 5 doğrulanmış işleme ulaş" },
  { id: "on-islem", icon: "⚡", title: "10 İşlem Ustası", how: "Sezonda 10 doğrulanmış işleme ulaş" },
  { id: "milyon", icon: "💎", title: "Milyon Kulübü", how: "1.000.000 TL ciroyu geç" },
  { id: "baraj", icon: "🎟️", title: "Ödül Barajı", how: "Liginin minimum ciro barajını geç" },
  { id: "sampiyon-baraj", icon: "💰", title: "Şampiyonluk Barajı", how: "Ofis şampiyonluğu barajını geç" },
  { id: "lig-lideri", icon: "🥇", title: "Lig Lideri", how: "Liginde 1. sıraya yerleş" },
  { id: "ofis-lideri", icon: "👑", title: "Ofis Lideri", how: "Tüm ofiste 1. sıraya yerleş" },
  { id: "yukselen", icon: "🚀", title: "Haftanın Yükselen Yıldızı", how: "Son haftalık yayından bu yana en çok ciro ekleyen ol" },
  { id: "istikrar", icon: "📈", title: "İstikrar", how: "Üst üste 3 haftalık yayında liginde ilk 3'te ol" },
  { id: "referans", icon: "🤝", title: "Referans Ustası", how: "Referans ödülü için gereken yeni danışman sayısına ulaş" },
  { id: "takim", icon: "🛡️", title: "Takım Oyuncusu", how: "Takımınla tüm takım ödülü şartlarını sağla" },
  { id: "portfoy", icon: "🏠", title: "Portföy Gücü", how: "10 veya daha fazla aktif ilana ulaş" },
];

const def = (id: string) => BADGES.find((b) => b.id === id)!;
const nf = (n: number) => new Intl.NumberFormat("tr-TR", { maximumFractionDigits: 0 }).format(n);

/** @param snapshots yayınlanmış haftalık sıralamalar, EN YENİ ÖNCE */
export function computeBadges(st: StandingsResult, snapshots: StandingsResult[] = []): Record<string, EarnedBadge[]> {
  const out: Record<string, EarnedBadge[]> = {};
  const give = (id: string, badgeId: string, detail?: string) => (out[id] ??= []).push({ ...def(badgeId), detail });
  const officeMin = st.office.minRevenue;

  // Haftanın yükselen yıldızı: son yayından bu yana en büyük ciro artışı (eşitlikte hepsi)
  const last = snapshots[0];
  let risers: string[] = [];
  let riseAmt = 0;
  if (last) {
    for (const c of st.consultants) {
      const old = last.consultants.find((o) => o.consultantId === c.consultantId)?.revenue ?? 0;
      const d = c.revenue - old;
      if (d > riseAmt) { riseAmt = d; risers = [c.consultantId]; }
      else if (d === riseAmt && d > 0) risers.push(c.consultantId);
    }
  }

  const leagueName = (c: ConsultantStanding) => c.leagueName ?? "Lig";
  for (const c of st.consultants) {
    if (c.txCount >= 1) give(c.consultantId, "ilk-islem");
    if (c.txCount >= 5) give(c.consultantId, "bes-islem", `${String(c.txCount).replace(".", ",")} işlem`);
    if (c.txCount >= 10) give(c.consultantId, "on-islem", `${String(c.txCount).replace(".", ",")} işlem`);
    if (c.revenue >= 1_000_000) give(c.consultantId, "milyon", `${nf(c.revenue)} TL`);
    if (c.meetsLeagueMin && c.leagueMin) give(c.consultantId, "baraj", `${leagueName(c)} · ${nf(c.leagueMin)} TL`);
    if (officeMin > 0 && c.revenue >= officeMin) give(c.consultantId, "sampiyon-baraj", `${nf(officeMin)} TL`);
    if (c.revenue > 0 && c.leagueRank === 1) give(c.consultantId, "lig-lideri", leagueName(c));
    if (c.revenue > 0 && c.officeRank === 1) give(c.consultantId, "ofis-lideri");
    if (risers.includes(c.consultantId)) give(c.consultantId, "yukselen", `+${nf(riseAmt)} TL · ${last.generatedAt.slice(0, 10).split("-").reverse().join(".")} sonrası`);
    if (snapshots.length >= 3 && snapshots.slice(0, 3).every((s) => { const r = s.consultants.find((o) => o.consultantId === c.consultantId); return !!r && r.revenue > 0 && r.leagueRank != null && r.leagueRank <= 3; }))
      give(c.consultantId, "istikrar", "Son 3 haftalık yayında ilk 3");
    if ((c.activeListings ?? 0) >= 10) give(c.consultantId, "portfoy", `${c.activeListings} aktif ilan`);
  }
  for (const r of st.referrals) if (r.qualifies) give(r.consultantId, "referans", `${r.count} yeni danışman`);
  for (const t of st.teams) if (t.eligible) for (const id of t.rewardMemberIds) give(id, "takim", t.name);

  // Katalog sırasına göre
  for (const id of Object.keys(out)) out[id].sort((a, b) => BADGES.indexOf(def(a.id)) - BADGES.indexOf(def(b.id)));
  return out;
}

const PRIORITY = ["ofis-lideri", "lig-lideri", "yukselen", "sampiyon-baraj", "milyon", "istikrar", "baraj", "referans", "takim", "on-islem", "bes-islem", "portfoy", "ilk-islem"];

/** Sıralama tablosunda gösterilecek en değerli rozetler */
export function topBadges(list: EarnedBadge[] | undefined, n = 3) {
  return [...(list ?? [])].sort((a, b) => PRIORITY.indexOf(a.id) - PRIORITY.indexOf(b.id)).slice(0, n);
}
