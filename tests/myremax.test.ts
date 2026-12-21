import { beforeEach, describe, expect, it, vi } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import JSZip from "jszip";
vi.mock("next/headers", () => ({ cookies: async () => ({ get: () => undefined }) }));
import { FileStore } from "@/lib/data/file-store";
import { getStore, setStore } from "@/lib/data";
import { applyBatch, createPreviewBatch, previewTransactions } from "@/lib/services/imports";
import { getStandings } from "@/lib/services/competition";

const actor = { id: "demo-admin", display_name: "Test" };
const C = "comp-2026";
beforeEach(() => setStore(new FileStore(fs.mkdtempSync(path.join(os.tmpdir(), "tl-my-")))));

/** MyRE/MAX'in ürettiği biçimde (x: önekli, inlineStr) dosya */
async function myremaxFile(rows: (string | number)[][]) {
  const cell = (v: string | number) => typeof v === "number" ? `<x:c t="n"><x:v>${v}</x:v></x:c>` : `<x:c t="inlineStr"><x:is><x:t>${v}</x:t></x:is></x:c>`;
  const head = ["Kod", "P. No", "Gayrimenkul Danışmanları", "Durum", "Toplam Hizmet Bedeli (KDV dahil)", "İşlem Tipi", "İşl. Sy.", "İşlem Tarihi", "RT Gönderim Zamanı"];
  const sheet = `<?xml version="1.0" encoding="utf-8"?><x:worksheet xmlns:x="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><x:sheetData>${[head, ...rows].map((r) => `<x:row>${r.map(cell).join("")}</x:row>`).join("")}</x:sheetData></x:worksheet>`;
  const z = new JSZip();
  z.file("_rels/.rels", `<?xml version="1.0" encoding="utf-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="/xl/workbook.xml" Id="R1" /></Relationships>`);
  z.file("xl/workbook.xml", `<?xml version="1.0" encoding="utf-8"?><x:workbook xmlns:x="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><x:sheets><x:sheet name="Sheet1" sheetId="1" r:id="rId1" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" /></x:sheets></x:workbook>`);
  z.file("xl/_rels/workbook.xml.rels", `<?xml version="1.0" encoding="utf-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="/xl/worksheets/sheet1.xml" Id="rId1" /></Relationships>`);
  z.file("xl/worksheets/sheet1.xml", sheet);
  z.file("[Content_Types].xml", `<?xml version="1.0" encoding="utf-8"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"/>`);
  return Buffer.from(await z.generateAsync({ type: "nodebuffer" }));
}

describe("MyRE/MAX işlem dışa aktarımı", () => {
  it("adlardan eşleştirir, ortak işlemi böler, yalnızca onaylıyı sayar, tekrar eklemez", async () => {
    const cs = (await getStore().list("consultants")).sort((a, b) => a.code.localeCompare(b.code));
    const [a, b, c] = cs;
    const before = await getStandings(C);
    const rev = (id: string, st = before.st) => st.consultants.find((x) => x.consultantId === id)!.revenue;
    // Toplam kayıtlarının kapsamı dışında kalsın diye sezon sonuna yakın tarih
    const buf = await myremaxFile([
      [504233, "P63732523", a.full_name.toLocaleUpperCase("tr"), "Onaylandı", 54000, "Kiralık", 1, "20.01.2027"],
      [504232, "P94732907", `${b.full_name}, ${c.full_name}`, "Onaylandı", 110000, "Satılık", 2, "20.01.2027"],
      [504231, "P1", a.full_name, "Beklemede", 999999, "Satılık", 1, "20.01.2027"],
      [504230, "P2", "Olmayan Kişi", "Onaylandı", 5000, "Kiralık", 1, "20.01.2027"],
    ]);
    const pv = await previewTransactions(C, buf, "myremax.xlsx");
    expect(pv.rows.map((r) => [r.status, r.consultantId, r.changes[0]?.to ?? null])).toEqual([
      ["new", a.id, 54000], ["new", b.id, 55000], ["new", c.id, 55000], ["new", a.id, 999999], ["unmatched", null, null],
    ]);
    expect(pv.rows[3].warnings.join()).toMatch(/DAHİL EDİLMEZ/);
    const batch = await createPreviewBatch(actor, C, buf, pv);
    await applyBatch(actor, batch.id);
    const after = await getStandings(C);
    expect(rev(a.id, after.st) - rev(a.id)).toBe(54000);
    expect(rev(b.id, after.st) - rev(b.id)).toBe(55000);
    expect(rev(c.id, after.st) - rev(c.id)).toBe(55000);

    const again = await previewTransactions(C, buf, "myremax-2.xlsx");
    expect(again.rows.filter((r) => r.status === "new")).toHaveLength(0);
  });

  it("KDV hariç seçeneği tutarı 1,20'ye böler", async () => {
    const [a] = (await getStore().list("consultants")).sort((x, y) => x.code.localeCompare(y.code));
    const pv = await previewTransactions(C, await myremaxFile([[1, "P", a.full_name, "Onaylandı", 120000, "Satılık", 1, "20.01.2027"]]), "m.xlsx", { vat: "net" });
    expect(pv.rows[0].changes[0].to).toBe(100000);
  });
});
