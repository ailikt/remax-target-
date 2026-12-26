import Link from "next/link";
import { AppHeader } from "@/components/AppHeader";
import { AutoRefresh } from "@/components/AutoRefresh";
import { Countdown } from "@/components/Countdown";
import { CategoryCard, LeaderboardTable, TeamCard } from "@/components/standings";
import { PhaseBadge, SectionTitle, tone } from "@/components/ui";
import { requireUser } from "@/lib/auth/session";
import { getStore } from "@/lib/data";
import type { StandingsResult } from "@/lib/engine/types";
import { dateTimeTr } from "@/lib/format";
import { currentCompetition, getStandings, latestSnapshots } from "@/lib/services/competition";
import { computeBadges } from "@/lib/badges";
import { BadgeBoard } from "@/components/Badges";

export const dynamic = "force-dynamic";

const TABS = [
  ["genel", "Ödül Durumu"],
  ["ofis", "Ofis Sıralaması"],
  ["lig", "Lig Sıralamaları"],
  ["takim", "Takımlar"],
  ["referans", "Referanslar"],
  ["portfoy", "Portföy"],
  ["rozet", "🏅 Rozetler"],
] as const;

export default async function RankingPage({ searchParams }: { searchParams: Promise<{ sekme?: string; q?: string; lig?: string; takim?: string; hafta?: string }> }) {
  const user = await requireUser();
  const comp = await currentCompetition();
  if (!comp) return <div className="p-8">Aktif yarışma yok.</div>;
  const sp = await searchParams;
  const tab = sp.sekme ?? "genel";
  const live = await getStandings(comp.id);
  const snaps = await latestSnapshots(comp.id);
  const snap = sp.hafta ? await getStore().get("ranking_snapshots", sp.hafta) : null;
  const st: StandingsResult = snap && snap.competition_id === comp.id ? snap.data : live.st;
  // Rozetler her zaman canlı veriden (yayınlanmış haftalar geçmiş karşılaştırma için)
  const badges = computeBadges(live.st, snaps.map((x) => x.data));
  const leagues = [...live.ds.leagues].sort((a, b) => a.sort_order - b.sort_order);
  const q = (sp.q ?? "").toLocaleLowerCase("tr");
  const filtered = st.consultants.filter(
    (c) => (!q || c.name.toLocaleLowerCase("tr").includes(q) || c.code.toLowerCase().includes(q)) && (!sp.lig || c.leagueId === sp.lig) && (!sp.takim || c.teamId === sp.takim),
  );
  const me = user.consultant_id;
  const qs = (o: Record<string, string | undefined>) => "?" + new URLSearchParams(Object.entries({ ...sp, ...o }).filter(([, v]) => v) as [string, string][]).toString();

  return (
    <>
      <AppHeader user={user} competitionName={comp.name} />
      {!snap && <AutoRefresh />}
      <main className="mx-auto max-w-7xl space-y-5 px-4 py-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <div className="text-[11px] font-bold uppercase tracking-[.25em] text-gold-400">{comp.name}</div>
            <h1 className="h-display text-4xl font-bold">Sıralamalar</h1>
            <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-white/50">
              <PhaseBadge phase={st.phase} />
              {snap ? <span className="badge bg-royal-500/20 text-royal-400">Yayınlanmış hafta: {snap.label} · {dateTimeTr(snap.published_at)}</span> : <span>Canlı · sunucu tarafında hesaplandı {dateTimeTr(st.generatedAt)}</span>}
            </div>
          </div>
          <Countdown end={comp.end_date} compact />
        </div>

        <form className="card no-print flex flex-wrap items-end gap-3 p-3">
          <input type="hidden" name="sekme" value={tab} />
          <div className="min-w-[180px] flex-1"><label className="label">Ara</label><input name="q" defaultValue={sp.q} placeholder="Ad veya kod" className="input" /></div>
          <div><label className="label">Lig</label>
            <select name="lig" defaultValue={sp.lig ?? ""} className="input"><option value="">Tümü</option>{leagues.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}</select></div>
          <div><label className="label">Takım</label>
            <select name="takim" defaultValue={sp.takim ?? ""} className="input"><option value="">Tümü</option>{live.ds.teams.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}</select></div>
          <div><label className="label">Hafta</label>
            <select name="hafta" defaultValue={sp.hafta ?? ""} className="input"><option value="">Canlı (güncel)</option>{snaps.map((s) => <option key={s.id} value={s.id}>{s.label}{s.archived ? " (arşiv)" : ""}</option>)}</select></div>
          <button className="btn-gold">Filtrele</button>
          <Link href="/siralama" className="btn-ghost">Temizle</Link>
        </form>

        <nav className="no-print flex flex-wrap gap-2">
          {TABS.map(([k, l]) => (
            <Link key={k} href={qs({ sekme: k })} className={`rounded-full px-4 py-1.5 text-sm font-semibold ${tab === k ? "bg-gold-500 text-[#050c1f]" : "bg-white/5 text-white/80 hover:bg-white/10"}`}>{l}</Link>
          ))}
        </nav>

        {tab === "genel" && (
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            <CategoryCard res={st.office} st={st} />
            {st.leagues.map((l) => <CategoryCard key={l.key} res={l} st={st} accent={l.color} icon="🌍" />)}
            <CategoryCard res={st.teamCategory} st={st} icon="🛡️" />
            <div className="card p-5">
              <div className="text-[11px] font-bold uppercase tracking-[.2em] text-royal-400">🤝 Referans Ödülü</div>
              <div className="text-xs text-white/50">En az {st.referralMin} yeni danışman · şartı sağlayan herkes kazanır</div>
              <ul className="mt-3 space-y-1 text-sm">
                {st.referrals.filter((r) => r.qualifies).map((r) => <li key={r.consultantId} className="text-emerald-300">✓ {r.name} ({r.count})</li>)}
                {st.referrals.filter((r) => r.qualifies).length === 0 && <li className="text-white/50">Henüz hedefi tamamlayan yok.</li>}
              </ul>
            </div>
          </div>
        )}

        {tab === "ofis" && (
          <div className="card p-4"><SectionTitle kicker="Tüm ofis" title="Ofis ciro sıralaması" /><LeaderboardTable rows={filtered} highlight={me} badges={badges} /></div>
        )}

        {tab === "lig" && (
          <div className="space-y-5">
            {st.leagues.filter((l) => !sp.lig || l.leagueId === sp.lig).map((l) => (
              <div key={l.key} className={`card border p-4 ${tone(l.color).border}`}>
                <SectionTitle kicker={`Min. ${l.minRevenue.toLocaleString("tr-TR")} TL · ${l.prize}`} title={l.title} />
                <LeaderboardTable rows={filtered.filter((c) => c.leagueId === l.leagueId)} highlight={me} show="league" badges={badges} />
              </div>
            ))}
          </div>
        )}

        {tab === "takim" && (
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {st.teams.filter((t) => !sp.takim || t.teamId === sp.takim).map((t) => (
              <TeamCard key={t.teamId} t={t} minRevenue={comp.rules.team.minRevenue} minActive={comp.rules.team.minActiveMembers} ratio={comp.rules.team.minTransactingRatio} highlight={st.teamCategory.winnerId === t.teamId} />
            ))}
          </div>
        )}

        {tab === "rozet" && (
          <div className="space-y-4">
            <div className="card-gold p-5">
              <SectionTitle kicker="Otomatik kazanılır" title="Rozet vitrini" />
              <p className="text-sm text-white/70">Rozetler yalnızca doğrulanmış işlemler ve yayınlanan haftalık sıralamalar üzerinden otomatik hesaplanır. Liderlik ve “Yükselen Yıldız” rozetleri sıralama değiştikçe el değiştirir.</p>
            </div>
            <BadgeBoard badges={badges} people={live.st.consultants} me={me} />
          </div>
        )}

        {tab === "portfoy" && (
          <div className="card p-4">
            <SectionTitle kicker="Aktif ilan ve dönem içi yeni portföy" title="Portföy sıralaması" />
            <div className="overflow-x-auto">
              <table className="table">
                <thead><tr><th className="w-12">Sıra</th><th>Danışman</th><th className="hidden sm:table-cell">Lig</th><th className="hidden md:table-cell">Takım</th><th className="text-right">Aktif ilan</th><th className="text-right">Yeni portföy</th></tr></thead>
                <tbody>
                  {filtered.filter((c) => c.activeListings != null || c.newListings != null)
                    .sort((a, b) => (b.activeListings ?? 0) - (a.activeListings ?? 0) || (b.newListings ?? 0) - (a.newListings ?? 0) || a.name.localeCompare(b.name, "tr"))
                    .map((c, i) => (
                      <tr key={c.consultantId} className={c.consultantId === me ? "bg-gold-500/10" : ""}>
                        <td className="font-display font-bold">{i + 1}</td><td className="font-semibold">{c.name}</td>
                        <td className="hidden text-white/70 sm:table-cell">{c.leagueName ?? "—"}</td><td className="hidden text-white/70 md:table-cell">{c.teamName ?? "—"}</td>
                        <td className="text-right font-semibold tabular-nums text-gold-200">{c.activeListings ?? "—"}</td><td className="text-right tabular-nums">{c.newListings ?? "—"}</td>
                      </tr>
                    ))}
                  {filtered.every((c) => c.activeListings == null && c.newListings == null) && <tr><td colSpan={6} className="py-6 text-center text-white/40">Henüz portföy verisi girilmedi</td></tr>}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {tab === "referans" && (
          <div className="card p-4">
            <SectionTitle kicker={`Hedef: ${st.referralMin} yeni danışman`} title="Referans sıralaması" />
            <table className="table">
              <thead><tr><th>Danışman</th><th className="text-right">Onaylı</th><th className="text-right">Bekleyen</th><th>Durum</th></tr></thead>
              <tbody>
                {st.referrals.filter((r) => !q || r.name.toLocaleLowerCase("tr").includes(q)).map((r) => (
                  <tr key={r.consultantId} className={r.consultantId === me ? "bg-gold-500/10" : ""}>
                    <td className="font-semibold">{r.name}</td><td className="text-right">{r.count}</td><td className="text-right text-white/60">{r.pending}</td>
                    <td>{r.qualifies ? <span className="badge bg-emerald-500/15 text-emerald-300">Ödüle hak kazandı</span> : <span className="text-xs text-white/50">{r.remaining} kaldı</span>}</td>
                  </tr>
                ))}
                {st.referrals.length === 0 && <tr><td colSpan={4} className="py-4 text-center text-white/40">Referans kaydı yok</td></tr>}
              </tbody>
            </table>
          </div>
        )}
      </main>
    </>
  );
}
