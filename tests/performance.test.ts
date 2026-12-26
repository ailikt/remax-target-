import { beforeEach, describe, expect, it, vi } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
vi.mock("next/headers", () => ({ cookies: async () => ({ get: () => undefined }) }));
import { FileStore } from "@/lib/data/file-store";
import { getStore, setStore } from "@/lib/data";
import { applyPerformance, applySummary, previewPerformance, previewSummary, yearPerformance } from "@/lib/services/performance";
import type { SessionUser } from "@/lib/auth/session";

const admin: SessionUser = { id: "demo-admin", email: "a", role: "admin", consultant_id: null, display_name: "Admin" };
beforeEach(() => setStore(new FileStore(fs.mkdtempSync(path.join(os.tmpdir(), "tl-perf-")))));

describe("yıllık performans", () => {
  it("gerçek MyRE/MAX dosyası (tüm yıl, yarışmadan bağımsız)", async () => {
    const f = "/root/.claude/uploads/5b3dd40a-ba01-5e9a-be62-9c3c164c0ce7/6d03399a-8f8a5764c36b4e60a278c96071f0726e.xlsx";
    if (!fs.existsSync(f)) return;
    const p = await previewPerformance(fs.readFileSync(f), "x.xlsx");
    expect(p.rows.length).toBeGreaterThan(0);
    expect(p.summary.years).toContain("2026");
  });
  it("yükleme, ortak işlem bölme, yeniden yüklemede güncelleme ve sıralama", async () => {
    const cs = (await getStore().list("consultants")).sort((a, b) => a.code.localeCompare(b.code));
    const [a, b] = cs;
    const ExcelJS = (await import("exceljs")).default;
    const mk = async (rows: (string | number)[][]) => {
      const wb = new ExcelJS.Workbook(); const ws = wb.addWorksheet("S");
      ws.addRow(["Kod", "P. No", "Gayrimenkul Danışmanları", "Durum", "Toplam Hizmet Bedeli (KDV dahil)", "İşlem Tipi", "İşl. Sy.", "İşlem Tarihi"]);
      rows.forEach((r) => ws.addRow(r));
      return Buffer.from(await wb.xlsx.writeBuffer());
    };
    const f1 = await mk([
      ["100", "P1", a.full_name, "Onaylandı", 100000, "Satılık", 1, "15.03.2026"],
      ["101", "P2", `${a.full_name}, ${b.full_name}`, "Onaylandı", 60000, "Kiralık", 2, "20.11.2026"],
      ["102", "P3", b.full_name, "Beklemede", 50000, "Satılık", 1, "01.12.2026"],
      ["103", "P4", "Olmayan Kişi", "Onaylandı", 1000, "Satılık", 1, "01.12.2026"],
    ]);
    const pv = await previewPerformance(f1, "a.xlsx");
    expect(pv.summary).toMatchObject({ new: 4, unmatched: 1 });
    expect(await applyPerformance(admin, f1, "a.xlsx")).toMatchObject({ inserted: 4, updated: 0, unmatched: 1 });
    let y = await yearPerformance("2026");
    const pa = y.people.find((p) => p.consultantId === a.id)!;
    const pb = y.people.find((p) => p.consultantId === b.id)!;
    expect(pa).toMatchObject({ rank: 1, revenue: 130000, deals: 2, sold: 1, rented: 1 });
    expect(pa.monthly[2]).toBe(100000);
    expect(pb).toMatchObject({ rank: 2, revenue: 30000, pending: 50000, pendingCount: 1 });
    // aynı dosya tekrar: hiçbir şey eklenmez; durum değişince güncellenir
    expect((await previewPerformance(f1, "a.xlsx")).summary).toMatchObject({ new: 0, same: 4 });
    const f2 = await mk([["102", "P3", b.full_name, "Onaylandı", 50000, "Satılık", 1, "01.12.2026"]]);
    expect(await applyPerformance(admin, f2, "b.xlsx")).toMatchObject({ inserted: 0, updated: 1 });
    y = await yearPerformance("2026");
    expect(y.people.find((p) => p.consultantId === b.id)!.revenue).toBe(80000);
    expect(y.total).toBe(210000);
    expect((await yearPerformance("2025")).total).toBe(0);
  });

  it("MyRE/MAX danışman performans raporu (gerçek dosya)", async () => {
    const f = "/root/.claude/uploads/5b3dd40a-ba01-5e9a-be62-9c3c164c0ce7/c2385b91-14c4e48b3d4f4e7da16d32c686929e51.xlsx";
    if (!fs.existsSync(f)) return;
    const buf = fs.readFileSync(f);
    const p = await previewSummary(buf, "r.xlsx", "2026", "2026-12-26");
    expect(p.rows).toHaveLength(55);
    expect(p.total).toBe(28891591);
    expect(p.rows[0]).toMatchObject({ name: "Olcay Numan Şuay", sale_revenue: 2313520, rent_revenue: 598000, total_revenue: 2911520, deal_count: 42.5, listed_total: 113, sold: 14, rented: 22, report_count: 36, review_count: 63, office_join: "2025-03-14" });
    await applySummary(admin, buf, "r.xlsx", "2026", "2026-12-26");
    await applySummary(admin, buf, "r.xlsx", "2026", "2026-12-26"); // ikinci yükleme yerine geçer, çoğaltmaz
    const y = await yearPerformance("2026");
    expect(y.source).toBe("summary");
    expect(y.people).toHaveLength(55);
    expect(y.total).toBe(28891591);
    expect(y.people[0]).toMatchObject({ rank: 1, name: "Olcay Numan Şuay" });
    expect(y.people.filter((x) => x.revenue === 0)).toHaveLength(11);
  });
});
