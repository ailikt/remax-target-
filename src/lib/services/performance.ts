import crypto from "node:crypto";
import { getStore } from "../data";
import type { Consultant, PerformanceDeal } from "../types";
import type { SessionUser } from "../auth/session";
import { audit } from "./audit";
import { MYREMAX_TX_COLUMNS, norm, parseAmount, parseDate, parseSheet } from "./spreadsheet";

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
  consultant: Consultant; rank: number; revenue: number; deals: number; sale: number; rent: number;
  pending: number; pendingCount: number; monthly: number[]; lastDate: string | null;
}

/** Yıl bazında performans: yalnızca MyRE/MAX'te "Onaylandı" işlemler sayılır */
export async function yearPerformance(year: string) {
  const s = getStore();
  const [all, consultants] = await Promise.all([s.list("performance_deals").catch(() => [] as PerformanceDeal[]), s.list("consultants")]);
  const years = [...new Set(all.map((d) => d.deal_date.slice(0, 4)))].sort().reverse();
  const deals = all.filter((d) => d.deal_date.startsWith(year) && d.status !== "cancelled");
  const people: PerfPerson[] = [];
  for (const c of consultants) {
    const mine = deals.filter((d) => d.consultant_id === c.id);
    const ok = mine.filter((d) => d.status === "approved");
    const pend = mine.filter((d) => d.status === "pending");
    const monthly = Array.from({ length: 12 }, (_, m) => ok.filter((d) => Number(d.deal_date.slice(5, 7)) === m + 1).reduce((t, d) => t + d.amount, 0));
    const isRent = (d: PerformanceDeal) => /kira/i.test(d.deal_type ?? "");
    people.push({
      consultant: c, rank: 0, revenue: ok.reduce((t, d) => t + d.amount, 0), deals: Math.round(ok.reduce((t, d) => t + d.share, 0) * 100) / 100,
      sale: Math.round(ok.filter((d) => !isRent(d)).reduce((t, d) => t + d.share, 0) * 100) / 100, rent: Math.round(ok.filter(isRent).reduce((t, d) => t + d.share, 0) * 100) / 100,
      pending: pend.reduce((t, d) => t + d.amount, 0), pendingCount: pend.length, monthly, lastDate: ok.map((d) => d.deal_date).sort().at(-1) ?? null,
    });
  }
  people.sort((a, b) => b.revenue - a.revenue || b.deals - a.deals || a.consultant.full_name.localeCompare(b.consultant.full_name, "tr"));
  let rank = 0, prev = -1;
  people.forEach((p, i) => { if (p.revenue !== prev) { rank = i + 1; prev = p.revenue; } p.rank = p.revenue > 0 ? rank : 0; });
  const monthly = Array.from({ length: 12 }, (_, m) => people.reduce((t, p) => t + p.monthly[m], 0));
  const total = people.reduce((t, p) => t + p.revenue, 0);
  const dealCount = Math.round(people.reduce((t, p) => t + p.deals, 0) * 100) / 100;
  const activeSellers = people.filter((p) => p.revenue > 0).length;
  return { year, years, people, monthly, total, dealCount, activeSellers, deals };
}
