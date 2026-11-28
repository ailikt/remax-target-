import { ActionForm } from "@/components/ActionForm";
import { SectionTitle } from "@/components/ui";
import { todayIso } from "@/lib/config";
import { dateTr } from "@/lib/format";
import { currentCompetition, getStandings } from "@/lib/services/competition";
import { addReferralAction, reviewReferralAction } from "../actions";

const LBL = { pending: ["Onay bekliyor", "bg-gold-500/15 text-gold-300"], approved: ["Onaylandı", "bg-emerald-500/15 text-emerald-300"], rejected: ["Reddedildi", "bg-crimson-500/15 text-crimson-400"] } as const;

export default async function ReferralsPage() {
  const comp = (await currentCompetition())!;
  const { ds, st } = await getStandings(comp.id);
  const people = [...ds.consultants].sort((a, b) => a.full_name.localeCompare(b.full_name, "tr"));
  const name = (id: string) => ds.consultants.find((c) => c.id === id)?.full_name ?? "?";
  const list = [...ds.referrals].sort((a, b) => (a.status === "pending" ? -1 : 1) - (b.status === "pending" ? -1 : 1) || (a.created_at < b.created_at ? 1 : -1));
  return (
    <>
      <div className="card p-5">
        <SectionTitle kicker={`Hedef: dönem içinde en az ${comp.rules.referral.minRecruits} yeni danışman`} title="Referans kaydı ekle" />
        <ActionForm action={addReferralAction} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4" resetOnSuccess>
          <div><label className="label">Referans veren *</label><select name="referrer_consultant_id" required defaultValue="" className="input"><option value="" disabled>— Seçin —</option>{people.map((p) => <option key={p.id} value={p.id}>{p.full_name}</option>)}</select></div>
          <div><label className="label">Yeni danışman *</label><input name="recruit_name" required className="input" /></div>
          <div><label className="label">Katılım tarihi *</label><input name="recruit_join_date" type="date" required defaultValue={todayIso()} min={comp.start_date} max={comp.end_date} className="input" /></div>
          <div><label className="label">Not</label><input name="note" className="input" /></div>
          <div><button className="btn-gold">Ekle</button></div>
        </ActionForm>
      </div>
      <div className="card p-5">
        <SectionTitle kicker="Ödül durumu" title="Referans hedefi" />
        <div className="flex flex-wrap gap-2">
          {st.referrals.map((r) => <span key={r.consultantId} className={`badge ${r.qualifies ? "bg-emerald-500/15 text-emerald-300" : "bg-white/10"}`}>{r.name}: {r.count}/{st.referralMin}</span>)}
        </div>
      </div>
      <div className="card p-5">
        <SectionTitle kicker={`${list.length} kayıt`} title="Referans kayıtları" />
        <div className="overflow-x-auto">
          <table className="table">
            <thead><tr><th>Referans veren</th><th>Yeni danışman</th><th>Katılım</th><th>Durum</th><th>Onay</th></tr></thead>
            <tbody>
              {list.map((r) => (
                <tr key={r.id}>
                  <td className="font-semibold">{name(r.referrer_consultant_id)}</td><td>{r.recruit_name}</td><td>{dateTr(r.recruit_join_date)}</td>
                  <td><span className={`badge ${(LBL[r.status] ?? LBL.pending)[1]}`}>{(LBL[r.status] ?? LBL.pending)[0]}</span></td>
                  <td>
                    <div className="flex gap-1">
                      {([["approved", "Onayla", "btn-gold"], ["rejected", "Reddet", "btn-ghost"], ["pending", "Beklemeye al", "btn-ghost"]] as const).filter(([st]) => st !== r.status).map(([st, label, cls]) => (
                        <ActionForm key={st} action={reviewReferralAction} inlineFlash={false}>
                          <input type="hidden" name="id" value={r.id} />
                          <input type="hidden" name="status" value={st} />
                          <button className={`${cls} btn-sm`}>{label}</button>
                        </ActionForm>
                      ))}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </>
  );
}
