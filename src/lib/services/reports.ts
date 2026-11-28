import fs from "node:fs";
import path from "node:path";
import PDFDocument from "pdfkit";
import { getStore } from "../data";
import { transactionEligibility } from "../engine/engine";
import type { CategoryResult, StandingsResult } from "../engine/types";
import { TX_STATUS_LABELS } from "../defaults";
import { dateTimeTr, dateTr, tl } from "../format";
import type { Competition } from "../types";
import { buildWorkbook, type Cell } from "./spreadsheet";
import { getStandings } from "./competition";

const STATUS: Record<string, string> = {
  leader: "Güncel lider", winner: "Kazanan", no_candidate: "Şartı sağlayan yok — ödül verilmez",
  tie_pending_decision: "Eşitlik — yönetim kararı bekleniyor", awaiting_dependency: "Ofis şampiyonu kararına bağlı",
};

export async function resolveReport(competitionId: string, snapshotId?: string | null) {
  const { ds, st } = await getStandings(competitionId);
  if (snapshotId) {
    const snap = await getStore().get("ranking_snapshots", snapshotId);
    if (snap && snap.competition_id === competitionId) return { ds, st: snap.data, label: snap.label };
  }
  return { ds, st, label: `Güncel durum (${dateTimeTr(new Date().toISOString())})` };
}

function catName(st: StandingsResult, c: CategoryResult) {
  const id = c.winnerId;
  if (!id) return c.tiedIds.map((t) => st.consultants.find((x) => x.consultantId === t)?.name ?? st.teams.find((x) => x.teamId === t)?.name).join(" / ") || "—";
  return st.consultants.find((x) => x.consultantId === id)?.name ?? st.teams.find((x) => x.teamId === id)?.name ?? "—";
}

export async function excelReport(competitionId: string, snapshotId?: string | null) {
  const { ds, st, label } = await resolveReport(competitionId, snapshotId);
  const comp = ds.competition;
  const period = { start: comp.start_date, end: comp.end_date };
  const cats = [st.office, ...st.leagues, st.teamCategory];
  const audits = (await getStore().list("audit_log", { competition_id: competitionId })).sort((a, b) => (a.at < b.at ? 1 : -1));
  return buildWorkbook([
    {
      name: "Ödül Durumu",
      columns: [{ header: "Kategori", width: 26 }, { header: "Durum", width: 36 }, { header: "Lider / Kazanan", width: 30 }, { header: "Ciro", width: 18 }, { header: "Minimum", width: 16 }, { header: "Ödül", width: 40 }, { header: "Not", width: 70 }],
      rows: [
        ...cats.map((c): Cell[] => [c.title, STATUS[c.status], catName(st, c), c.candidates[0] && c.winnerId ? c.candidates.find((x) => x.id === c.winnerId)?.revenue ?? null : null, c.minRevenue, c.prize, [c.transferNote, c.note].filter(Boolean).join(" ")]),
        ...st.referrals.filter((r) => r.qualifies).map((r): Cell[] => ["Referans Ödülü", "Şartı sağladı", r.name, null, st.referralMin, comp.rules.referral.prize, `${r.count} onaylı referans`]),
        [], [`Rapor: ${label}`], [`Yarışma: ${comp.name} (${dateTr(comp.start_date)} – ${dateTr(comp.end_date)})`],
        [st.phase === "finalized" ? "Sonuçlar kesinleşmiştir." : "Sezon kesinleşmediği için gösterilenler güncel liderlerdir, kesin kazanan değildir."],
      ],
    },
    {
      name: "Ofis Sıralaması",
      columns: [{ header: "Ofis Sıra", width: 10 }, { header: "Kod", width: 10 }, { header: "Ad Soyad", width: 26 }, { header: "Lig", width: 16 }, { header: "Lig Sıra", width: 10 }, { header: "Takım", width: 22 }, { header: "Ciro", width: 16 }, { header: "İşlem", width: 8 }, { header: "Lig Min. %", width: 12 }, { header: "Referans", width: 10 }, { header: "Aktiflik", width: 18 }, { header: "Ödüle Uygun", width: 12 }],
      rows: st.consultants.map((c) => [c.officeRank, c.code, c.name, c.leagueName, c.leagueRank, c.teamName, c.revenue, c.txCount, Math.round(c.progressPct), c.referralCount, c.activeStatus === "passive" ? "Pasif" : c.activeVerified ? "Aktif (doğrulandı)" : "Aktif (onay bekliyor)", c.prizeEligible ? "Evet" : "Hayır"]),
    },
    {
      name: "Takımlar",
      columns: [{ header: "Sıra", width: 8 }, { header: "Takım", width: 24 }, { header: "Lider", width: 24 }, { header: "Aktif Üye", width: 10 }, { header: "İşlem Yapan", width: 12 }, { header: "Gerekli", width: 10 }, { header: "Takım Cirosu", width: 16 }, { header: "Ödüle Uygun", width: 12 }, { header: "Ödül Alacak Üyeler", width: 60 }],
      rows: st.teams.map((t) => [t.rank, t.name, t.leaderName, t.activeCount, t.transactingCount, t.requiredTransacting, t.revenue, t.eligible ? "Evet" : "Hayır", t.members.filter((m) => m.counted).map((m) => m.name).join(", ")]),
    },
    {
      name: "İşlemler",
      columns: [{ header: "İşlem No", width: 16 }, { header: "Danışman", width: 24 }, { header: "Tarih", width: 12 }, { header: "Tutar", width: 14 }, { header: "Durum", width: 14 }, { header: "Tapu", width: 8 }, { header: "Ofis Payı", width: 10 }, { header: "Belge", width: 8 }, { header: "Ciroya Dahil", width: 12 }, { header: "Neden", width: 50 }, { header: "Kaynak", width: 10 }],
      rows: ds.transactions.map((t) => {
        const el = transactionEligibility(t, period);
        return [t.external_ref, ds.consultants.find((c) => c.id === t.consultant_id)?.full_name ?? "", t.transaction_date, t.amount, TX_STATUS_LABELS[t.status], t.title_deed_transferred ? "Evet" : "Hayır", t.office_share_collected ? "Evet" : "Hayır", t.documents_verified ? "Evet" : "Hayır", el.eligible ? "Evet" : "Hayır", el.reasons.join("; "), t.source === "import" ? "Aktarım" : "Manuel"];
      }),
    },
    {
      name: "Değişiklik Kayıtları",
      columns: [{ header: "Tarih", width: 20 }, { header: "Yönetici", width: 22 }, { header: "İşlem", width: 28 }, { header: "Kayıt", width: 18 }, { header: "Kayıt ID", width: 38 }],
      rows: audits.map((a) => [dateTimeTr(a.at), a.actor_name, a.action, a.entity, a.entity_id]),
    },
  ]);
}

function fontPath(bold = false) {
  return path.join(process.cwd(), "assets", "fonts", bold ? "DejaVuSans-Bold.ttf" : "DejaVuSans.ttf");
}

export async function pdfReport(competitionId: string, snapshotId?: string | null): Promise<Buffer> {
  const { ds, st, label } = await resolveReport(competitionId, snapshotId);
  const comp: Competition = ds.competition;
  const doc = new PDFDocument({ size: "A4", margin: 40, info: { Title: `TARGET LEAGUE — ${comp.name}`, Author: "RE/MAX Target İzmir" } });
  doc.registerFont("R", fs.readFileSync(fontPath()));
  doc.registerFont("B", fs.readFileSync(fontPath(true)));
  const chunks: Buffer[] = [];
  doc.on("data", (c: Buffer) => chunks.push(c));
  const done = new Promise<Buffer>((res) => doc.on("end", () => res(Buffer.concat(chunks))));
  const NAVY = "#0a1733", GOLD = "#b8932a", RED = "#dc1c2e";

  const header = () => {
    doc.rect(0, 0, doc.page.width, 70).fill(NAVY);
    doc.fillColor(GOLD).font("B").fontSize(20).text("TARGET", 40, 22, { continued: true }).fillColor("white").text(" LEAGUE");
    doc.font("R").fontSize(9).fillColor("#cccccc").text(`RE/MAX Target İzmir · ${comp.name}`, 40, 46);
    doc.fillColor("black").moveDown();
    doc.y = 90;
  };
  const h2 = (t: string) => {
    if (doc.y > 720) { doc.addPage(); header(); }
    doc.moveDown(0.6).font("B").fontSize(13).fillColor(NAVY).text(t, 40).moveTo(40, doc.y + 2).lineTo(555, doc.y + 2).strokeColor(GOLD).lineWidth(1).stroke();
    doc.moveDown(0.5).fillColor("black").font("R").fontSize(9);
  };
  const table = (cols: { h: string; w: number; align?: "left" | "right" }[], rows: (string | number | null)[][]) => {
    const draw = (vals: (string | number | null)[], bold = false, fill?: string) => {
      if (doc.y > 770) { doc.addPage(); header(); }
      const y = doc.y;
      if (fill) doc.rect(40, y - 2, 515, 14).fill(fill).fillColor("black");
      let x = 40;
      doc.font(bold ? "B" : "R").fontSize(8);
      vals.forEach((v, i) => { doc.text(v === null ? "—" : String(v), x + 2, y, { width: cols[i].w - 4, align: cols[i].align ?? "left", lineBreak: false, ellipsis: true }); x += cols[i].w; });
      doc.y = y + 14;
    };
    draw(cols.map((c) => c.h), true, "#efe6c8");
    rows.forEach((r, i) => draw(r, false, i % 2 ? "#f6f6f8" : undefined));
  };

  header();
  doc.font("B").fontSize(16).fillColor(NAVY).text(label);
  doc.font("R").fontSize(9).fillColor("#444").text(`Yarışma dönemi: ${dateTr(comp.start_date)} – ${dateTr(comp.end_date)} · Kalan gün: ${st.daysLeft}`);
  doc.fillColor(st.phase === "finalized" ? NAVY : RED).font("B").text(st.phase === "finalized" ? "Sonuçlar kesinleşmiştir." : "Sezon kesinleşmedi: gösterilenler güncel liderlerdir, kesin kazanan değildir.");

  h2("Ödül durumu");
  table([{ h: "Kategori", w: 120 }, { h: "Durum", w: 150 }, { h: "Lider / Kazanan", w: 130 }, { h: "Ödül", w: 115 }],
    [st.office, ...st.leagues, st.teamCategory].map((c) => [c.title, STATUS[c.status], catName(st, c), c.prize]));
  [st.office, ...st.leagues, st.teamCategory].forEach((c) => { if (c.transferNote) doc.font("R").fontSize(8).fillColor("#555").text("↪ " + c.transferNote, 40); });
  const refQ = st.referrals.filter((r) => r.qualifies);
  doc.font("R").fontSize(8).fillColor("black").text(`Referans ödülü (min. ${st.referralMin}): ${refQ.length ? refQ.map((r) => `${r.name} (${r.count})`).join(", ") : "henüz şartı sağlayan yok"}`, 40);

  h2("Ofis sıralaması");
  table([{ h: "#", w: 25 }, { h: "Danışman", w: 140 }, { h: "Lig", w: 85 }, { h: "Lig #", w: 35 }, { h: "Takım", w: 110 }, { h: "Ciro", w: 85, align: "right" }, { h: "İşlem", w: 35, align: "right" }],
    st.consultants.map((c) => [c.officeRank, c.name, c.leagueName, c.leagueRank, c.teamName, tl(c.revenue), c.txCount]));

  for (const l of st.leagues) {
    h2(`${l.title} (min. ${tl(l.minRevenue)})`);
    table([{ h: "#", w: 30 }, { h: "Danışman", w: 200 }, { h: "Ciro", w: 120, align: "right" }, { h: "Minimum", w: 165 }],
      st.consultants.filter((c) => c.leagueId === l.leagueId).map((c) => [c.leagueRank, c.name, tl(c.revenue), c.meetsLeagueMin ? "Sağlandı" : `Kalan ${tl(c.remainingToMin)}`]));
  }

  h2(`Takımlar (min. ${tl(comp.rules.team.minRevenue)})`);
  table([{ h: "#", w: 25 }, { h: "Takım", w: 120 }, { h: "Lider", w: 110 }, { h: "Aktif", w: 40, align: "right" }, { h: "İşlem/Gerekli", w: 70, align: "right" }, { h: "Ciro", w: 85, align: "right" }, { h: "Uygun", w: 65 }],
    st.teams.map((t) => [t.rank, t.name, t.leaderName, t.activeCount, `${t.transactingCount}/${t.requiredTransacting}`, tl(t.revenue), t.eligible ? "Evet" : "Hayır"]));

  doc.moveDown().font("R").fontSize(7).fillColor("#777").text(`Oluşturulma: ${dateTimeTr(new Date().toISOString())} · Tüm hesaplamalar sunucu tarafında, yalnızca doğrulanmış işlemlerle yapılmıştır.`, 40);
  doc.end();
  return done;
}
