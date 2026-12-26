import crypto from "node:crypto";
import { getStore } from "../data";
import type { Consultant, PerformanceDeal, PerformanceSummary } from "../types";
import type { SessionUser } from "../auth/session";
import { audit } from "./audit";
import { MYREMAX_TX_COLUMNS, norm, parseAmount, parseDate, parseSheet, readMatrix } from "./spreadsheet";

export type PerfAction = "new" | "update" | "same" | "unmatched" | "error";
export interface PerfRow {
  row: number; kod: string; name: string; consultantId: string | null; consultantName: string | null;
  date: string | null; amount: number | null; share: number; status: PerformanceDeal["status"]; rawStatus: string;
  type: string | null; portfolio: string | null; partners: string | null; ref: string | null; action: PerfAction; message: string | null;
}

const statusOf = (raw: string): PerformanceDeal["status"] => {
  const n = norm(raw);
  if (/^onay/.test(n)) return "approved";
  if (/redd|iptal|vazgec/.test(n)) return "cancelled";
  return "pending";
};

export function matcher(consultants: Consultant[]) {
  const byName = new Map(consultants.map((c) => [norm(c.full_name), c]));
  const tokens = (s: string) => s.toLocaleLowerCase("tr").split(/\s+/).map(norm).filter(Boolean);
  return (name: string) => {
    const exact = byName.get(norm(name));
    if (exact) return exact;
    const t = tokens(name);
    const c = consultants.filter((x) => { const ct = tokens(x.full_name); return ct.every((y) => t.includes(y)) || t.every((y) => ct.includes(y)); });
    return c.length === 1 ? c[0] : undefined;
  };
}

/** MyRE/MAX işlem dökümünü okur; yarışmadan bağımsız, tüm yıl (her tarih) kabul edilir */
export async function previewPerformance(buf: Buffer, fileName: string) {
  const { rows, missing } = await parseSheet(buf, fileName, MYREMAX_TX_COLUMNS);
  const need = ["Gayrimenkul Danışmanları", "Toplam Hizmet Bedeli (KDV dahil)", "Kod", "İşlem Tarihi"].filter((m) => missing.includes(m));
  if (need.length) throw new Error(`Bu dosya MyRE/MAX işlem dökümü gibi görünmüyor. Eksik sütunlar: ${need.join(", ")}`);
  const s = getStore();
  const [consultants, existing] = await Promise.all([s.list("consultants"), s.list("performance_deals")]);
  const find = matcher(consultants);
  const byRef = new Map(existing.map((d) => [d.external_ref, d]));
  const seen = new Set<string>();
  const out: PerfRow[] = [];
  for (const r of rows) {
    const kod = String(r.ref ?? "").trim().toUpperCase().replace(/\.0+$/, "");
    const names = String(r.names ?? "").split(/,|;|\s+ve\s+|\s*&\s*/i).map((x) => x.trim()).filter(Boolean);
    const date = parseDate(r.date);
    const gross = parseAmount(r.amount);
    const count = parseAmount(r.count) ?? 1;
    const rawStatus = String(r.status ?? "").trim();
    const status = statusOf(rawStatus);
    const base = { row: r.__row, kod, date, share: 0, status, rawStatus, type: r.type ? String(r.type) : null, portfolio: r.portfolio ? String(r.portfolio) : null, partners: names.length > 1 ? names.join(", ") : null };
    const err = (name: string, message: string) => out.push({ ...base, name, consultantId: null, consultantName: null, amount: null, ref: null, action: "error", message });
    if (!kod) { err(names.join(", "), "İşlem kodu (Kod) boş"); continue; }
    if (!names.length) { err("", "Danışman adı boş"); continue; }
    if (!date) { err(names.join(", "), "İşlem tarihi geçersiz"); continue; }
    if (gross == null || gross <= 0) { err(names.join(", "), "Hizmet bedeli geçersiz"); continue; }
    for (const name of names) {
      const c = find(name);
      const amount = Math.round((gross / names.length) * 100) / 100;
      const share = Math.round((count / names.length) * 1000) / 1000;
      if (!c) { out.push({ ...base, name, consultantId: null, consultantName: null, amount, share, ref: null, action: "unmatched", message: `“${name}” sistemde bulunamadı (adı Danışmanlar sayfasındakiyle aynı olmalı)` }); continue; }
      const ref = `${kod}/${c.code.toUpperCase()}`;
      if (seen.has(ref)) { out.push({ ...base, name, consultantId: c.id, consultantName: c.full_name, amount, share, ref, action: "error", message: "Dosyada tekrar ediyor" }); continue; }
      seen.add(ref);
      const old = byRef.get(ref);
      const same = old && old.amount === amount && old.status === status && old.deal_date === date && old.share === share;
      out.push({ ...base, name, consultantId: c.id, consultantName: c.full_name, amount, share, ref, action: !old ? "new" : same ? "same" : "update",
        message: old && !same ? `Güncellenecek${old.status !== status ? ` (durum: ${old.status} → ${status})` : ""}` : null });
    }
  }
  const sum = (a: PerfAction) => out.filter((x) => x.action === a).length;
  const years = [...new Set(out.map((x) => x.date?.slice(0, 4)).filter(Boolean))].sort();
  return { rows: out, summary: { new: sum("new"), update: sum("update"), same: sum("same"), unmatched: sum("unmatched"), error: sum("error"), years,
    approvedTotal: out.filter((x) => x.consultantId && x.status === "approved" && x.action !== "error").reduce((t, x) => t + (x.amount ?? 0), 0) } };
}

export async function applyPerformance(u: SessionUser, buf: Buffer, fileName: string) {
  if (u.role !== "admin") throw new Error("Yalnızca yönetici yükleyebilir");
  const { rows, summary } = await previewPerformance(buf, fileName);
  const s = getStore();
  const existing = new Map((await s.list("performance_deals")).map((d) => [d.external_ref, d]));
  const now = new Date().toISOString();
  const inserts: PerformanceDeal[] = [];
  let updated = 0;
  for (const r of rows) {
    if (!r.consultantId || !r.ref || !r.date || r.amount == null || (r.action !== "new" && r.action !== "update")) continue;
    const data = { consultant_id: r.consultantId, deal_date: r.date, amount: r.amount, share: r.share, deal_type: r.type, portfolio_no: r.portfolio, status: r.status, partners: r.partners, updated_at: now };
    const old = existing.get(r.ref);
    if (old) { await s.update("performance_deals", old.id, data); updated++; }
    else inserts.push({ id: crypto.randomUUID(), external_ref: r.ref, created_by: u.id, created_at: now, ...data });
  }
  if (inserts.length) await s.insert("performance_deals", inserts);
  await audit(u, "performance.import", "performance_deals", null, null, { fileName, inserted: inserts.length, updated, unmatched: summary.unmatched }, null);
  return { inserted: inserts.length, updated, unmatched: summary.unmatched, error: summary.error };
}

export async function deletePerformanceYear(u: SessionUser, year: string) {
  if (u.role !== "admin") throw new Error("Yalnızca yönetici");
  if (!/^\d{4}$/.test(year)) throw new Error("Geçersiz yıl");
  const s = getStore();
  const ds = (await s.list("performance_deals")).filter((d) => d.deal_date.startsWith(year));
  for (const d of ds) await s.remove("performance_deals", d.id);
  await audit(u, "performance.delete_year", "performance_deals", null, { year, count: ds.length }, null, null);
  return ds.length;
}

export interface PerfPerson {
  key: string; name: string; consultantId: string | null; consultant: Consultant | null; rank: number;
  revenue: number; saleRevenue: number; rentRevenue: number; deals: number;
  /** Satılan / kiralanan portföy (rapor) ya da satış / kira işlem payı (işlem listesi) */
  sold: number; rented: number; listed: number | null; reports: number | null; reviews: number | null;
  pending: number; pendingCount: number; monthly: number[]; lastDate: string | null; left: string | null;
}

const r2 = (n: number) => Math.round(n * 100) / 100;

/**
 * Yıl bazında performans. Kaynak: o yıl için yüklenmiş MyRE/MAX danışman performans raporu (varsa esas alınır);
 * yoksa işlem listesi (yalnızca "Onaylandı"). Aylık dağılım her zaman işlem listesinden gelir.
 */
export async function yearPerformance(year: string) {
  const s = getStore();
  const [all, sums, consultants] = await Promise.all([
    s.list("performance_deals").catch(() => [] as PerformanceDeal[]), s.list("performance_summaries").catch(() => [] as PerformanceSummary[]), s.list("consultants"),
  ]);
  const years = [...new Set([...all.map((d) => d.deal_date.slice(0, 4)), ...sums.map((x) => x.year)])].sort().reverse();
  const deals = all.filter((d) => d.deal_date.startsWith(year) && d.status !== "cancelled");
  const summary = sums.filter((x) => x.year === year);
  const byId = new Map(consultants.map((c) => [c.id, c]));
  const isRent = (d: PerformanceDeal) => /kira/i.test(d.deal_type ?? "");
  const dealStats = (id: string | null) => {
    const mine = id ? deals.filter((d) => d.consultant_id === id) : [];
    const ok = mine.filter((d) => d.status === "approved");
    const pend = mine.filter((d) => d.status === "pending");
    return {
      ok, pend,
      monthly: Array.from({ length: 12 }, (_, m) => ok.filter((d) => Number(d.deal_date.slice(5, 7)) === m + 1).reduce((t, d) => t + d.amount, 0)),
      lastDate: ok.map((d) => d.deal_date).sort().at(-1) ?? null,
    };
  };
  const people: PerfPerson[] = [];
  const source: "summary" | "deals" | "none" = summary.length ? "summary" : deals.length ? "deals" : "none";
  if (source === "summary") {
    for (const x of summary) {
      const d = dealStats(x.consultant_id);
      people.push({
        key: x.id, name: x.consultant_id ? byId.get(x.consultant_id)?.full_name ?? x.name : x.name, consultantId: x.consultant_id, consultant: x.consultant_id ? byId.get(x.consultant_id) ?? null : null, rank: 0,
        revenue: x.total_revenue, saleRevenue: x.sale_revenue, rentRevenue: x.rent_revenue, deals: r2(x.deal_count), sold: x.sold, rented: x.rented,
        listed: x.listed_total, reports: x.report_count, reviews: x.review_count,
        pending: d.pend.reduce((t, z) => t + z.amount, 0), pendingCount: d.pend.length, monthly: d.monthly, lastDate: d.lastDate, left: x.office_left,
      });
    }
  } else {
    for (const c of consultants) {
      const d = dealStats(c.id);
      if (!d.ok.length && !d.pend.length && source === "deals") { /* işlemi olmayanlar da listelenir */ }
      people.push({
        key: c.id, name: c.full_name, consultantId: c.id, consultant: c, rank: 0,
        revenue: d.ok.reduce((t, z) => t + z.amount, 0), saleRevenue: d.ok.filter((z) => !isRent(z)).reduce((t, z) => t + z.amount, 0), rentRevenue: d.ok.filter(isRent).reduce((t, z) => t + z.amount, 0),
        deals: r2(d.ok.reduce((t, z) => t + z.share, 0)), sold: r2(d.ok.filter((z) => !isRent(z)).reduce((t, z) => t + z.share, 0)), rented: r2(d.ok.filter(isRent).reduce((t, z) => t + z.share, 0)),
        listed: null, reports: null, reviews: null,
        pending: d.pend.reduce((t, z) => t + z.amount, 0), pendingCount: d.pend.length, monthly: d.monthly, lastDate: d.lastDate, left: null,
      });
    }
  }
  people.sort((a, b) => b.revenue - a.revenue || b.deals - a.deals || a.name.localeCompare(b.name, "tr"));
  let rank = 0, prev = -1;
  people.forEach((p, i) => { if (p.revenue !== prev) { rank = i + 1; prev = p.revenue; } p.rank = p.revenue > 0 ? rank : 0; });
  const monthly = Array.from({ length: 12 }, (_, m) => deals.filter((d) => d.status === "approved" && Number(d.deal_date.slice(5, 7)) === m + 1).reduce((t, d) => t + d.amount, 0));
  const total = people.reduce((t, p) => t + p.revenue, 0);
  const dealCount = r2(people.reduce((t, p) => t + p.deals, 0));
  const activeSellers = people.filter((p) => p.revenue > 0).length;
  return { year, years, source, asOf: summary[0]?.as_of ?? null, people, monthly, total, dealCount, activeSellers, deals,
    saleTotal: people.reduce((t, p) => t + p.saleRevenue, 0), rentTotal: people.reduce((t, p) => t + p.rentRevenue, 0),
    listedTotal: source === "summary" ? people.reduce((t, p) => t + (p.listed ?? 0), 0) : null };
}

// ------------------------------------------------------------ MyRE/MAX DANIŞMAN PERFORMANS RAPORU (özet)
const SUMMARY_COLS: [keyof PerformanceSummary, string[]][] = [
  ["name", ["remaxliler", "remaxli", "danisman", "danismanlar", "adsoyad"]],
  ["role", ["gorev"]],
  ["office_join", ["ofisegiristarihi"]],
  ["office_left", ["ofistensilinmetarihi"]],
  ["sale_revenue", ["satilikciro"]],
  ["rent_revenue", ["kiralikciro"]],
  ["total_revenue", ["toplamciro"]],
  ["deal_count", ["islemsay", "islemsayisi"]],
  ["listed_sale", ["yayinaalinansatilikportfoy"]],
  ["listed_rent", ["yayinaalinankiralikportfoy"]],
  ["listed_total", ["yayinaalinantoplamportfoy"]],
  ["sold", ["satilanportfoy"]],
  ["rented", ["kiralananportfoy"]],
  ["closed_total", ["islemedonentoplamportfoy"]],
  ["report_count", ["raporsay", "raporsayisi"]],
  ["review_count", ["musteriyorum"]],
];

/** Dosya MyRE/MAX danışman performans raporu mu? (RE/MAX'liler + Toplam Ciro sütunları) */
export function isSummaryHeader(headers: string[]) {
  const h = headers.map((x) => norm(String(x ?? "")));
  return h.some((x) => x.startsWith("remaxli") || x === "danisman") && h.some((x) => x === "toplamciro");
}

export async function previewSummary(buf: Buffer, fileName: string, year: string, asOf: string) {
  if (!/^\d{4}$/.test(year)) throw new Error("Yılı seçin");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(asOf)) throw new Error("Rapor tarihini seçin");
  const m = await readMatrix(buf, fileName, 20);
  const hi = m.findIndex((r) => isSummaryHeader(r.map((x) => String(x ?? ""))));
  if (hi < 0) throw new Error("Bu dosya MyRE/MAX danışman performans raporu gibi görünmüyor (“RE/MAX'liler” ve “Toplam Ciro” sütunları bulunamadı).");
  const headers = m[hi].map((x) => norm(String(x ?? "")));
  const idx = new Map<keyof PerformanceSummary, number>();
  for (const [k, al] of SUMMARY_COLS) {
    const i = headers.findIndex((h) => al.some((a) => h === a || h.startsWith(a)));
    if (i >= 0) idx.set(k, i);
  }
  const consultants = await getStore().list("consultants");
  const find = matcher(consultants);
  const num = (v: unknown) => (v == null || String(v).trim() === "" ? 0 : parseAmount(v as never) ?? 0);
  const day = (v: unknown) => (v == null || String(v).trim() === "" ? null : parseDate(v as never));
  const rows: (Omit<PerformanceSummary, "id" | "created_by" | "created_at"> & { matched: string | null })[] = [];
  for (const r of m.slice(hi + 1)) {
    const get = (k: keyof PerformanceSummary) => (idx.has(k) ? r[idx.get(k)!] : null);
    const name = String(get("name") ?? "").trim();
    if (!name || /^toplam$/i.test(name) || /^toplam$/i.test(String(get("office_left") ?? "").trim())) continue;
    const c = find(name);
    rows.push({
      year, as_of: asOf, name, consultant_id: c?.id ?? null, matched: c?.full_name ?? null, role: get("role") ? String(get("role")) : null,
      office_join: day(get("office_join")), office_left: day(get("office_left")),
      sale_revenue: num(get("sale_revenue")), rent_revenue: num(get("rent_revenue")), total_revenue: num(get("total_revenue")) || num(get("sale_revenue")) + num(get("rent_revenue")),
      deal_count: num(get("deal_count")), listed_sale: num(get("listed_sale")), listed_rent: num(get("listed_rent")), listed_total: num(get("listed_total")),
      sold: num(get("sold")), rented: num(get("rented")), closed_total: num(get("closed_total")), report_count: num(get("report_count")), review_count: num(get("review_count")),
    });
  }
  if (!rows.length) throw new Error("Dosyada danışman satırı bulunamadı.");
  const existing = (await getStore().list("performance_summaries").catch(() => [] as PerformanceSummary[])).filter((x) => x.year === year);
  return { rows, total: rows.reduce((t, x) => t + x.total_revenue, 0), deals: rows.reduce((t, x) => t + x.deal_count, 0), unmatched: rows.filter((x) => !x.consultant_id).length,
    replaces: existing.length ? { count: existing.length, asOf: existing[0].as_of } : null };
}

export async function applySummary(u: SessionUser, buf: Buffer, fileName: string, year: string, asOf: string) {
  if (u.role !== "admin") throw new Error("Yalnızca yönetici yükleyebilir");
  const p = await previewSummary(buf, fileName, year, asOf);
  const s = getStore();
  for (const old of (await s.list("performance_summaries")).filter((x) => x.year === year)) await s.remove("performance_summaries", old.id);
  const now = new Date().toISOString();
  await s.insert("performance_summaries", p.rows.map(({ matched: _m, ...r }) => ({ ...r, id: crypto.randomUUID(), created_by: u.id, created_at: now })));
  await audit(u, "performance.summary_import", "performance_summaries", null, p.replaces, { year, asOf, fileName, rows: p.rows.length, total: p.total }, null);
  return { rows: p.rows.length, total: p.total, unmatched: p.unmatched };
}
