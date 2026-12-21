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
import { saveConsultant, saveTeam } from "./admin";
import { todayIso } from "../config";
import {
  CONSULTANT_IMPORT_KEYS, parseBool as parseYes, parseCount, consonants,
  TOTALS_COLUMNS, TX_COLUMNS, MYREMAX_TX_COLUMNS, norm, parseActive, parseAmount, parseBool, parseDate, parseInt0, parseSheet, parseTxStatus,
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
  kind: "totals" | "transactions" | "consultants";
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
    const txCount = r.txCount == null || r.txCount === "" ? null : parseCount(r.txCount);
    const refs = r.referrals == null || r.referrals === "" ? null : parseInt0(r.referrals);
    const active = r.active == null || r.active === "" ? null : parseActive(r.active);
    if (revenue === null || revenue < 0) { pr.status = "error"; pr.messages.push("Toplam sezon cirosu geçersiz"); continue; }
    if (txCount !== null && Number.isNaN(txCount)) { pr.status = "error"; pr.messages.push("İşlem sayısı geçersiz (ör. 2 veya 1,5)"); continue; }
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
export async function previewTransactions(competitionId: string, buf: Buffer, fileName: string, opts?: { vat?: "gross" | "net" }): Promise<ImportPreview> {
  const my = await parseSheet(buf, fileName, MYREMAX_TX_COLUMNS);
  if (!my.missing.some((m) => ["Gayrimenkul Danışmanları", "Toplam Hizmet Bedeli (KDV dahil)", "Kod", "İşlem Tarihi"].includes(m)))
    return previewMyremax(competitionId, buf, fileName, my.rows, opts?.vat ?? "gross");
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

/**
 * MyRE/MAX işlem dışa aktarımı. Bir işlemde birden fazla danışman varsa tutar ve işlem sayısı
 * danışmanlar arasında EŞİT bölünür; her pay ayrı kayıt olur (İşlem No = "Kod/Danışman Kodu"),
 * böylece aynı dosya tekrar yüklense de hiçbir pay iki kez eklenmez.
 * MyRE/MAX'te "Onaylandı" durumundaki işlem tamamlanmış, tapusu devredilmiş, ofis payı tahsil edilmiş
 * ve belgeleri doğrulanmış kabul edilir; diğer durumlar kaydedilir ama ciroya dahil edilmez.
 */
async function previewMyremax(competitionId: string, buf: Buffer, fileName: string, rows: Awaited<ReturnType<typeof parseSheet>>["rows"], vat: "gross" | "net"): Promise<ImportPreview> {
  const ds = await loadDataset(competitionId);
  const allConsultants = await getStore().list("consultants");
  const existing = new Set(ds.transactions.map((t) => t.external_ref.trim().toUpperCase()));
  const seen = new Set<string>();
  const period = { start: ds.competition.start_date, end: ds.competition.end_date };
  const byName = new Map(allConsultants.map((c) => [norm(c.full_name), c]));
  const tokens = (s: string) => s.toLocaleLowerCase("tr").split(/\s+/).map(norm).filter(Boolean);
  const findPerson = (name: string) => {
    const exact = byName.get(norm(name));
    if (exact) return exact;
    // İkinci ad / soyad farkları: adların tüm parçaları diğerinde geçiyorsa (tek eşleşme varsa) kabul et
    const t = tokens(name);
    const cands = allConsultants.filter((c) => { const ct = tokens(c.full_name); return ct.every((x) => t.includes(x)) || t.every((x) => ct.includes(x)); });
    return cands.length === 1 ? cands[0] : undefined;
  };
  const out: PreviewRow[] = [];
  for (const r of rows) {
    const kod = String(r.ref ?? "").trim().toUpperCase().replace(/\.0+$/, "");
    const names = String(r.names ?? "").split(/,|;|\s+ve\s+|\s*&\s*/i).map((x) => x.trim()).filter(Boolean);
    const date = parseDate(r.date);
    const gross = parseAmount(r.amount);
    const amountAll = gross === null ? null : vat === "net" ? Math.round((gross / 1.2) * 100) / 100 : gross;
    const countAll = parseAmount(r.count) ?? 1;
    const rawStatus = String(r.status ?? "").trim();
    const approved = /^onay(land[iı])?$/i.test(norm(rawStatus)) || norm(rawStatus) === "onaylandi";
    const status = approved ? "completed" : parseTxStatus(r.status) ?? (/redd|iptal/i.test(rawStatus) ? "cancelled" : "pending");
    const flags = approved;
    const base = (name: string): PreviewRow => ({ row: r.__row, status: "new", code: kod, name, consultantId: null, messages: [], warnings: [], changes: [] });
    if (!kod) { const pr = base(names.join(", ")); pr.status = "error"; pr.messages.push("İşlem kodu (Kod) boş"); out.push(pr); continue; }
    if (!names.length) { const pr = base(""); pr.status = "error"; pr.messages.push("Danışman adı boş"); out.push(pr); continue; }
    for (const name of names) {
      const pr = base(name);
      out.push(pr);
      if (!date) { pr.status = "error"; pr.messages.push("İşlem tarihi geçersiz"); continue; }
      if (amountAll === null || amountAll <= 0) { pr.status = "error"; pr.messages.push("Hizmet bedeli geçersiz"); continue; }
      const person = findPerson(name);
      const part = person && ds.participations.find((p) => p.consultant_id === person.id);
      if (!person || !part) { pr.status = "unmatched"; pr.messages.push(person ? "Danışman bu yarışmaya kayıtlı değil" : `“${name}” sistemde bulunamadı (adı Danışmanlar sayfasındakiyle aynı olmalı)`); continue; }
      const ref = `${kod}/${person.code.toUpperCase()}`;
      pr.code = ref;
      pr.consultantId = person.id;
      pr.name = person.full_name;
      if (seen.has(ref)) { pr.status = "duplicate"; pr.messages.push(`İşlem ${kod} bu danışman için dosyada tekrar ediyor`); continue; }
      seen.add(ref);
      if (existing.has(ref)) { pr.status = "duplicate"; pr.messages.push(`İşlem ${kod} bu danışman için zaten kayıtlı — ikinci kez eklenmez`); continue; }
      const amount = Math.round((amountAll / names.length) * 100) / 100;
      const share = countAll / names.length;
      if (names.length > 1) pr.warnings.push(`Ortak işlem (${names.length} danışman): tutar eşit bölündü`);
      if (Math.abs(share - 1) > 1e-9) pr.warnings.push(`MyRE/MAX işlem sayısı bu danışman için ${String(share).replace(".", ",")}; sistem işlem olarak 1 sayar`);
      const el = transactionEligibility({ status, title_deed_transferred: flags, office_share_collected: flags, documents_verified: flags, voided: false, transaction_date: date, amount }, period);
      const tot = latestTotal(ds.totals, person.id);
      if (!approved) pr.warnings.push(`MyRE/MAX durumu “${rawStatus || "boş"}” — kaydedilir ama onaylanana kadar ciroya DAHİL EDİLMEZ`);
      else if (!el.eligible) pr.warnings.push(`Kaydedilir ancak ciroya DAHİL EDİLMEZ: ${el.reasons.join("; ")}`);
      else if (tot && date <= tot.as_of_date) pr.warnings.push(`${tot.as_of_date} tarihli toplam ciro kaydının kapsamında — ciroya ayrıca eklenmez (çift sayım engeli)`);
      pr.changes.push({ field: "Ciro", from: null, to: amount });
      const desc = [`MyRE/MAX ${kod}`, r.type ? String(r.type) : null, r.portfolio ? `Portföy ${r.portfolio}` : null, names.length > 1 ? `Ortak: ${names.join(", ")}` : null, vat === "net" ? "KDV hariç" : "KDV dahil"].filter(Boolean).join(" · ");
      pr.payload = { ref, consultantId: person.id, date, amount, status, deed: flags, share: flags, docs: flags, desc, eligible: el.eligible };
    }
  }
  return { kind: "transactions", fileName, missingColumns: [], rows: out, summary: summarize(out), duplicateFileOf: await duplicateFile(competitionId, "transactions", fileHash(buf)) };
}

// ---------------------------------------------------------------- TOPLU DANIŞMAN
/** Geçerlilik tarihi itibarıyla sistemdeki etkin ciro / işlem / referans (çift sayım olmadan) */
function effectiveAsOf(ds: Awaited<ReturnType<typeof loadDataset>>, consultantId: string, asOf: string) {
  const period = { start: ds.competition.start_date, end: ds.competition.end_date };
  const cur = latestTotal(ds.totals, consultantId);
  const txUpTo = ds.transactions.filter((t) => t.consultant_id === consultantId && transactionEligibility(t, period).eligible && t.transaction_date <= asOf);
  const newer = txUpTo.filter((t) => !cur || t.transaction_date > cur.as_of_date);
  const refsUpTo = ds.referrals.filter((x) => x.referrer_consultant_id === consultantId && x.status === "approved" && x.recruit_join_date >= period.start && x.recruit_join_date <= asOf);
  return {
    cur,
    txSum: txUpTo.reduce((s, t) => s + t.amount, 0),
    revenue: (cur?.verified_total ?? 0) + newer.reduce((s, t) => s + t.amount, 0),
    count: (cur?.completed_count ?? 0) + newer.length,
    refs: cur?.approved_referrals != null ? cur.approved_referrals + refsUpTo.filter((x) => x.recruit_join_date > cur.as_of_date).length : refsUpTo.length,
  };
}

// ---------------------------------------------------------------- TOPLU DANIŞMAN (+ isteğe bağlı ciro)
export interface ConsultantImportOptions { asOfDate: string; verifiedConfirmation: boolean }

export async function previewConsultants(competitionId: string, buf: Buffer, fileName: string, opts?: ConsultantImportOptions): Promise<ImportPreview> {
  const ds = await loadDataset(competitionId);
  const all = await getStore().list("consultants");
  const parsed = await parseSheet(buf, fileName, CONSULTANT_IMPORT_KEYS);
  const rows = parsed.rows;
  const missing = parsed.missing.filter((m) => m !== "Soyad");
  if (missing.includes("Ad Soyad")) throw new Error("Zorunlu sütun eksik: Ad Soyad (veya Ad + Soyad)");
  const has = (h: string) => !missing.includes(h);
  const hasTeam = has("Takım");
  const started = todayIso() >= ds.competition.start_date;
  const leagueOf = (v: string) => {
    const n = norm(v).replace(/lig$/, "");
    const exact = ds.leagues.find((l) => norm(l.name).replace(/lig$/, "") === n || norm(l.code) === n);
    if (exact) return exact;
    const c = consonants(n);
    const fuzzy = ds.leagues.filter((l) => consonants(norm(l.name).replace(/lig$/, "")) === c || consonants(l.code) === c);
    return fuzzy.length === 1 ? fuzzy[0] : null;
  };
  // Ciro sütununda değer varsa doğrulama onayı ve geçerlilik tarihi zorunlu
  const revenueUsed = has("Toplam Sezon Cirosu") && rows.some((r) => r.revenue !== null && String(r.revenue).trim() !== "");
  if (revenueUsed) {
    if (!opts?.verifiedConfirmation) throw new Error("Dosyada ciro var: ciroların doğrulanmış yarışma cirosu olduğunu onaylamanız zorunludur.");
    if (opts.asOfDate < ds.competition.start_date || opts.asOfDate > ds.competition.end_date) throw new Error("Ciro geçerlilik tarihi yarışma dönemi içinde olmalı.");
  }
  const asOf = opts?.asOfDate ?? todayIso();
  // Otomatik kod üretimi: TL + sıradaki numara
  const usedCodes = new Set(all.map((c) => c.code.toUpperCase()));
  let seq = 1;
  const nextCode = () => { while (usedCodes.has(`TL${String(seq).padStart(3, "0")}`)) seq++; const c = `TL${String(seq).padStart(3, "0")}`; usedCodes.add(c); return c; };

  const seenKeys = new Set<string>();
  const seenEmails = new Set<string>();
  const leaderOfTeam = new Map<string, string>();
  const out: PreviewRow[] = [];
  for (const r of rows) {
    let code = String(r.code ?? "").trim().toUpperCase();
    const name = [String(r.name ?? "").trim(), String(r.surname ?? "").trim()].filter(Boolean).join(" ").replace(/\s+/g, " ");
    const pr: PreviewRow = { row: r.__row, status: "new", code, name, consultantId: null, messages: [], warnings: [], changes: [] };
    out.push(pr);
    if (!name) { pr.status = "error"; pr.messages.push("Ad soyad boş"); continue; }
    const key = code || norm(name);
    if (seenKeys.has(key)) { pr.status = "duplicate"; pr.messages.push(code ? "Bu kod dosyada tekrar ediyor" : "Bu isim dosyada tekrar ediyor"); continue; }
    seenKeys.add(key);
    // Eşleştirme: önce kod, kod yoksa isim
    let existing = code ? all.find((c) => c.code.toUpperCase() === code) : undefined;
    if (!code) {
      const byName = all.filter((c) => norm(c.full_name) === norm(name));
      if (byName.length > 1) { pr.status = "error"; pr.messages.push("Sistemde aynı isimde birden fazla danışman var; Danışman Kodu sütunu ekleyin"); continue; }
      existing = byName[0];
      code = existing?.code ?? nextCode();
      pr.code = code;
      if (!existing) pr.warnings.push(`Danışman kodu otomatik verildi: ${code}`);
    }
    const email = String(r.email ?? "").trim().toLowerCase() || null;
    if (email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) { pr.status = "error"; pr.messages.push("E-posta geçersiz"); continue; }
    if (email && seenEmails.has(email)) { pr.status = "error"; pr.messages.push("Bu e-posta dosyada başka satırda da var"); continue; }
    if (email) seenEmails.add(email);
    if (email && all.some((c) => c.email === email && c.id !== existing?.id)) { pr.status = "error"; pr.messages.push("Bu e-posta başka bir danışmanda kayıtlı"); continue; }
    const part = existing ? ds.participations.find((p) => p.consultant_id === existing!.id) : undefined;

    let league = r.league != null && String(r.league).trim() !== "" ? leagueOf(String(r.league)) : null;
    if (r.league != null && String(r.league).trim() !== "" && !league) { pr.status = "error"; pr.messages.push(`Lig bulunamadı: "${r.league}" (${ds.leagues.map((l) => l.name).join(" / ")})`); continue; }
    if (!league && part?.league_id) league = ds.leagues.find((l) => l.id === part.league_id) ?? null;
    if (!league) { pr.status = "error"; pr.messages.push(`Lig zorunlu (${ds.leagues.map((l) => l.name).join(" / ")})`); continue; }

    const teamCell = String(r.team ?? "").trim();
    const curTeam = ds.teams.find((t) => t.id === part?.team_id)?.name ?? null;
    // Takım sütunu yoksa mevcut takım korunur
    const teamName: string | null = hasTeam ? teamCell || null : curTeam;
    if (hasTeam && teamCell && !ds.teams.some((t) => norm(t.name) === norm(teamCell))) pr.warnings.push(`Yeni takım oluşturulacak: ${teamCell}`);
    const isLeader = parseYes(r.leader) === true;
    if (isLeader && !teamName) { pr.status = "error"; pr.messages.push("Takım lideri işaretli ama takım boş"); continue; }
    if (isLeader) {
      const k = norm(teamName!);
      if (leaderOfTeam.has(k)) pr.warnings.push(`${teamName} için ortak lider olarak eklenecek`);
      else leaderOfTeam.set(k, code);
    }
    const active = r.active == null || String(r.active).trim() === "" ? part?.active_status ?? "active" : parseActive(r.active);
    if (!active) { pr.status = "error"; pr.messages.push("Aktiflik 'Aktif' veya 'Pasif' olmalı"); continue; }

    // Ciro (isteğe bağlı)
    const revCell = r.revenue;
    const revenue = revCell == null || String(revCell).trim() === "" ? null : parseAmount(revCell);
    if (revCell != null && String(revCell).trim() !== "" && (revenue === null || revenue < 0)) { pr.status = "error"; pr.messages.push("Ciro geçersiz"); continue; }
    const txCount = r.txCount == null || String(r.txCount).trim() === "" ? null : parseCount(r.txCount);
    if (txCount !== null && Number.isNaN(txCount)) { pr.status = "error"; pr.messages.push("İşlem sayısı geçersiz (ör. 2 veya 1,5)"); continue; }
    const refs = r.referrals == null || String(r.referrals).trim() === "" ? null : parseInt0(r.referrals);
    if (refs !== null && Number.isNaN(refs)) { pr.status = "error"; pr.messages.push("Referans sayısı tam sayı olmalı"); continue; }
    let totals: { revenue: number; txCount: number; refs: number | null } | null = null;
    const eff = existing ? effectiveAsOf(ds, existing.id, asOf) : null;
    if (eff?.cur && asOf < eff.cur.as_of_date && (revenue !== null || txCount !== null || refs !== null)) { pr.status = "error"; pr.messages.push(`Daha yeni tarihli (${eff.cur.as_of_date}) bir toplam ciro kaydı mevcut`); continue; }
    if (revenue !== null || txCount !== null || refs !== null) {
      const prevRev = eff?.revenue ?? 0, prevCnt = eff?.count ?? 0, prevRefs = eff?.refs ?? 0;
      const newRev = revenue ?? prevRev, newCnt = txCount ?? prevCnt;
      const changed = Math.abs(newRev - prevRev) >= 0.005 || newCnt !== prevCnt || (refs !== null && refs !== prevRefs);
      if (changed) {
        if (!revenueUsed && !opts?.verifiedConfirmation) { pr.status = "error"; pr.messages.push("Ciro/işlem bilgisi için doğrulama onayı gerekli"); continue; }
        totals = { revenue: newRev, txCount: newCnt, refs };
        if (Math.abs(newRev - prevRev) >= 0.005) pr.changes.push({ field: "Toplam sezon cirosu", from: existing ? prevRev : null, to: newRev });
        if (newCnt !== prevCnt) pr.changes.push({ field: "Tamamlanmış işlem", from: existing ? prevCnt : null, to: newCnt });
        if (refs !== null && refs !== prevRefs) pr.changes.push({ field: "Onaylı referans", from: existing ? prevRefs : null, to: refs });
        if (revenue && revenue > 0 && newCnt === 0) pr.warnings.push("Ciro var fakat işlem sayısı 0");
        if (eff && !eff.cur && eff.txSum > 0) pr.warnings.push(`Bu toplam, ${asOf} tarihine kadarki kayıtlı işlem cirosunun yerine geçer (çift sayım yapılmaz).`);
      }
    }

    // Tarihler (boşsa mevcut korunur) ve portföy (isteğe bağlı)
    const joinDate = r.joinDate == null || String(r.joinDate).trim() === "" ? undefined : parseDate(r.joinDate);
    const birthDate = r.birthDate == null || String(r.birthDate).trim() === "" ? undefined : parseDate(r.birthDate);
    if (joinDate === null) { pr.status = "error"; pr.messages.push("Ofise giriş tarihi geçersiz (GG.AA.YYYY)"); continue; }
    if (birthDate === null) { pr.status = "error"; pr.messages.push("Doğum tarihi geçersiz (GG.AA.YYYY)"); continue; }
    const al = r.activeListings == null || String(r.activeListings).trim() === "" ? null : parseInt0(r.activeListings);
    const nl = r.newListings == null || String(r.newListings).trim() === "" ? null : parseInt0(r.newListings);
    if ((al !== null && Number.isNaN(al)) || (nl !== null && Number.isNaN(nl))) { pr.status = "error"; pr.messages.push("Portföy sayıları tam sayı olmalı"); continue; }
    let portfolio: { active: number; fresh: number } | null = null;
    if (al !== null || nl !== null) {
      const curPf = existing ? (ds.portfolio ?? []).filter((x) => x.consultant_id === existing!.id).sort((a, b) => (a.as_of_date + a.created_at < b.as_of_date + b.created_at ? 1 : -1))[0] : undefined;
      const na = al ?? curPf?.active_listings ?? 0, nn = nl ?? curPf?.new_listings ?? 0;
      if (!curPf || curPf.active_listings !== na || curPf.new_listings !== nn) {
        portfolio = { active: na, fresh: nn };
        if (!curPf || curPf.active_listings !== na) pr.changes.push({ field: "Aktif ilan", from: curPf?.active_listings ?? null, to: na });
        if (!curPf || curPf.new_listings !== nn) pr.changes.push({ field: "Yeni portföy", from: curPf?.new_listings ?? null, to: nn });
      }
    }
    if (existing && joinDate && existing.join_date !== joinDate) pr.changes.push({ field: "Ofise giriş", from: existing.join_date ?? null, to: joinDate });
    if (existing && birthDate && existing.birth_date !== birthDate) pr.changes.push({ field: "Doğum tarihi", from: existing.birth_date ?? null, to: birthDate });

    const payload = { id: existing?.id, code, name, email: email ?? existing?.email ?? null, phone: String(r.phone ?? "").trim() || existing?.phone || null, leagueId: league.id, teamName, isLeader, active, totals, portfolio, joinDate, birthDate };
    if (existing) {
      pr.consultantId = existing.id;
      if (existing.full_name !== name) pr.changes.push({ field: "Ad soyad", from: existing.full_name, to: name });
      if (email && existing.email !== email) pr.changes.push({ field: "E-posta", from: existing.email, to: email });
      if (payload.phone && existing.phone !== payload.phone) pr.changes.push({ field: "Telefon", from: existing.phone, to: payload.phone });
      if (part?.league_id !== league.id) {
        if (part?.league_id && started) { pr.warnings.push("Lig 1 Kasım itibarıyla sabit; aktarımla değiştirilmez. Düzeltme için danışman ekranını kullanın."); payload.leagueId = part.league_id; }
        else pr.changes.push({ field: "Lig", from: ds.leagues.find((l) => l.id === part?.league_id)?.name ?? null, to: league.name });
      }
      if (norm(curTeam ?? "") !== norm(teamName ?? "")) pr.changes.push({ field: "Takım", from: curTeam, to: teamName });
      if (part && part.active_status !== active) pr.changes.push({ field: "Aktiflik", from: part.active_status === "active" ? "Aktif" : "Pasif", to: active === "active" ? "Aktif" : "Pasif" });
      if (isLeader && !ds.teams.some((t) => t.leader_consultant_id === existing!.id) && !part?.co_leader) pr.changes.push({ field: "Takım lideri", from: "Hayır", to: "Evet" });
      pr.status = pr.changes.length ? "update" : "unchanged";
      if (!pr.changes.length) pr.messages.push("Değişiklik yok — atlanacak");
    } else {
      pr.changes.unshift({ field: "Yeni danışman", from: null, to: `${league.name}${teamName ? " · " + teamName : ""}${isLeader ? " · lider" : ""}` });
    }
    pr.payload = payload;
  }
  return {
    kind: "consultants", fileName, missingColumns: missing, asOfDate: revenueUsed ? asOf : undefined, rows: out,
    summary: summarize(out), duplicateFileOf: await duplicateFile(competitionId, "consultants", fileHash(buf)),
  };
}

async function applyConsultants(actor: Actor, competitionId: string, preview: ImportPreview, batchId: string) {
  const s = getStore();
  let applied = 0;
  const teamId = async (name: string) => {
    const teams = await s.list("teams", { competition_id: competitionId });
    const t = teams.find((x) => norm(x.name) === norm(name));
    return t ? t.id : (await saveTeam(actor, competitionId, { name, leader_consultant_id: null })).id;
  };
  const leaders: [string, string][] = [];
  const asOf = preview.asOfDate ?? todayIso();
  for (const r of preview.rows) {
    if ((r.status !== "new" && r.status !== "update") || !r.payload) continue;
    const p = r.payload as { id?: string; code: string; name: string; email: string | null; phone: string | null; leagueId: string; teamName: string | null; isLeader: boolean; active: "active" | "passive"; totals: { revenue: number; txCount: number; refs: number | null } | null; portfolio?: { active: number; fresh: number } | null; joinDate?: string; birthDate?: string };
    const tid = p.teamName ? await teamId(p.teamName) : null;
    let prize = true;
    let reason: string | null = null;
    if (p.id) {
      const [part] = await s.list("participations", { competition_id: competitionId, consultant_id: p.id });
      if (part) { prize = part.prize_eligible; reason = part.ineligible_reason; }
    }
    const c = await saveConsultant(actor, competitionId, {
      id: p.id, code: p.code, full_name: p.name, email: p.email, phone: p.phone, league_id: p.leagueId, team_id: tid,
      active_status: p.active, prize_eligible: prize, ineligible_reason: reason,
      ...(p.joinDate ? { join_date: p.joinDate } : {}), ...(p.birthDate ? { birth_date: p.birthDate } : {}),
    });
    if (p.portfolio) {
      await s.insert("portfolio_counts", [{
        id: crypto.randomUUID(), competition_id: competitionId, consultant_id: c.id, as_of_date: asOf, active_listings: p.portfolio.active,
        new_listings: p.portfolio.fresh, source: "import", created_by: actor.id, created_at: new Date().toISOString(),
      }]);
    }
    if (p.totals) {
      for (const old of await s.list("revenue_totals", { competition_id: competitionId, consultant_id: c.id })) if (!old.superseded) await s.update("revenue_totals", old.id, { superseded: true });
      await s.insert("revenue_totals", [{
        id: crypto.randomUUID(), competition_id: competitionId, consultant_id: c.id, verified_total: p.totals.revenue, completed_count: p.totals.txCount,
        approved_referrals: p.totals.refs, as_of_date: asOf, verified_confirmation: true, source: "import", import_batch_id: batchId,
        note: `Toplu aktarım: ${preview.fileName}`, created_by: actor.id, created_at: new Date().toISOString(), superseded: false,
      }]);
    }
    if (p.isLeader && tid) leaders.push([tid, c.id]);
    applied++;
  }
  // Bir takımda birden fazla lider: ilki ana lider, diğerleri ortak lider
  const byTeam = new Map<string, string[]>();
  for (const [tid, cid] of leaders) byTeam.set(tid, [...(byTeam.get(tid) ?? []), cid]);
  for (const [tid, ids] of byTeam) {
    const t = await s.get("teams", tid);
    if (!t) continue;
    const parts = await s.list("participations", { competition_id: competitionId, team_id: tid });
    const existingCo = parts.filter((p) => p.co_leader).map((p) => p.consultant_id);
    // Mevcut lider korunur; dosyadaki ek liderler ortak lider olur
    const main = t.leader_consultant_id ?? ids[0];
    await saveTeam(actor, competitionId, { id: tid, name: t.name, leader_consultant_id: main, co_leader_ids: [...new Set([...existingCo, ...ids])].filter((x) => x !== main) });
  }
  return applied;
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

  if (batch.kind === "consultants") {
    applied = await applyConsultants(actor, batch.competition_id, preview, batch.id);
  } else if (batch.kind === "totals") {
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
