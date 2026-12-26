import ExcelJS from "exceljs";
import Papa from "papaparse";
import { readXlsxLite } from "./xlsxLite";

export type Cell = string | number | boolean | Date | null;
export type SheetRow = { __row: number } & Record<string, Cell>;

export const TOTALS_COLUMNS = [
  { key: "code", header: "Danışman Kodu", width: 16 },
  { key: "name", header: "Ad Soyad", width: 26 },
  { key: "league", header: "Lig", width: 16 },
  { key: "team", header: "Takım", width: 22 },
  { key: "revenue", header: "Toplam Sezon Cirosu", width: 22 },
  { key: "txCount", header: "Tamamlanmış İşlem Sayısı", width: 24 },
  { key: "active", header: "Aktiflik Durumu", width: 16 },
  { key: "referrals", header: "Onaylı Referans Sayısı", width: 22 },
] as const;

export const TX_COLUMNS = [
  { key: "ref", header: "İşlem No", width: 18 },
  { key: "code", header: "Danışman Kodu", width: 16 },
  { key: "date", header: "İşlem Tarihi", width: 14 },
  { key: "amount", header: "Ciro (TL)", width: 16 },
  { key: "status", header: "Durum", width: 16 },
  { key: "deed", header: "Tapu Devri", width: 12 },
  { key: "share", header: "Ofis Payı Tahsil", width: 16 },
  { key: "docs", header: "Belge Doğrulandı", width: 16 },
  { key: "desc", header: "Açıklama", width: 30 },
] as const;

/** MyRE/MAX "İşlemler" dışa aktarımı (sütun adları MyRE/MAX'teki gibi) */
export const MYREMAX_TX_COLUMNS = [
  { key: "ref", header: "Kod" },
  { key: "portfolio", header: "P. No" },
  { key: "names", header: "Gayrimenkul Danışmanları" },
  { key: "status", header: "Durum" },
  { key: "amount", header: "Toplam Hizmet Bedeli (KDV dahil)" },
  { key: "type", header: "İşlem Tipi" },
  { key: "count", header: "İşl. Sy." },
  { key: "date", header: "İşlem Tarihi" },
] as const;

export const CONSULTANT_COLUMNS = [
  { key: "code", header: "Danışman Kodu", width: 16 },
  { key: "name", header: "Ad Soyad", width: 26 },
  { key: "email", header: "E-posta", width: 30 },
  { key: "phone", header: "Telefon", width: 18 },
  { key: "league", header: "Lig", width: 16 },
  { key: "team", header: "Takım", width: 22 },
  { key: "leader", header: "Takım Lideri", width: 14 },
  { key: "active", header: "Aktiflik Durumu", width: 16 },
  { key: "revenue", header: "Toplam Sezon Cirosu", width: 20 },
  { key: "txCount", header: "Tamamlanmış İşlem Sayısı", width: 22 },
  { key: "referrals", header: "Onaylı Referans Sayısı", width: 20 },
  { key: "activeListings", header: "Aktif İlan Sayısı", width: 16 },
  { key: "newListings", header: "Yeni Portföy Sayısı", width: 18 },
  { key: "joinDate", header: "Ofise Giriş Tarihi", width: 16 },
  { key: "birthDate", header: "Doğum Tarihi", width: 14 },
] as const;

/** Aktarımda ek olarak tanınan sütunlar (şablonda yok): ayrı "Ad" + "Soyad" sütunları */
export const CONSULTANT_IMPORT_KEYS = [...CONSULTANT_COLUMNS, { key: "surname", header: "Soyad", width: 10 }] as const;

export const norm = (s: string) =>
  s.toLocaleLowerCase("tr").replace(/ı/g, "i").replace(/ğ/g, "g").replace(/ü/g, "u").replace(/ş/g, "s").replace(/ö/g, "o").replace(/ç/g, "c").replace(/[^a-z0-9]/g, "");

const ALIASES: Record<string, string[]> = {
  code: ["danismankodu", "kod", "danismankod", "code"],
  name: ["remaxliler", "remaxli", "danismanlar", "adsoyad", "adsoyadi", "adisoyadi", "isimsoyisim", "danismanadi", "danismanadisoyadi", "danisman", "ad", "adi", "isim"],
  surname: ["soyad", "soyadi", "soyisim"],
  league: ["lig", "ligi", "ligadi", "league"],
  team: ["takim", "takimi", "takimadi", "team"],
  revenue: ["toplamsezoncirosu", "toplamciro", "ciro", "cirotl", "sezoncirosu", "toplamcirotl", "dogrulanmisciro"],
  txCount: ["tamamlanmisislemsayisi", "islemsayisi", "tamamlanmisislem", "islemadedi", "islemsay", "islemsayi", "islem"],
  active: ["aktiflikdurumu", "aktiflik", "durum"],
  referrals: ["onayllireferanssayisi", "onaylireferanssayisi", "referanssayisi", "referans"],
  ref: ["islemno", "islemnumarasi", "sozlesmeno", "ref"],
  date: ["islemtarihi", "tarih", "tapudevritarihi"],
  amount: ["ciro", "cirotl", "tutar", "ofiscirosu", "toplamhizmetbedeli", "hizmetbedeli", "toplamhizmetbedelikdvdahil"],
  names: ["gayrimenkuldanismanlari", "gayrimenkuldanismani", "danismanlar"],
  count: ["islsy", "islemsayisi", "islsayisi"],
  status: ["durum", "islemdurumu"],
  deed: ["tapudevri", "tapu"],
  share: ["ofispayitahsil", "ofispayi", "ofispayitahsiledildi"],
  docs: ["belgedogrulandi", "belge", "belgeler"],
  desc: ["aciklama", "not"],
  email: ["eposta", "email", "mail", "epostaadresi"],
  phone: ["telefon", "tel", "gsm", "cep", "ceptelefonu"],
  leader: ["takimlideri", "lider", "liderlik"],
  activeListings: ["aktifilansayisi", "aktifilan", "ilansayisi", "aktifportfoy", "aktifportfoysayisi"],
  newListings: ["yeniportfoysayisi", "yeniportfoy", "yeniilan", "yeniilansayisi"],
  joinDate: ["ofisegiristarihi", "giristarihi", "ofisegiris", "katilimtarihi", "iseBaslama".toLowerCase(), "isebaslamatarihi"],
  birthDate: ["dogumtarihi", "dogum", "dogumgunu"],
};

function mapHeaders(headers: string[], keys: readonly { key: string; header: string }[]) {
  const m = new Map<number, string>();
  const missing: string[] = [];
  for (const col of keys) {
    const cands = [norm(col.header), ...(ALIASES[col.key] ?? [])];
    const idx = headers.findIndex((h, i) => !m.has(i) && cands.includes(norm(h)));
    if (idx >= 0) m.set(idx, col.key);
    else missing.push(col.header);
  }
  return { m, missing };
}

/** Dosyayı ham hücre matrisine çevirir (xlsx: ExcelJS, olmazsa yedek okuyucu; csv) */
export async function readMatrix(buf: Buffer, fileName: string, minCols = 0): Promise<Cell[][]> {
  let matrix: Cell[][] = [];
  // Uzantıya değil içeriğe bak: tabletler .xlsx dosyasını ".zip" olarak kaydedebiliyor (xlsx = zip, "PK" ile başlar)
  const isXlsx = buf.length > 4 && buf[0] === 0x50 && buf[1] === 0x4b;
  if (!isXlsx && /\.(csv|txt)$/i.test(fileName)) {
    const text = buf.toString("utf8").replace(/^﻿/, "");
    const res = Papa.parse<string[]>(text, { skipEmptyLines: true, delimiter: "" });
    matrix = res.data;
  } else if (isXlsx) {
    try {
      const wb = new ExcelJS.Workbook();
      await wb.xlsx.load(buf as unknown as ArrayBuffer);
      const ws = wb.worksheets[0];
      if (!ws) throw new Error("no-sheet");
      ws.eachRow({ includeEmpty: false }, (row) => {
        const vals: Cell[] = [];
        for (let i = 1; i <= Math.max(row.cellCount, minCols); i++) {
          const v = row.getCell(i).value as unknown;
          if (v && typeof v === "object" && !(v instanceof Date)) {
            const o = v as { result?: unknown; text?: unknown; richText?: { text: string }[] };
            vals.push((o.result ?? o.text ?? o.richText?.map((r) => r.text).join("") ?? null) as Cell);
          } else vals.push((v ?? null) as Cell);
        }
        matrix.push(vals);
      });
    } catch {
      // Standart dışı kaydedilmiş .xlsx (tablet/telefon uygulamaları vb.): yedek okuyucu
      try {
        matrix = (await readXlsxLite(buf)).filter((r) => r.some((v) => v !== null && String(v).trim() !== ""));
      } catch {
        throw new Error("Dosya Excel (.xlsx) olarak okunamadı. Dosyayı Excel veya Google E-Tablolar'da açıp 'Farklı kaydet / İndir → Microsoft Excel (.xlsx)' ile yeniden kaydedin ya da bana gönderin.");
      }
    }
  } else {
    throw new Error("Yalnızca Excel (.xlsx) veya .csv dosyaları desteklenir (eski .xls ise Excel'de 'Farklı Kaydet → .xlsx' yapın)");
  }
  return matrix;
}

export async function parseSheet(buf: Buffer, fileName: string, keys: readonly { key: string; header: string }[]) {
  const matrix = await readMatrix(buf, fileName, keys.length);
  if (matrix.length === 0) throw new Error("Dosya boş");
  const headers = matrix[0].map((h) => String(h ?? ""));
  const { m, missing } = mapHeaders(headers, keys);
  const rows: SheetRow[] = [];
  matrix.slice(1).forEach((vals, i) => {
    if (vals.every((v) => v === null || String(v).trim() === "")) return;
    const r: SheetRow = { __row: i + 2 };
    m.forEach((key, idx) => (r[key] = vals[idx] ?? null));
    rows.push(r);
  });
  return { rows, missing };
}

export function parseAmount(v: Cell): number | null {
  if (v === null || v === "") return null;
  if (typeof v === "number") return Number.isFinite(v) ? v : null;
  let s = String(v).replace(/\s|TL|₺/gi, "");
  if (!s) return null;
  if (s.includes(",") && s.includes(".")) s = s.replace(/\./g, "").replace(",", ".");
  else if (s.includes(",")) s = /^\d{1,3}(,\d{3})+$/.test(s) ? s.replace(/,/g, "") : s.replace(",", ".");
  else if (/^\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, "");
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
}

export function parseInt0(v: Cell): number | null {
  const n = parseAmount(v);
  return n === null ? null : Number.isInteger(n) && n >= 0 ? n : NaN;
}

/** İşlem sayısı: paylaşımlı işlemler için ondalık olabilir (ör. 0,5 / 1,5) */
export function parseCount(v: Cell): number | null {
  const n = parseAmount(v);
  return n === null ? null : n >= 0 && Math.abs(n * 100 - Math.round(n * 100)) < 1e-6 ? Math.round(n * 100) / 100 : NaN;
}

/** Sesli harfler atılarak karşılaştırma: "gladiyator" ≈ "Gladyatör", "kirmizi" ≈ "Kırmızı" */
export const consonants = (s: string) => norm(s).replace(/[aeiou]/g, "");

export function parseBool(v: Cell): boolean | null {
  if (v === null || v === "") return null;
  if (typeof v === "boolean") return v;
  const s = norm(String(v));
  if (["evet", "e", "1", "true", "x", "var", "yes", "tamam"].includes(s)) return true;
  if (["hayir", "h", "0", "false", "yok", "no"].includes(s)) return false;
  return null;
}

export function parseDate(v: Cell): string | null {
  if (v === null || v === "") return null;
  if (v instanceof Date) return v.toISOString().slice(0, 10);
  if (typeof v === "number") {
    const d = new Date(Math.round((v - 25569) * 86400000));
    return d.toISOString().slice(0, 10);
  }
  const s = String(v).trim();
  let m = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (m) return `${m[1]}-${m[2]}-${m[3]}`;
  m = s.match(/^(\d{1,2})[./-](\d{1,2})[./-](\d{4})$/);
  if (m) return `${m[3]}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}`;
  return null;
}

export function parseActive(v: Cell): "active" | "passive" | null {
  if (v === null || v === "") return null;
  const s = norm(String(v));
  if (["aktif", "active", "evet", "1"].includes(s)) return "active";
  if (["pasif", "passive", "hayir", "0", "aktifdegil"].includes(s)) return "passive";
  return null;
}

export function parseTxStatus(v: Cell) {
  const s = norm(String(v ?? ""));
  const map: Record<string, string> = {
    tamamlandi: "completed", tamamlanmis: "completed", completed: "completed", satis: "completed",
    kapora: "deposit", deposit: "deposit",
    bankagirisi: "bank_entry", banka: "bank_entry", bankentry: "bank_entry",
    teklif: "offer", offer: "offer",
    tamamlanmadi: "pending", beklemede: "pending", pending: "pending", devam: "pending",
    iptal: "cancelled", cancelled: "cancelled",
  };
  return (map[s] ?? null) as null | "completed" | "deposit" | "bank_entry" | "offer" | "pending" | "cancelled";
}

export async function buildWorkbook(sheets: { name: string; columns: readonly { header: string; width: number }[]; rows: Cell[][]; notes?: string[] }[]) {
  const wb = new ExcelJS.Workbook();
  wb.creator = "TARGET LEAGUE";
  for (const sh of sheets) {
    const ws = wb.addWorksheet(sh.name, { views: [{ state: "frozen", ySplit: 1 }] });
    ws.columns = sh.columns.map((c) => ({ header: c.header, width: c.width }));
    const head = ws.getRow(1);
    head.font = { bold: true, color: { argb: "FFFFFFFF" } };
    head.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF0A1733" } };
    head.alignment = { vertical: "middle" };
    head.height = 22;
    sh.rows.forEach((r) => ws.addRow(r));
    if (sh.notes) {
      const nws = wb.addWorksheet(`${sh.name} - Açıklama`.slice(0, 31));
      nws.columns = [{ header: "Açıklama", width: 120 }];
      nws.getRow(1).font = { bold: true };
      sh.notes.forEach((n) => nws.addRow([n]));
    }
  }
  return Buffer.from(await wb.xlsx.writeBuffer());
}
