import { describe, expect, it } from "vitest";
import ExcelJS from "exceljs";
import JSZip from "jszip";
import { parseSheet } from "@/lib/services/spreadsheet";

const KEYS = [{ key: "name", header: "Ad Soyad" }, { key: "revenue", header: "Toplam Sezon Cirosu" }, { key: "league", header: "Lig" }] as const;

async function standard() {
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet("Sayfa1");
  ws.addRow(["Ad Soyad", "Toplam Sezon Cirosu", "Lig"]);
  ws.addRow(["Şükrü Öztürk & Ortak", 1250000, "Gladyatör"]);
  ws.addRow([]);
  ws.addRow(["Ayşe Çelik", 875000.5, "Mavi"]);
  return Buffer.from(await wb.xlsx.writeBuffer());
}

describe("standart dışı .xlsx", () => {
  it("ExcelJS'in açamadığı (önekli XML, farklı yol) dosyayı yedek okuyucuyla okur", async () => {
    const zip = await JSZip.loadAsync(await standard());
    // Çalışma kitabını farklı bir yola taşı ve XML'e ad alanı öneki ekle (bazı mobil uygulamalar böyle kaydeder)
    const wbXml = (await zip.file("xl/workbook.xml")!.async("string"))
      .replace(/<(\/?)(workbook|sheets|sheet|bookViews|workbookView|calcPr|definedNames|workbookPr)\b/g, "<$1x:$2")
      .replace('xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"', 'xmlns:x="http://schemas.openxmlformats.org/spreadsheetml/2006/main"');
    zip.remove("xl/workbook.xml");
    zip.file("xl/wb2.xml", wbXml);
    zip.file("xl/_rels/wb2.xml.rels", await zip.file("xl/_rels/workbook.xml.rels")!.async("string"));
    zip.remove("xl/_rels/workbook.xml.rels");
    zip.file("_rels/.rels", (await zip.file("_rels/.rels")!.async("string")).replace("xl/workbook.xml", "xl/wb2.xml"));
    const odd = Buffer.from(await zip.generateAsync({ type: "nodebuffer" }));
    // ExcelJS bu dosyada ya hata verir ya da hiç sayfa bulamaz
    expect(await new ExcelJS.Workbook().xlsx.load(odd as unknown as ArrayBuffer).then((w) => w.worksheets.length, () => 0)).toBe(0);

    const { rows, missing } = await parseSheet(odd, "liste.xlsx", KEYS);
    expect(missing).toEqual([]);
    expect(rows.map((r) => [r.name, r.revenue, r.league])).toEqual([["Şükrü Öztürk & Ortak", 1250000, "Gladyatör"], ["Ayşe Çelik", 875000.5, "Mavi"]]);
  });

  it("yalnızca önekli XML (sayfa yolu standart) — 'reading sheets' hatası veren tür", async () => {
    const zip = await JSZip.loadAsync(await standard());
    const wbXml = (await zip.file("xl/workbook.xml")!.async("string"))
      .replace(/<(\/?)([a-zA-Z]+)\b/g, (m, sl, tag) => (tag === "xml" ? m : `<${sl}x:${tag}`))
      .replace('xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"', 'xmlns:x="http://schemas.openxmlformats.org/spreadsheetml/2006/main"');
    zip.file("xl/workbook.xml", wbXml);
    const odd = Buffer.from(await zip.generateAsync({ type: "nodebuffer" }));
    const err = await new ExcelJS.Workbook().xlsx.load(odd as unknown as ArrayBuffer).then(() => "", (e: Error) => e.message);
    expect(err).toMatch(/sheets/);
    const { rows } = await parseSheet(odd, "liste.xlsx", KEYS);
    expect(rows).toHaveLength(2);
    expect(rows[0].name).toBe("Şükrü Öztürk & Ortak");
  });

  it("Excel olmayan zip için anlaşılır hata verir", async () => {
    const zip = new JSZip(); zip.file("a.txt", "x");
    await expect(parseSheet(Buffer.from(await zip.generateAsync({ type: "nodebuffer" })), "x.xlsx", KEYS)).rejects.toThrow(/okunamadı/);
  });
});
