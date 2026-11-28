import { getSessionUser } from "@/lib/auth/session";
import { currentCompetition, getStandings } from "@/lib/services/competition";
import { TOTALS_COLUMNS, TX_COLUMNS, buildWorkbook } from "@/lib/services/spreadsheet";

export const dynamic = "force-dynamic";
export async function GET(_: Request, { params }: { params: Promise<{ kind: string }> }) {
  const u = await getSessionUser();
  if (u?.role !== "admin") return new Response("Yetkisiz", { status: 403 });
  const { kind } = await params;
  const comp = (await currentCompetition())!;
  const { ds, st } = await getStandings(comp.id);
  let buf: Buffer;
  let name: string;
  if (kind === "toplam") {
    buf = await buildWorkbook([{
      name: "Toplam Ciro", columns: TOTALS_COLUMNS,
      rows: st.consultants.map((c) => {
        const p = ds.participations.find((x) => x.consultant_id === c.consultantId);
        return [c.code, c.name, c.leagueName, c.teamName, c.revenue, c.txCount, p?.active_status === "passive" ? "Pasif" : "Aktif", c.referralCount];
      }),
      notes: [
        "TOPLAM CİRO AKTARIMI — danışmanın doğrulanmış toplam sezon cirosunu MUTLAK değer olarak günceller.",
        "Toplam Sezon Cirosu: yalnızca tamamlanmış, tapu devri gerçekleşmiş, ofis payı tahsil edilmiş ve belgelerle doğrulanmış işlemler.",
        "Kapora, banka girişi, teklif ve tamamlanmamış işlemler toplama DAHİL EDİLMEMELİDİR.",
        "Yükleme ekranında seçilen geçerlilik tarihine kadarki tüm işlemleri kapsar; sistemdeki o tarihe kadarki işlem cirosunun yerine geçer (çift sayım yapılmaz).",
        "Danışman Kodu zorunludur ve sistemdeki kodla eşleşmelidir. Lig ve Takım sütunları yalnızca kontrol içindir; lig 1 Kasım itibarıyla sabittir.",
        "Aktiflik Durumu: Aktif / Pasif. Tutarlar sayı olarak (ör. 2500000) veya 2.500.000 biçiminde yazılabilir.",
        "Aynı dosyanın tekrar yüklenmesi engellenir; değişmeyen satırlar atlanır.",
      ],
    }]);
    name = "target-league-toplam-ciro-sablonu.xlsx";
  } else if (kind === "islem") {
    buf = await buildWorkbook([{
      name: "İşlemler", columns: TX_COLUMNS,
      rows: [["ISL-2026-9001", ds.consultants[0]?.code ?? "TL001", "15.11.2026", 350000, "Tamamlandı", "Evet", "Evet", "Evet", "Örnek satır — silin"]],
      notes: [
        "YENİ İŞLEM AKTARIMI — her satır tek bir işlemdir ve mevcut ciroya EKLENİR.",
        "İşlem No zorunlu ve benzersizdir. Sistemde ya da dosyada tekrar eden işlem numarası ikinci kez eklenmez.",
        "Durum: Tamamlandı / Kapora / Banka girişi / Teklif / Tamamlanmadı / İptal.",
        "Tapu Devri, Ofis Payı Tahsil, Belge Doğrulandı: Evet / Hayır. Ciroya yalnızca üçü de Evet ve Durum = Tamamlandı olan işlemler girer.",
        "İşlem Tarihi: GG.AA.YYYY (tapu devri tarihi). Yarışma dönemi dışındaki işlemler ciroya girmez.",
      ],
    }]);
    name = "target-league-islem-sablonu.xlsx";
  } else return new Response("Bulunamadı", { status: 404 });
  return new Response(new Uint8Array(buf), {
    headers: { "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", "Content-Disposition": `attachment; filename="${name}"` },
  });
}
