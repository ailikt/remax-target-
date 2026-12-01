import { ActionForm } from "@/components/ActionForm";
import { TeamCard } from "@/components/standings";
import { SectionTitle } from "@/components/ui";
import { currentCompetition, getStandings } from "@/lib/services/competition";
import { deleteTeamAction, saveTeamAction } from "../actions";

export default async function TeamsPage() {
  const comp = (await currentCompetition())!;
  const { ds, st } = await getStandings(comp.id);
  const people = ds.consultants.sort((a, b) => a.full_name.localeCompare(b.full_name, "tr"));
  const r = comp.rules.team;
  return (
    <>
      <div className="card p-5">
        <SectionTitle kicker="Yeni" title="Takım oluştur" />
        <ActionForm action={saveTeamAction} className="flex flex-wrap items-end gap-3" resetOnSuccess>
          <div className="flex-1"><label className="label">Takım adı</label><input name="name" required className="input" /></div>
          <div className="flex-1"><label className="label">Takım lideri</label>
            <select name="leader_consultant_id" className="input"><option value="">— Sonra belirle —</option>{people.map((p) => <option key={p.id} value={p.id}>{p.full_name} ({p.code})</option>)}</select></div>
          <button className="btn-gold">Oluştur</button>
        </ActionForm>
        <p className="mt-2 text-xs text-white/40">Üye atamaları Danışmanlar ekranından yapılır. Lider otomatik olarak takıma üye atanır. Şartlar: lider dahil en az {r.minActiveMembers} aktif (doğrulanmış) üye, aktiflerin %{Math.round(r.minTransactingRatio * 100)}'ı işlem (yukarı yuvarlanır), min. {r.minRevenue.toLocaleString("tr-TR")} TL takım cirosu.</p>
      </div>
      {st.teams.map((t) => (
        <div key={t.teamId} className="grid gap-4 lg:grid-cols-[1fr_340px]">
          <TeamCard t={t} minRevenue={r.minRevenue} minActive={r.minActiveMembers} ratio={r.minTransactingRatio} highlight={st.teamCategory.winnerId === t.teamId} />
          <div className="card space-y-3 p-5">
            <div className="text-sm font-semibold">Düzenle</div>
            <ActionForm action={saveTeamAction} className="space-y-2">
              <input type="hidden" name="id" value={t.teamId} />
              <input name="name" defaultValue={t.name} className="input" />
              <label className="label">Lider</label>
              <select name="leader_consultant_id" defaultValue={t.leaderId ?? ""} className="input">
                <option value="">— Lider yok —</option>{people.map((p) => <option key={p.id} value={p.id}>{p.full_name}</option>)}
              </select>
              <label className="label">Ortak lider (isteğe bağlı)</label>
              <select name="co_leader_id" defaultValue={ds.participations.find((p) => p.team_id === t.teamId && p.co_leader)?.consultant_id ?? ""} className="input">
                <option value="">— Yok —</option>{people.map((p) => <option key={p.id} value={p.id}>{p.full_name}</option>)}
              </select>
              <button className="btn-gold w-full">Kaydet</button>
            </ActionForm>
            <ActionForm action={deleteTeamAction} confirm={`${t.name} silinsin mi? Üyeler takımsız kalır.`}>
              <input type="hidden" name="id" value={t.teamId} />
              <button className="btn-ghost w-full text-crimson-400">Takımı sil</button>
            </ActionForm>
          </div>
        </div>
      ))}
    </>
  );
}
