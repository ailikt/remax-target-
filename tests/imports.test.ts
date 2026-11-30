import { beforeEach, describe, expect, it, vi } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
vi.mock("next/headers", () => ({ cookies: async () => ({ get: () => undefined }) }));
import { FileStore } from "@/lib/data/file-store";
import { setStore } from "@/lib/data";
import { applyBatch, createPreviewBatch, previewTotals, previewTransactions } from "@/lib/services/imports";
import { getStandings } from "@/lib/services/competition";
import { TOTALS_COLUMNS, buildWorkbook } from "@/lib/services/spreadsheet";
import { addManualTotal, saveTransaction } from "@/lib/services/admin";

const actor = { id: "demo-admin", display_name: "Test" };
const C = "comp-2026";

beforeEach(() => {
  setStore(new FileStore(fs.mkdtempSync(path.join(os.tmpdir(), "tl-test-"))));
});

async function templateBuffer(mod?: (row: (string | number | null)[]) => void) {
  const { ds, st } = await getStandings(C);
  const rows = st.consultants.map((c) => {
    const p = ds.participations.find((x) => x.consultant_id === c.consultantId)!;
    const r: (string | number | null)[] = [c.code, c.name, c.leagueName, c.teamName, c.revenue, c.txCount, p.active_status === "passive" ? "Pasif" : "Aktif", c.referralCount];
    mod?.(r);
    return r;
  });
  return buildWorkbook([{ name: "Toplam", columns: TOTALS_COLUMNS, rows }]);
}

describe("toplam ciro aktarımı", () => {
  it("değiştirilmemiş şablon geri yüklenince hiçbir satır değişmez", async () => {
    const pv = await previewTotals(C, await templateBuffer(), "t.xlsx", { asOfDate: "2026-11-28", verifiedConfirmation: true, activeVerified: false });
    expect(pv.summary.update).toBe(0);
    expect(pv.summary.unchanged).toBe(28);
  });
  it("doğrulama onayı zorunlu", async () => {
    await expect(previewTotals(C, await templateBuffer(), "t.xlsx", { asOfDate: "2026-11-28", verifiedConfirmation: false, activeVerified: false })).rejects.toThrow(/zorunlu/);
  });
  it("uygulanır; aynı dosya ikinci kez uygulanamaz; ciro iki kez sayılmaz", async () => {
    const buf = await templateBuffer((r) => { if (r[0] === "TL020") r[4] = 1_050_000; });
    const pv = await previewTotals(C, buf, "t.xlsx", { asOfDate: "2026-11-28", verifiedConfirmation: true, activeVerified: false });
    expect(pv.summary.update).toBe(1);
    const b = await createPreviewBatch(actor, C, buf, pv);
    await applyBatch(actor, b.id);
    const rev = async () => (await getStandings(C)).st.consultants.find((c) => c.code === "TL020")!.revenue;
    expect(await rev()).toBe(1_050_000);
    const pv2 = await previewTotals(C, buf, "t.xlsx", { asOfDate: "2026-11-28", verifiedConfirmation: true, activeVerified: false });
    expect(pv2.duplicateFileOf).not.toBeNull();
    const b2 = await createPreviewBatch(actor, C, buf, pv2);
    await expect(applyBatch(actor, b2.id)).rejects.toThrow(/daha önce uygulandı/);
    expect(await rev()).toBe(1_050_000);
  });
  it("hatalı ve eşleşmeyen satırlar bildirilir", async () => {
    const buf = await templateBuffer((r) => { if (r[0] === "TL021") r[4] = "abc"; if (r[0] === "TL022") r[0] = "YOK99"; });
    const pv = await previewTotals(C, buf, "t.csv.xlsx", { asOfDate: "2026-11-28", verifiedConfirmation: true, activeVerified: false });
    expect(pv.summary.error).toBe(1);
    expect(pv.summary.unmatched).toBe(1);
  });
});

describe("işlem aktarımı ve manuel kayıt", () => {
  const csv = (rows: string[]) => Buffer.from("İşlem No;Danışman Kodu;İşlem Tarihi;Ciro (TL);Durum;Tapu Devri;Ofis Payı Tahsil;Belge Doğrulandı\n" + rows.join("\n"));
  it("dosya içi ve sistemdeki tekrarlar atlanır, kapora ciroya girmez", async () => {
    const buf = csv(["N-1;TL023;25.11.2026;600.000;Tamamlandı;Evet;Evet;Evet", "N-1;TL023;25.11.2026;600.000;Tamamlandı;Evet;Evet;Evet", "ISL-2026-1000;TL001;03.11.2026;1;Tamamlandı;Evet;Evet;Evet", "N-2;TL023;26.11.2026;200.000;Kapora;Hayır;Hayır;Hayır"]);
    const pv = await previewTransactions(C, buf, "x.csv");
    expect(pv.summary.new).toBe(2);
    expect(pv.summary.duplicate).toBe(2);
    const b = await createPreviewBatch(actor, C, buf, pv);
    await applyBatch(actor, b.id);
    expect((await getStandings(C)).st.consultants.find((c) => c.code === "TL023")!.revenue).toBe(430_000 + 600_000);
    const again = await previewTransactions(C, csv(["N-1;TL023;25.11.2026;600.000;Tamamlandı;Evet;Evet;Evet"]), "y.csv");
    expect(again.summary.new).toBe(0);
  });
  it("manuel toplam sonrası eski tarihli işlem ciroyu artırmaz, yeni tarihli artırır", async () => {
    await addManualTotal(actor, C, { consultant_id: "c-TL023", verified_total: 500_000, completed_count: 2, approved_referrals: null, as_of_date: "2026-11-20", confirmed: true, note: null });
    const rev = async () => (await getStandings(C)).st.consultants.find((c) => c.code === "TL023")!.revenue;
    expect(await rev()).toBe(500_000);
    const base = { consultant_id: "c-TL023", description: null, status: "completed" as const, title_deed_transferred: true, office_share_collected: true, documents_verified: true };
    await saveTransaction(actor, C, { ...base, external_ref: "M-1", transaction_date: "2026-11-18", amount: 100_000 });
    expect(await rev()).toBe(500_000);
    await saveTransaction(actor, C, { ...base, external_ref: "M-2", transaction_date: "2026-11-25", amount: 100_000 });
    expect(await rev()).toBe(600_000);
    await expect(saveTransaction(actor, C, { ...base, external_ref: "m-2", transaction_date: "2026-11-25", amount: 100_000 })).rejects.toThrow(/zaten kayıtlı/);
  });
});

describe("toplu danışman ekleme", () => {
  const csv = (rows: string[]) => Buffer.from("Danışman Kodu;Ad Soyad;E-posta;Telefon;Lig;Takım;Takım Lideri;Aktiflik Durumu\n" + rows.join("\n"));
  it("yeni danışman ve takım oluşturur, lideri atar; hatalıları bildirir", async () => {
    const { previewConsultants } = await import("@/lib/services/imports");
    const buf = csv([
      "YN1;Ayşe Yeni;ayse@x.com;;Mavi Lig;Yeni Takım;Evet;Aktif",
      "YN2;Ali Yeni;ali@x.com;;Kırmızı;Yeni Takım;Hayır;",
      "YN3;Hatalı Lig;;;Altın Lig;;;",
      "YN2;Tekrar;;;Mavi;;;",
      "TL001;Deniz Aksoy;tl001@demo.targetleague;;Gladyatör Lig;Target Aslanları;Evet;Aktif",
    ]);
    const pv = await previewConsultants(C, buf, "d.csv");
    expect(pv.summary.new).toBe(2);
    expect(pv.summary.error).toBe(1);
    expect(pv.summary.duplicate).toBe(1);
    expect(pv.summary.unchanged).toBe(1);
    const b = await createPreviewBatch(actor, C, buf, pv);
    expect((await applyBatch(actor, b.id)).applied).toBe(2);
    const { ds, st } = await getStandings(C);
    const team = ds.teams.find((t) => t.name === "Yeni Takım")!;
    expect(team).toBeTruthy();
    expect(ds.consultants.find((c) => c.id === team.leader_consultant_id)?.code).toBe("YN1");
    expect(st.consultants.find((c) => c.code === "YN2")?.leagueName).toBe("Kırmızı Lig");
  });
});

describe("esnek danışman dosyası (kodsuz, ciro dahil, ayrı takım dosyası)", () => {
  it("kod üretir, ciroyu alır, takımı sonradan isimle atar", async () => {
    const { previewConsultants } = await import("@/lib/services/imports");
    const f1 = Buffer.from("Ad;Soyad;Lig;Ciro\nZeynep;Yıldırım;Mavi;1.200.000\nAhmet;Kaya;Kırmızı Lig;800000\n");
    await expect(previewConsultants(C, f1, "a.csv")).rejects.toThrow(/onaylamanız/);
    const pv = await previewConsultants(C, f1, "a.csv", { asOfDate: "2026-11-28", verifiedConfirmation: true });
    expect(pv.summary.new).toBe(2);
    expect(pv.rows[0].code).toMatch(/^TL\d{3}$/);
    const b = await createPreviewBatch(actor, C, f1, pv);
    await applyBatch(actor, b.id);
    let st = (await getStandings(C)).st;
    expect(st.consultants.find((c) => c.name === "Zeynep Yıldırım")?.revenue).toBe(1_200_000);
    // Ayrı takım dosyası: lig ve ciro sütunu yok → korunur
    const f2 = Buffer.from("Ad Soyad;Takım;Takım Lideri\nZeynep Yıldırım;Yeni Ekip;Evet\nAhmet Kaya;Yeni Ekip;Hayır\n");
    const pv2 = await previewConsultants(C, f2, "t.csv");
    expect(pv2.summary.update).toBe(2);
    const b2 = await createPreviewBatch(actor, C, f2, pv2);
    await applyBatch(actor, b2.id);
    const { ds } = await getStandings(C);
    st = (await getStandings(C)).st;
    const z = st.consultants.find((c) => c.name === "Zeynep Yıldırım")!;
    expect(z.teamName).toBe("Yeni Ekip");
    expect(z.isTeamLeader).toBe(true);
    expect(z.revenue).toBe(1_200_000);
    expect(z.leagueName).toBe("Mavi Lig");
    expect(ds.teams.filter((t) => t.name === "Yeni Ekip").length).toBe(1);
  });
});
