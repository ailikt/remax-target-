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

  const rep = y.source === "summary";
  const staff = u.role !== "consultant"; // danışmanlar ofis toplamını / payını görmez
  const s1 = wb.addWorksheet("Yıllık Sıralama");
  const cols = rep
    ? ["Sıra", "Danışman", "Toplam Ciro", "Satılık Ciro", "Kiralık Ciro", "Pay %", "İşlem Sayısı", "Satılan Portföy", "Kiralanan Portföy", "Yayına Alınan Portföy", "Rapor Sayısı", "Müşteri Yorumu"]
    : ["Sıra", "Danışman", "Toplam Ciro", "Satılık Ciro", "Kiralık Ciro", "Pay %", "İşlem Sayısı", "Satış İşlemi", "Kira İşlemi", "Onay Bekleyen"];
  if (!staff) cols[5] = "";
  title(s1, `RE/MAX Target İzmir · ${year} Yıllık Danışman Performansı${rep && y.asOf ? ` (${y.asOf.split("-").reverse().join(".")} itibarıyla)` : ""}`, cols.length);
  if (rep) s1.getCell(2, 1).value = `Oluşturma: ${todayIso().split("-").reverse().join(".")} · Kaynak: MyRE/MAX danışman performans raporu · Ciro: hizmet bedeli (KDV dahil)`;
  s1.getRow(3).values = cols;
  s1.columns = [{ width: 7 }, { width: 26 }, { width: 16 }, { width: 15 }, { width: 15 }, { width: 8 }, { width: 10 }, { width: 11 }, { width: 11 }, { width: 12 }, { width: 10 }, { width: 10 }];
  head(s1);
  for (const p of sellers) {
    const pct = staff && y.total ? p.revenue / y.total : null;
    s1.addRow(rep
      ? [p.rank || "", p.name, p.revenue, p.saleRevenue, p.rentRevenue, pct, p.deals, p.sold, p.rented, p.listed, p.reports, p.reviews || null]
      : [p.rank || "", p.name, p.revenue, p.saleRevenue, p.rentRevenue, pct, p.deals, p.sold, p.rented, p.pending || null]);
  }
  if (staff) {
  const tot = s1.addRow(rep
    ? ["", "OFİS TOPLAMI", y.total, y.saleTotal, y.rentTotal, 1, y.dealCount, sellers.reduce((t, p) => t + p.sold, 0), sellers.reduce((t, p) => t + p.rented, 0), y.listedTotal, sellers.reduce((t, p) => t + (p.reports ?? 0), 0), sellers.reduce((t, p) => t + (p.reviews ?? 0), 0)]
    : ["", "OFİS TOPLAMI", y.total, y.saleTotal, y.rentTotal, 1, y.dealCount, null, null, sellers.reduce((t, p) => t + p.pending, 0) || null]);
  tot.font = { bold: true };
  }
  if (!staff) s1.getColumn(6).hidden = true;
  for (const c of [3, 4, 5]) s1.getColumn(c).numFmt = money;
  if (!rep) s1.getColumn(10).numFmt = money;
  s1.getColumn(6).numFmt = "0.0%";
  for (const c of [7, 8, 9]) s1.getColumn(c).numFmt = "0.##";
  const inactive = y.people.filter((p) => p.revenue === 0 && p.pending === 0);
  if (inactive.length) { s1.addRow([]); s1.addRow(["", `Cirosu olmayan danışmanlar: ${inactive.map((p) => p.name).join(", ")}`]).font = { italic: true, size: 9 }; }

  if (staff && y.deals.length) {
  const s2 = wb.addWorksheet("Aylık Ciro");
  title(s2, `${year} Aylık Ciro (danışman bazında)`, 15);
  s2.getRow(3).values = ["Sıra", "Danışman", ...MONTHS, "Toplam"];
  s2.columns = [{ width: 7 }, { width: 28 }, ...MONTHS.map(() => ({ width: 13 })), { width: 16 }];
  head(s2);
  for (const p of sellers) s2.addRow([p.rank || "", p.name, ...p.monthly.map((v) => v || null), p.revenue]);
  const mt = s2.addRow(["", "OFİS TOPLAMI", ...y.monthly.map((v) => v || null), y.total]);
  mt.font = { bold: true };
  for (let c = 3; c <= 15; c++) s2.getColumn(c).numFmt = money;

  const s3 = wb.addWorksheet("İşlemler");
  title(s3, `${year} İşlem Listesi`, 8);
  s3.getCell(2, 1).value = "Onaylanmış ve onay bekleyen işlemler (Durum sütunu) · Bekleyenler sıralamaya ve ciroya sayılmaz · Ortak işlemler eşit bölünmüştür";
  s3.getRow(3).values = ["Tarih", "Danışman", "MyRE/MAX Kod", "Portföy No", "İşlem Tipi", "Pay (TL)", "İşlem Payı", "Durum"];
  s3.columns = [{ width: 12 }, { width: 28 }, { width: 18 }, { width: 14 }, { width: 14 }, { width: 16 }, { width: 11 }, { width: 14 }];
  head(s3);
  const name = new Map(y.people.filter((p) => p.consultantId).map((p) => [p.consultantId!, p.name]));
  for (const d of [...y.deals].sort((a, b) => (a.deal_date < b.deal_date ? -1 : 1)))
    s3.addRow([d.deal_date.split("-").reverse().join("."), name.get(d.consultant_id) ?? "?", d.external_ref.split("/")[0], d.portfolio_no ?? "", d.deal_type ?? "", d.amount, d.share, d.status === "approved" ? "Onaylandı" : "Beklemede"]);
  s3.getColumn(6).numFmt = money;
  s3.getColumn(7).numFmt = "0.##";
  }

  const buf = await wb.xlsx.writeBuffer();
  return new Response(buf, { headers: {
    "content-type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    "content-disposition": `attachment; filename="RE-MAX-Target-${year}-Yillik-Performans.xlsx"`,
    "cache-control": "no-store",
  } });
}
