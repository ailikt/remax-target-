/**
 * EXCEL / CSV VERİ AKTARIMI
 * - "Toplam ciro aktarımı" ve "Yeni işlem aktarımı" tamamen ayrı akışlardır.
 * - Önce ön izleme üretilir (veritabanı değişmez), yönetici onayıyla uygulanır.
 * - Aynı dosya (SHA-256) ikinci kez uygulanamaz; aynı işlem numarası ikinci kez eklenemez.
 */
import crypto from "node:crypto";
import { getStore } from "../data";
import { latestTotal, transactionEligibility } from "../engine/engine";
import type { ImportBatch, Participation, RevenueTotal, Transaction } from "../types";
import { audit, type Actor } from "./audit";
import { loadDataset } from "./competition";
import {
  TOTALS_COLUMNS, TX_COLUMNS, norm, parseActive, parseAmount, parseBool, parseDate, parseInt0, parseSheet, parseTxStatus,
} from "./spreadsheet";

export type RowStatus = "update" | "new" | "unchanged" | "duplicate" | "error" | "unmatched";

export interface PreviewRow {
  row: number;
  status: RowStatus;
  code: string;
  name: string;
  consultantId: string | null;
  messages: string[];
  warnings: string[];
  changes: { field: string; from: string | number | null; to: string | number | null }[];
  payload?: Record<string, unknown>;
}

export interface ImportPreview {
  kind: "totals" | "transactions";
  fileName: string;
  missingColumns: string[];
  asOfDate?: string;
  activeVerified?: boolean;
  rows: PreviewRow[];
  summary: Record<RowStatus, number> & { applicable: number };
  duplicateFileOf: string | null;
}

function summarize(rows: PreviewRow[]) {
  const s = { update: 0, new: 0, unchanged: 0, duplicate: 0, error: 0, unmatched: 0, applicable: 0 };
  rows.forEach((r) => s[r.status]++);
  s.applicable = s.update + s.new;
  return s;
}

export const fileHash = (buf: Buffer) => crypto.createHash("sha256").update(buf).digest("hex");

async function duplicateFile(competitionId: string, kind: string, hash: string) {
  const prev = (await getStore().list("import_batches", { competition_id: competitionId, file_hash: hash })).find((b) => b.status === "applied" && b.kind === kind);
  return prev ? `${prev.file_name} (${new Date(prev.applied_at!).toLocaleString("tr-TR", { timeZone: "Europe/Istanbul" })})` : null;
}

// ---------------------------------------------------------------- TOPLAM CİRO
export async function previewTotals(competitionId: string, buf: Buffer, fileName: string, opts: { asOfDate: string; verifiedConfirmation: boolean; activeVerified: boolean }): Promise<ImportPreview> {
  if (!opts.verifiedConfirmation) throw new Error("Toplamların doğrulanmış yarışma cirosu olduğunu onaylamanız zorunludur.");
  const ds = await loadDataset(competitionId);
  if (opts.asOfDate < ds.competition.start_date || opts.asOfDate > ds.competition.end_date) throw new Error("Geçerlilik tarihi yarışma dönemi içinde olmalı.");
  const allConsultants = await getStore().list("consultants");
  const { rows, missing } = await parseSheet(buf, fileName, TOTALS_COLUMNS);
  const required = ["Danışman Kodu", "Toplam Sezon Cirosu"];
  if (missing.some((m) => required.includes(m))) throw new Error(`Zorunlu sütunlar eksik: ${missing.filter((m) => required.includes(m)).join(", ")}`);

  const seen = new Set<string>();
  const out: PreviewRow[] = [];
  for (const r of rows) {
    const code = String(r.code ?? "").trim().toUpperCase();
    const pr: PreviewRow = { row: r.__row, status: "unchanged", code, name: String(r.name ?? ""), consultantId: null, messages: [], warnings: [], changes: [] };
    out.push(pr);
    if (!code) { pr.status = "error"; pr.messages.push("Danışman kodu boş"); continue; }
    if (seen.has(code)) { pr.status = "duplicate"; pr.messages.push("Bu danışman kodu dosyada birden fazla kez geçiyor"); continue; }
    seen.add(code);
    const person = allConsultants.find((c) => c.code.toUpperCase() === code);
    const part = person && ds.participations.find((p) => p.consultant_id === person.id);
    if (!person || !part) { pr.status = "unmatched"; pr.messages.push(person ? "Danışman bu yarışmaya kayıtlı değil" : "Danışman kodu sistemde bulunamadı"); continue; }
    pr.consultantId = person.id;
    if (pr.name && norm(pr.name) !== norm(person.full_name)) pr.warnings.push(`Ad soyad eşleşmiyor (sistem: ${person.full_name})`);
    pr.name = person.full_name;

    const revenue = parseAmount(r.revenue);
    const txCount = r.txCount == null || r.txCount === "" ? null : parseInt0(r.txCount);
    const refs = r.referrals == null || r.referrals === "" ? null : parseInt0(r.referrals);
    const active = r.active == null || r.active === "" ? null : parseActive(r.active);
    if (revenue === null || revenue < 0) { pr.status = "error"; pr.messages.push("Toplam sezon cirosu geçersiz"); continue; }
    if (txCount !== null && Number.isNaN(txCount)) { pr.status = "error"; pr.messages.push("İşlem sayısı tam sayı olmalı"); continue; }
    if (refs !== null && Number.isNaN(refs)) { pr.status = "error"; pr.messages.push("Referans sayısı tam sayı olmalı"); continue; }
    if (r.active != null && r.active !== "" && active === null) { pr.status = "error"; pr.messages.push("Aktiflik durumu 'Aktif' veya 'Pasif' olmalı"); continue; }
    if (revenue > 0 && txCount === 0) pr.warnings.push("Ciro var fakat işlem sayısı 0");

    // Lig / takım yalnızca kontrol amaçlı — lig yarışma boyunca sabittir
    const league = ds.leagues.find((l) => l.id === part.league_id);
    if (r.league && league && norm(String(r.league)).replace(/lig$/, "") !== norm(league.name).replace(/lig$/, "") && norm(String(r.league)) !== norm(league.code))
      pr.warnings.push(`Lig farklı (resmi lig: ${league.name}). Lig 1 Kasım itibarıyla sabittir; aktarımla değiştirilmez.`);
    const team = ds.teams.find((t) => t.id === part.team_id);
    if (r.team && norm(String(r.team)) !== norm(team?.name ?? "")) pr.warnings.push(`Takım farklı (sistem: ${team?.name ?? "—"}). Takım ataması Danışmanlar ekranından yapılır.`);

    const cur = latestTotal(ds.totals, person.id);
    if (cur && opts.asOfDate < cur.as_of_date) { pr.status = "error"; pr.messages.push(`Daha yeni tarihli (${cur.as_of_date}) bir toplam kaydı mevcut`); continue; }
    // Geçerlilik tarihi itibarıyla sistemdeki mevcut (etkin) değerler
    const period = { start: ds.competition.start_date, end: ds.competition.end_date };
    const txUpTo = ds.transactions.filter((t) => t.consultant_id === person.id && transactionEligibility(t, period).eligible && t.transaction_date <= opts.asOfDate);
    const curTxSum = txUpTo.reduce((s, t) => s + t.amount, 0);
    const newer = txUpTo.filter((t) => !cur || t.transaction_date > cur.as_of_date);
    const prevRevenue = (cur?.verified_total ?? 0) + newer.reduce((s, t) => s + t.amount, 0);
    const prevCount = (cur?.completed_count ?? 0) + newer.length;
    const refsUpTo = ds.referrals.filter((x) => x.referrer_consultant_id === person.id && x.status === "approved" && x.recruit_join_date >= period.start && x.recruit_join_date <= opts.asOfDate);
    const prevRefs = cur?.approved_referrals != null ? cur.approved_referrals + refsUpTo.filter((x) => x.recruit_join_date > cur.as_of_date).length : refsUpTo.length;
    if (Math.abs(revenue - prevRevenue) >= 0.005) pr.changes.push({ field: "Toplam sezon cirosu", from: prevRevenue, to: revenue });
    if (txCount !== null && txCount !== prevCount) pr.changes.push({ field: "Tamamlanmış işlem", from: prevCount, to: txCount });
    if (refs !== null && refs !== prevRefs) pr.changes.push({ field: "Onaylı referans", from: prevRefs, to: refs });
    if (active && active !== part.active_status) pr.changes.push({ field: "Aktiflik", from: part.active_status === "active" ? "Aktif" : "Pasif", to: active === "active" ? "Aktif" : "Pasif" });
    if (!cur && curTxSum > 0) pr.warnings.push(`Bu toplam, ${opts.asOfDate} tarihine kadarki kayıtlı ${curTxSum.toLocaleString("tr-TR")} TL işlem cirosunun YERİNE geçer (çift sayım yapılmaz).`);
    if (curTxSum > revenue) pr.warnings.push("Girilen toplam, sistemdeki doğrulanmış işlem toplamından düşük");
    pr.status = pr.changes.length ? "update" : "unchanged";
    if (!pr.changes.length) pr.messages.push("Değişiklik yok — atlanacak");
    pr.payload = { consultantId: person.id, participationId: part.id, revenue, txCount: txCount ?? prevCount, refs, active };
  }

  return {
    kind: "totals", fileName, missingColumns: missing, asOfDate: opts.asOfDate, activeVerified: opts.activeVerified, rows: out,
    summary: summarize(out), duplicateFileOf: await duplicateFile(competitionId, "totals", fileHash(buf)),
  };
}

// ---------------------------------------------------------------- İŞLEM AKTARIMI
export async function previewTransactions(competitionId: string, buf: Buffer, fileName: string): Promise<ImportPreview> {
  const ds = await loadDataset(competitionId);
  const allConsultants = await getStore().list("consultants");
  const { rows, missing } = await parseSheet(buf, fileName, TX_COLUMNS);
  const required = ["İşlem No", "Danışman Kodu", "İşlem Tarihi", "Ciro (TL)", "Durum"];
  const miss = missing.filter((m) => required.includes(m));
  if (miss.length) throw new Error(`Zorunlu sütunlar eksik: ${miss.join(", ")}`);
  const existing = new Map(ds.transactions.map((t) => [t.external_ref.trim().toUpperCase(), t]));
  const seen = new Set<string>();
  const period = { start: ds.competition.start_date, end: ds.competition.end_date };
  const out: PreviewRow[] = [];
  for (const r of rows) {
    const ref = String(r.ref ?? "").trim().toUpperCase();
    const code = String(r.code ?? "").trim().toUpperCase();
    const pr: PreviewRow = { row: r.__row, status: "new", code, name: "", consultantId: null, messages: [], warnings: [], changes: [] };
    out.push(pr);
    if (!ref) { pr.status = "error"; pr.messages.push("İşlem numarası boş — tekrar eklemeyi önlemek için zorunludur"); continue; }
    if (seen.has(ref)) { pr.status = "duplicate"; pr.messages.push(`İşlem no ${ref} dosyada tekrar ediyor`); continue; }
    seen.add(ref);
    if (existing.has(ref)) { pr.status = "duplicate"; pr.messages.push(`İşlem no ${ref} zaten kayıtlı — ikinci kez eklenmez`); continue; }
    const person = allConsultants.find((c) => c.code.toUpperCase() === code);
    const part = person && ds.participations.find((p) => p.consultant_id === person.id);
    if (!person || !part) { pr.status = "unmatched"; pr.messages.push(person ? "Danışman bu yarışmaya kayıtlı değil" : "Danışman kodu bulunamadı"); continue; }
    pr.consultantId = person.id;
    pr.name = person.full_name;
    const date = parseDate(r.date);
    const amount = parseAmount(r.amount);
    const status = parseTxStatus(r.status);
    const deed = parseBool(r.deed) ?? false;
    const share = parseBool(r.share) ?? false;
    const docs = parseBool(r.docs) ?? false;
    if (!date) { pr.status = "error"; pr.messages.push("İşlem tarihi geçersiz (GG.AA.YYYY)"); continue; }
    if (amount === null || amount <= 0) { pr.status = "error"; pr.messages.push("Ciro tutarı geçersiz"); continue; }
    if (!status) { pr.status = "error"; pr.messages.push("Durum geçersiz (Tamamlandı / Kapora / Banka girişi / Teklif / Tamamlanmadı / İptal)"); continue; }
    const el = transactionEligibility({ status, title_deed_transferred: deed, office_share_collected: share, documents_verified: docs, voided: false, transaction_date: date, amount }, period);
    const tot = latestTotal(ds.totals, person.id);
    if (!el.eligible) pr.warnings.push(`Kaydedilir ancak ciroya DAHİL EDİLMEZ: ${el.reasons.join("; ")}`);
    else if (tot && date <= tot.as_of_date) pr.warnings.push(`${tot.as_of_date} tarihli toplam ciro kaydının kapsamında — ciroya ayrıca eklenmez (çift sayım engeli)`);
    pr.changes.push({ field: "Ciro", from: null, to: amount });
    pr.payload = { ref, consultantId: person.id, date, amount, status, deed, share, docs, desc: r.desc ? String(r.desc) : null, eligible: el.eligible };
  }
  return { kind: "transactions", fileName, missingColumns: missing, rows: out, summary: summarize(out), duplicateFileOf: await duplicateFile(competitionId, "transactions", fileHash(buf)) };
}

export async function createPreviewBatch(actor: Actor, competitionId: string, buf: Buffer, preview: ImportPreview): Promise<ImportBatch> {
  const batch: ImportBatch = {
    id: crypto.randomUUID(), competition_id: competitionId, kind: preview.kind, file_name: preview.fileName, file_hash: fileHash(buf),
    status: "preview", preview, created_by: actor.id, created_at: new Date().toISOString(), applied_at: null,
  };
  await getStore().insert("import_batches", [batch]);
  return batch;
}

export async function applyBatch(actor: Actor, batchId: string) {
  const s = getStore();
  const batch = await s.get("import_batches", batchId);
  if (!batch) throw new Error("Aktarım bulunamadı");
  if (batch.status !== "preview") throw new Error("Bu aktarım zaten uygulanmış veya iptal edilmiş");
  const dup = await duplicateFile(batch.competition_id, batch.kind, batch.file_hash);
  if (dup) throw new Error(`Bu dosya daha önce uygulandı: ${dup}. Aynı dosya ikinci kez uygulanamaz.`);
  const preview = batch.preview as ImportPreview;
  const now = new Date().toISOString();
  let applied = 0;
  const ds = await loadDataset(batch.competition_id);

  if (batch.kind === "totals") {
    const totals: RevenueTotal[] = [];
    for (const r of preview.rows) {
      if (r.status !== "update" || !r.payload) continue;
      const p = r.payload as { consultantId: string; participationId: string; revenue: number; txCount: number; refs: number | null; active: "active" | "passive" | null };
      for (const old of ds.totals.filter((t) => t.consultant_id === p.consultantId && !t.superseded)) await s.update("revenue_totals", old.id, { superseded: true });
      totals.push({
        id: crypto.randomUUID(), competition_id: batch.competition_id, consultant_id: p.consultantId, verified_total: p.revenue,
        completed_count: p.txCount, approved_referrals: p.refs, as_of_date: preview.asOfDate!, verified_confirmation: true,
        source: "import", import_batch_id: batch.id, note: `Toplu aktarım: ${batch.file_name}`, created_by: actor.id, created_at: now, superseded: false,
      });
      const part = ds.participations.find((x) => x.id === p.participationId);
      if (p.active && part && p.active !== part.active_status) {
        const patch: Partial<Participation> = { active_status: p.active, active_verified: !!preview.activeVerified, active_verified_by: preview.activeVerified ? actor.id : null, active_verified_at: preview.activeVerified ? now : null };
        await s.update("participations", part.id, patch);
      }
      applied++;
    }
    await s.insert("revenue_totals", totals);
  } else {
    const existing = new Set(ds.transactions.map((t) => t.external_ref.trim().toUpperCase()));
    const txs: Transaction[] = [];
    for (const r of preview.rows) {
      if (r.status !== "new" || !r.payload) continue;
      const p = r.payload as { ref: string; consultantId: string; date: string; amount: number; status: Transaction["status"]; deed: boolean; share: boolean; docs: boolean; desc: string | null };
      if (existing.has(p.ref)) continue; // ön izleme sonrası eklenmiş olabilir
      existing.add(p.ref);
      txs.push({
        id: crypto.randomUUID(), competition_id: batch.competition_id, consultant_id: p.consultantId, external_ref: p.ref, transaction_date: p.date,
        amount: p.amount, description: p.desc, status: p.status, title_deed_transferred: p.deed, office_share_collected: p.share, documents_verified: p.docs,
        verified_by: p.docs ? actor.id : null, verified_at: p.docs ? now : null, voided: false, void_reason: null, source: "import",
        import_batch_id: batch.id, created_by: actor.id, created_at: now, updated_at: now,
      });
      applied++;
    }
    await s.insert("transactions", txs);
  }
  await s.update("import_batches", batch.id, { status: "applied", applied_at: now });
  await audit(actor, `import.${batch.kind}.apply`, "import_batch", batch.id, null, { file: batch.file_name, applied, summary: preview.summary }, batch.competition_id);
  return { applied };
}

export async function cancelBatch(actor: Actor, batchId: string) {
  const s = getStore();
  const b = await s.get("import_batches", batchId);
  if (!b || b.status !== "preview") return;
  await s.update("import_batches", batchId, { status: "cancelled" });
  await audit(actor, `import.${b.kind}.cancel`, "import_batch", batchId, null, { file: b.file_name }, b.competition_id);
}
