import ExcelJS from "exceljs";
import { getSessionUser } from "@/lib/auth/session";
import { todayIso } from "@/lib/config";
import { yearPerformance } from "@/lib/services/performance";

export const dynamic = "force-dynamic";
const MONTHS = ["Ocak", "Şubat", "Mart", "Nisan", "Mayıs", "Haziran", "Temmuz", "Ağustos", "Eylül", "Ekim", "Kasım", "Aralık"];

export async function GET(req: Request) {
  const u = await getSessionUser();
  if (!u) return new Response("Giriş gerekli", { status: 401 });
  const q = new URL(req.url).searchParams.get("yil") ?? "";
  const year = /^\d{4}$/.test(q) ? q : todayIso().slice(0, 4);
  const y = await yearPerformance(year);
  const wb = new ExcelJS.Workbook();
  wb.creator = "TARGET LEAGUE · RE/MAX Target İzmir";
  const money = '#,##0 "TL"';
  const head = (ws: ExcelJS.Worksheet) => {
    const r = ws.getRow(3);
    r.font = { bold: true, color: { argb: "FFFFFFFF" } };
    r.eachCell((c) => { c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF003DA5" } }; c.alignment = { vertical: "middle", horizontal: "center", wrapText: true }; });
    r.height = 30;
    ws.views = [{ state: "frozen", ySplit: 3 }];
  };
  const title = (ws: ExcelJS.Worksheet, t: string, cols: number) => {
    ws.mergeCells(1, 1, 1, cols);
    const c = ws.getCell(1, 1);
    c.value = t; c.font = { bold: true, size: 14, color: { argb: "FF003DA5" } };
    ws.getCell(2, 1).value = `Oluşturma: ${todayIso().split("-").reverse().join(".")} · Yalnızca MyRE/MAX'te onaylanmış işlemler · Hizmet bedeli KDV dahil · Ortak işlemler eşit bölünmüştür`;
    ws.getCell(2, 1).font = { italic: true, size: 9, color: { argb: "FF64748B" } };
  };
  const sellers = y.people.filter((p) => p.revenue > 0 || p.pending > 0);

  const s1 = wb.addWorksheet("Yıllık Sıralama");
  title(s1, `RE/MAX Target İzmir · ${year} Yıllık Danışman Performansı`, 9);
  s1.getRow(3).values = ["Sıra", "Danışman", "Kod", "Yıllık Ciro", "İşlem Sayısı", "Satış", "Kira", "Ortalama İşlem", "Onay Bekleyen"];
  s1.columns = [{ width: 7 }, { width: 28 }, { width: 9 }, { width: 18 }, { width: 12 }, { width: 9 }, { width: 9 }, { width: 16 }, { width: 16 }];
  head(s1);
  for (const p of sellers) s1.addRow([p.rank || "", p.consultant.full_name, p.consultant.code, p.revenue, p.deals, p.sale, p.rent, p.deals ? Math.round(p.revenue / p.deals) : null, p.pending || null]);
  const tot = s1.addRow(["", "OFİS TOPLAMI", "", y.total, y.dealCount, null, null, y.dealCount ? Math.round(y.total / y.dealCount) : null, sellers.reduce((t, p) => t + p.pending, 0) || null]);
  tot.font = { bold: true };
  for (const c of [4, 8, 9]) s1.getColumn(c).numFmt = money;
  for (const c of [5, 6, 7]) s1.getColumn(c).numFmt = "0.##";

  const s2 = wb.addWorksheet("Aylık Ciro");
  title(s2, `${year} Aylık Ciro (danışman bazında)`, 15);
  s2.getRow(3).values = ["Sıra", "Danışman", ...MONTHS, "Toplam"];
  s2.columns = [{ width: 7 }, { width: 28 }, ...MONTHS.map(() => ({ width: 13 })), { width: 16 }];
  head(s2);
  for (const p of sellers) s2.addRow([p.rank || "", p.consultant.full_name, ...p.monthly.map((v) => v || null), p.revenue]);
  const mt = s2.addRow(["", "OFİS TOPLAMI", ...y.monthly.map((v) => v || null), y.total]);
  mt.font = { bold: true };
  for (let c = 3; c <= 15; c++) s2.getColumn(c).numFmt = money;

  const s3 = wb.addWorksheet("İşlemler");
  title(s3, `${year} İşlem Listesi`, 8);
  s3.getCell(2, 1).value = "Onaylanmış ve onay bekleyen işlemler (Durum sütunu) · Bekleyenler sıralamaya ve ciroya sayılmaz · Ortak işlemler eşit bölünmüştür";
  s3.getRow(3).values = ["Tarih", "Danışman", "MyRE/MAX Kod", "Portföy No", "İşlem Tipi", "Pay (TL)", "İşlem Payı", "Durum"];
  s3.columns = [{ width: 12 }, { width: 28 }, { width: 18 }, { width: 14 }, { width: 14 }, { width: 16 }, { width: 11 }, { width: 14 }];
  head(s3);
  const name = new Map(y.people.map((p) => [p.consultant.id, p.consultant.full_name]));
  for (const d of [...y.deals].sort((a, b) => (a.deal_date < b.deal_date ? -1 : 1)))
    s3.addRow([d.deal_date.split("-").reverse().join("."), name.get(d.consultant_id) ?? "?", d.external_ref.split("/")[0], d.portfolio_no ?? "", d.deal_type ?? "", d.amount, d.share, d.status === "approved" ? "Onaylandı" : "Beklemede"]);
  s3.getColumn(6).numFmt = money;
  s3.getColumn(7).numFmt = "0.##";

  const buf = await wb.xlsx.writeBuffer();
  return new Response(buf, { headers: {
    "content-type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    "content-disposition": `attachment; filename="RE-MAX-Target-${year}-Yillik-Performans.xlsx"`,
    "cache-control": "no-store",
  } });
}
