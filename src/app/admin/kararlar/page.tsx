import { ActionForm } from "@/components/ActionForm";
import { SectionTitle, StatusBadge } from "@/components/ui";
import { dateTimeTr, tl } from "@/lib/format";
import { currentCompetition, getStandings } from "@/lib/services/competition";
import { decisionAction, revokeDecisionAction } from "../actions";

export default async function DecisionsPage() {
  const comp = (await currentCompetition())!;
  const { ds, st } = await getStandings(comp.id);
  const cats = [st.office, ...st.leagues, st.teamCategory];
  const label = (id: string) => st.consultants.find((c) => c.consultantId === id)?.name ?? st.teams.find((t) => t.teamId === id)?.name ?? id;
  const needs = cats.filter((c) => c.status === "tie_pending_decision" || c.decisionId);
  const history = [...ds.decisions].sort((a, b) => (a.decided_at < b.decided_at ? 1 : -1));
  return (
    <>
      <div className="card p-5">
        <SectionTitle kicker="Resmi şartlarda tanımlı olmayan durumlar" title="Yönetim kararı gereken eşitlikler" />
        <p className="mb-4 text-sm text-white/60">Kural motoru eşit cirolarda otomatik kazanan belirlemez. Aşağıdaki kategorilerde kararınızı gerekçesiyle kaydedin; karar tüm ekranlara ve raporlara yansır ve denetim kaydına işlenir.</p>
        {needs.length === 0 && <div className="rounded-lg bg-emerald-500/10 p-3 text-sm text-emerald-300">Şu anda karar gerektiren eşitlik yok.</div>}
        <div className="space-y-4">
          {needs.map((c) => (
            <div key={c.key} className="rounded-xl border border-white/10 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2"><div className="font-display text-xl font-bold">{c.title}</div><StatusBadge status={c.status} /></div>
              <div className="mt-1 text-sm text-white/60">Eşit adaylar: {c.tiedIds.map((id) => `${label(id)} (${tl(c.candidates.find((x) => x.id === id)?.revenue ?? 0)})`).join(" · ")}</div>
              {c.decisionId ? (
                <p className="mt-2 text-sm text-gold-300">Karar: {label(c.winnerId!)} — {c.note}</p>
              ) : (
                <ActionForm action={decisionAction} className="mt-3 grid gap-2 sm:grid-cols-[220px_1fr_auto]">
                  <input type="hidden" name="category" value={c.key} />
                  <input type="hidden" name="candidates" value={c.tiedIds.join(",")} />
                  <select name="winner_id" required defaultValue="" className="input"><option value="" disabled>Kazanan seçin</option>{c.tiedIds.map((id) => <option key={id} value={id}>{label(id)}</option>)}</select>
                  <input name="note" required className="input" placeholder="Karar gerekçesi (ör. yönetim kurulu toplantısı 28.11.2026)" />
                  <button className="btn-gold">Kararı kaydet</button>
                </ActionForm>
              )}
            </div>
          ))}
        </div>
      </div>
      <div className="card p-5">
        <SectionTitle kicker="Geçmiş" title="Kararlar" />
<div className="overflow-x-auto">        <table className="table">
          <thead><tr><th>Kategori</th><th>Kazanan</th><th>Gerekçe</th><th>Karar veren</th><th>Durum</th><th></th></tr></thead>
          <tbody>
            {history.map((d) => (
              <tr key={d.id} className={d.revoked ? "opacity-50" : ""}>
                <td>{cats.find((c) => c.key === d.category)?.title ?? d.category}</td><td>{label(d.winner_id)}</td><td className="text-sm">{d.note}</td>
                <td className="text-xs">{d.decided_by}<br />{dateTimeTr(d.decided_at)}</td><td>{d.revoked ? "Geri alındı" : "Geçerli"}</td>
                <td>{!d.revoked && <ActionForm action={revokeDecisionAction} confirm="Karar geri alınsın mı?"><input type="hidden" name="id" value={d.id} /><button className="btn-ghost btn-sm">Geri al</button></ActionForm>}</td>
              </tr>
            ))}
            {history.length === 0 && <tr><td colSpan={6} className="py-4 text-center text-white/40">Kayıt yok</td></tr>}
          </tbody>
        </table></div>
      </div>
    </>
  );
}
