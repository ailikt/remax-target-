import Link from "next/link";
import { redirect } from "next/navigation";
import { AppHeader } from "@/components/AppHeader";
import { PerfUpload } from "@/components/PerfUpload";
import { SectionTitle } from "@/components/ui";
import { requireUser } from "@/lib/auth/session";
import { currentCompetition } from "@/lib/services/competition";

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
          <ol className="mb-4 list-decimal space-y-1 pl-5 text-sm text-white/70">
            <li>MyRE/MAX'te işlemler listesini <b>tarih aralığı 01.01.{new Date().getFullYear()} – bugün</b> olacak şekilde Excel'e aktarın (yarışmada kullandığınız dökümün aynısı, yalnızca tüm yıl).</li>
            <li>Dosyayı seçip <b>Önizle</b>'ye basın; hangi işlemlerin ekleneceğini kontrol edin.</li>
            <li><b>Onayla ve kaydet</b>. Aynı dosyayı ya da güncel dökümü istediğiniz kadar tekrar yükleyebilirsiniz: işlemler iki kez eklenmez, durumu değişen (ör. beklemede → onaylandı) işlemler güncellenir.</li>
          </ol>
          <p className="mb-4 text-xs text-white/50">Bu bölüm yarışma cirosunu etkilemez; yarışma hesapları ayrı kalır.</p>
          <PerfUpload />
        </section>
      </main>
    </>
  );
}
