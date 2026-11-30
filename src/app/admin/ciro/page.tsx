import { ActionForm } from "@/components/ActionForm";
import { SectionTitle } from "@/components/ui";
import { todayIso } from "@/lib/config";
import { dateTimeTr, dateTr, tl } from "@/lib/format";
import { currentCompetition, getStandings } from "@/lib/services/competition";
import { manualTotalAction, revokeTotalAction } from "../actions";

export default async function TotalsPage() {
  const comp = (await currentCompetition())!;
  const { ds, st } = await getStandings(comp.id);
  const people = [...ds.consultants].sort((a, b) => a.code.localeCompare(b.code));
  const name = (id: string) => ds.consultants.find((c) => c.id === id)?.full_name ?? "?";
  const totals = [...ds.totals].sort((a, b) => (a.created_at < b.created_at ? 1 : -1));
  const today = todayIso();
  const asOfDefault = today > comp.end_date ? comp.end_date : today < comp.start_date ? comp.start_date : today;
  return (
    <>
      <div className="card p-5">
        <SectionTitle kicker="Manuel güncelleme" title="Doğrulanmış toplam sezon cirosu" />
        <div className="mb-4 rounded-lg border border-gold-500/30 bg-gold-500/5 p-3 text-sm text-white/80">
          Toplam kaydı, <b>geçerlilik tarihine kadarki tüm doğrulanmış işlemleri kapsar</b> ve o tarihe kadar girilmiş işlem cirosunun yerine geçer.
          Bu tarihten <b>sonraki</b> doğrulanmış işlemler toplamın üzerine eklenir. Böylece ciro asla iki kez sayılmaz.
        </div>
        <ActionForm action={manualTotalAction} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3" resetOnSuccess>
          <div className="lg:col-span-2"><label className="label">Danışman *</label>
            <select name="consultant_id" required defaultValue="" className="input"><option value="" disabled>— Seçin —</option>{people.map((p) => {
              const s = st.consultants.find((x) => x.consultantId === p.id);
              return <option key={p.id} value={p.id}>{p.code} · {p.full_name} (şu an {tl(s?.revenue ?? 0)})</option>;
            })}</select></div>
          <div><label className="label">Geçerlilik tarihi *</label><input name="as_of_date" type="date" required defaultValue={asOfDefault} min={comp.start_date} max={comp.end_date} className="input" /></div>
          <div><label className="label">Toplam sezon cirosu (TL) *</label><input name="verified_total" required inputMode="decimal" className="input" /></div>
          <div><label className="label">Tamamlanmış işlem sayısı *</label><input name="completed_count" required type="number" min={0} step="0.5" className="input" /></div>
          <div><label className="label">Onaylı referans sayısı</label><input name="approved_referrals" type="number" min={0} className="input" placeholder="Boş = kayıtlardan" /></div>
          <div className="sm:col-span-2 lg:col-span-3"><label className="label">Not</label><input name="note" className="input" placeholder="Ör. muhasebe mutabakatı" /></div>
          <label className="flex items-start gap-2 text-sm sm:col-span-2 lg:col-span-3">
            <input type="checkbox" name="confirmed" required className="mt-0.5 h-4 w-4 accent-[#d4af37]" />
            Girilen tutarın; yalnızca tamamlanmış, tapu devri gerçekleşmiş, ofis payı tahsil edilmiş ve belgelerle doğrulanmış işlemlerden oluşan <b>doğrulanmış yarışma cirosu</b> olduğunu onaylıyorum.
          </label>
          <div><button className="btn-gold">Toplamı kaydet</button></div>
        </ActionForm>
      </div>
      <div className="card p-5">
        <SectionTitle kicker="Geçmiş" title="Toplam ciro kayıtları" />
        <div className="overflow-x-auto">
          <table className="table">
            <thead><tr><th>Danışman</th><th>Geçerlilik</th><th className="text-right">Toplam</th><th className="text-right">İşlem</th><th className="text-right">Referans</th><th>Kaynak</th><th>Kaydeden / Tarih</th><th></th></tr></thead>
            <tbody>
              {totals.map((t) => (
                <tr key={t.id} className={t.superseded ? "opacity-50" : ""}>
                  <td>{name(t.consultant_id)}</td><td>{dateTr(t.as_of_date)}</td><td className="text-right tabular-nums">{tl(t.verified_total)}</td>
                  <td className="text-right">{t.completed_count}</td><td className="text-right">{t.approved_referrals ?? "—"}</td>
                  <td>{t.source === "import" ? "Aktarım" : "Manuel"}{t.superseded && <span className="ml-1 text-[10px]">(geçersiz)</span>}</td>
                  <td className="text-xs text-white/60">{t.created_by}<br />{dateTimeTr(t.created_at)}</td>
                  <td>{!t.superseded && <ActionForm action={revokeTotalAction} confirm="Bu toplam kaydı geri alınsın mı? Ciro işlemlerden yeniden hesaplanır."><input type="hidden" name="id" value={t.id} /><button className="btn-ghost btn-sm">Geri al</button></ActionForm>}</td>
                </tr>
              ))}
              {totals.length === 0 && <tr><td colSpan={8} className="py-4 text-center text-white/40">Kayıt yok</td></tr>}
            </tbody>
          </table>
        </div>
      </div>
    </>
  );
}
