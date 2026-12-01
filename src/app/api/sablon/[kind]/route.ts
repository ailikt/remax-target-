import { getSessionUser, isStaff } from "@/lib/auth/session";
import { currentCompetition, getStandings } from "@/lib/services/competition";
import { CONSULTANT_COLUMNS, TOTALS_COLUMNS, TX_COLUMNS, buildWorkbook } from "@/lib/services/spreadsheet";

export const dynamic = "force-dynamic";
export async function GET(_: Request, { params }: { params: Promise<{ kind: string }> }) {
  const u = await getSessionUser();
  if (!isStaff(u)) return new Response("Yetkisiz", { status: 403 });
  const { kind } = await params;
  const comp = (await currentCompetition())!;
  const { ds, st } = await getStandings(comp.id);
  let buf: Buffer;
  let name: string;
  if (kind === "danisman") {
    const leaders = new Set(ds.teams.map((t) => t.leader_consultant_id));
    const rows = ds.participations.map((p) => {
      const c = ds.consultants.find((x) => x.id === p.consultant_id)!;
      const sc = st.consultants.find((x) => x.consultantId === c.id);
      return [c.code, c.full_name, c.email, c.phone, ds.leagues.find((l) => l.id === p.league_id)?.name ?? "", ds.teams.find((t) => t.id === p.team_id)?.name ?? "", leaders.has(c.id) ? "Evet" : "Hayır", p.active_status === "passive" ? "Pasif" : "Aktif", sc?.revenue ?? 0, sc?.txCount ?? 0, sc?.referralCount ?? 0];
    }).sort((a, b) => String(a[0]).localeCompare(String(b[0])));
    buf = await buildWorkbook([{
      name: "Danışmanlar", columns: CONSULTANT_COLUMNS,
      rows: rows.length ? rows : [["", "Örnek Danışman", "ornek@remaxtarget.com", "0532 000 00 00", "Gladyatör Lig", "Örnek Takım", "Evet", "Aktif", 1250000, 3, 0]],
      notes: [
        "TOPLU DANIŞMAN EKLEME / GÜNCELLEME — her satır bir danışman.",
        "Yalnızca Ad Soyad zorunludur (Ad ve Soyad ayrı sütunlarda da olabilir). Yeni danışmanlar için Lig de gereklidir.",
        "Danışman Kodu boş bırakılırsa sistem otomatik verir (TL001, TL002…). Kod yoksa mevcut danışmanlar isimle eşleştirilir.",
        "Toplam Sezon Cirosu / İşlem Sayısı / Referans: isteğe bağlı. Doldurulursa yüklemede 'doğrulanmış ciro' onayı istenir. Yalnızca tamamlanmış, tapusu devredilmiş, ofis payı tahsil edilmiş, belgeli işlemler.",
        "Takım sütunu hiç yoksa mevcut takımlar korunur. Sadece 'Ad Soyad + Takım + Takım Lideri' sütunlarıyla ayrı bir dosya yükleyerek takımları sonradan atayabilirsiniz.",
        `Lig: ${ds.leagues.sort((a, b) => a.sort_order - b.sort_order).map((l) => l.name).join(" / ")} — danışmanın 1 Kasım itibarıyla resmi ligi.`,
        "Takım: takım adı. Sistemde yoksa otomatik oluşturulur. Boş bırakılırsa danışman takımsız olur.",
        "Takım Lideri: Evet / Hayır. Her takımda yalnızca bir lider olabilir.",
        "Aktiflik Durumu: Aktif / Pasif (boşsa Aktif). Aktiflik, takım şartlarında sayılması için ayrıca belge ile onaylanmalıdır.",
        "E-posta: danışmanın giriş hesabı için kullanılır. Hesaplar Danışmanlar ekranındaki 'Toplu hesap aç' ile açılır.",
        "Örnek satırı silip kendi listenizi yapıştırabilirsiniz. Yükleme öncesi ön izleme gösterilir.",
      ],
    }]);
    name = "target-league-danisman-sablonu.xlsx";
  } else if (kind === "toplam") {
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
