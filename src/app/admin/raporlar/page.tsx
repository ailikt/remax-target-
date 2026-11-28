import { SectionTitle } from "@/components/ui";
import { currentCompetition, latestSnapshots } from "@/lib/services/competition";

export default async function ReportsPage() {
  const comp = (await currentCompetition())!;
  const snaps = await latestSnapshots(comp.id);
  return (
    <div className="card p-5">
      <SectionTitle kicker="Raporlar" title="Excel ve PDF raporları" />
      <div className="grid gap-4 md:grid-cols-2">
        <div className="rounded-xl border border-white/10 p-4">
          <div className="font-display text-lg font-bold">Güncel durum raporu</div>
          <p className="mb-3 text-sm text-white/60">Ofis, lig, takım ve referans sıralamaları; ödül uygunluğu; işlem listesi; değişiklik kayıtları.</p>
          <div className="flex gap-2"><a className="btn-gold" href="/api/rapor/excel">⬇ Excel</a><a className="btn-red" href="/api/rapor/pdf">⬇ PDF</a></div>
        </div>
        <div className="rounded-xl border border-white/10 p-4">
          <div className="font-display text-lg font-bold">Yayınlanmış haftalar</div>
          <ul className="mt-2 space-y-2 text-sm">
            {snaps.map((s) => (
              <li key={s.id} className="flex items-center justify-between gap-2">{s.label}
                <span className="flex gap-1"><a className="btn-ghost btn-sm" href={`/api/rapor/excel?hafta=${s.id}`}>Excel</a><a className="btn-ghost btn-sm" href={`/api/rapor/pdf?hafta=${s.id}`}>PDF</a></span>
              </li>
            ))}
            {snaps.length === 0 && <li className="text-white/40">Yayın yok</li>}
          </ul>
        </div>
      </div>
    </div>
  );
}
