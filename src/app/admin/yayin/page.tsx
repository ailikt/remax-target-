import Link from "next/link";
import { ActionForm } from "@/components/ActionForm";
import { SectionTitle } from "@/components/ui";
import { daysBetween } from "@/lib/engine/engine";
import { todayIso } from "@/lib/config";
import { dateTimeTr, dateTr } from "@/lib/format";
import { currentCompetition, latestSnapshots } from "@/lib/services/competition";
import { deleteSnapshotAction, publishAction } from "../actions";

export default async function PublishPage() {
  const comp = (await currentCompetition())!;
  const snaps = await latestSnapshots(comp.id);
  const today = todayIso();
  const week = Math.max(1, Math.floor(daysBetween(comp.start_date, today) / 7) + 1);
  return (
    <>
      <div className="card p-5">
        <SectionTitle kicker="Haftalık sıralama" title="Sıralamayı yayınla" />
        <p className="mb-3 text-sm text-white/60">Yayın, şu anki doğrulanmış verilerle sunucuda hesaplanan sıralamanın değişmez bir kopyasıdır. Danışmanların “haftalık ciro değişimi” ve “önceki haftaya göre sıra değişimi” en son yayına göre hesaplanır. Önceki yayınlar otomatik arşivlenir.</p>
        <ActionForm action={publishAction} className="flex flex-wrap items-end gap-3" confirm="Güncel sıralama haftalık olarak yayınlansın mı?">
          <div className="flex-1"><label className="label">Hafta etiketi</label><input name="label" required defaultValue={`${week}. Hafta (${dateTr(today)})`} className="input" /></div>
          <button className="btn-gold">📣 Yayınla</button>
        </ActionForm>
      </div>
      <div className="card p-5">
        <SectionTitle kicker="Arşiv" title="Geçmiş haftaların sıralamaları" />
<div className="overflow-x-auto">        <table className="table">
          <thead><tr><th>Hafta</th><th>Yayın</th><th>Yayınlayan</th><th>Durum</th><th>Lider</th><th></th></tr></thead>
          <tbody>
            {snaps.map((s) => (
              <tr key={s.id}>
                <td className="font-semibold">{s.label}</td><td>{dateTimeTr(s.published_at)}</td><td>{s.published_by}</td>
                <td>{s.archived ? <span className="badge bg-white/10">Arşiv</span> : <span className="badge bg-gold-500/15 text-gold-300">Güncel yayın</span>}</td>
                <td>{s.data.consultants[0]?.name ?? "—"}</td>
                <td className="flex gap-1">
                  <Link href={`/siralama?hafta=${s.id}`} className="btn-ghost btn-sm">Görüntüle</Link>
                  <a href={`/api/rapor/excel?hafta=${s.id}`} className="btn-ghost btn-sm">Excel</a>
                  <a href={`/api/rapor/pdf?hafta=${s.id}`} className="btn-ghost btn-sm">PDF</a>
                  <ActionForm action={deleteSnapshotAction} confirm="Bu yayın kalıcı olarak silinsin mi?" inlineFlash={false}><input type="hidden" name="id" value={s.id} /><button className="btn-ghost btn-sm text-crimson-400">Sil</button></ActionForm>
                </td>
              </tr>
            ))}
            {snaps.length === 0 && <tr><td colSpan={6} className="py-4 text-center text-white/40">Henüz yayın yok</td></tr>}
          </tbody>
        </table></div>
      </div>
    </>
  );
}
