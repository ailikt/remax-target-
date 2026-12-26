import Link from "next/link";
import { redirect } from "next/navigation";
import { AppHeader } from "@/components/AppHeader";
import { PerfUpload } from "@/components/PerfUpload";
import { SectionTitle } from "@/components/ui";
import { requireUser } from "@/lib/auth/session";
import { currentCompetition } from "@/lib/services/competition";
import { todayIso } from "@/lib/config";

export const dynamic = "force-dynamic";

export default async function PerfUploadPage() {
  const user = await requireUser();
  if (user.role !== "admin") redirect("/performans");
  const comp = await currentCompetition();
  return (
    <>
      <AppHeader user={user} competitionName={comp?.name} />
      <main className="mx-auto max-w-6xl space-y-6 px-4 py-6">
        <Link href="/performans" className="text-sm text-white/50 hover:text-gold-300">← Performans</Link>
        <section className="card-gold p-5">
          <SectionTitle kicker="Yıllık performans" title="MyRE/MAX işlem dökümünü yükle" />
          <p className="mb-2 text-sm text-white/70">İki tür MyRE/MAX dosyası yükleyebilirsiniz; sistem hangisi olduğunu kendisi anlar:</p>
          <ul className="mb-4 space-y-2 text-sm text-white/70">
            <li>📋 <b>Danışman performans raporu</b> (RE/MAX'liler, Satılık / Kiralık / Toplam Ciro, İşlem Say., portföy sayıları…). Yılı ve raporun hangi tarihe kadar olduğunu seçin. Aynı yıl için yeni yükleme eskisinin yerine geçer; her ay güncel raporu yüklemeniz yeterli.</li>
            <li>🧾 <b>İşlem listesi</b> (Kod, Gayrimenkul Danışmanları, Toplam Hizmet Bedeli, İşlem Tarihi…). Aylık ciro grafiği bu dosyadan çıkar. Tekrar yüklemede işlemler iki kez eklenmez, durumu değişenler güncellenir.</li>
          </ul>
          <p className="mb-4 text-xs text-white/50">Bu bölüm yarışma cirosunu etkilemez; yarışma hesapları ayrı kalır.</p>
          <PerfUpload year={todayIso().slice(0, 4)} today={todayIso()} />
        </section>
      </main>
    </>
  );
}
