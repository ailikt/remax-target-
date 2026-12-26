import Link from "next/link";
import { AppHeader } from "@/components/AppHeader";
import { AutoRefresh } from "@/components/AutoRefresh";
import { Countdown } from "@/components/Countdown";
import { CategoryCard, LeaderboardTable, TeamCard } from "@/components/standings";
import { Avatar, PhaseBadge, Progress, RankDelta, SectionTitle, StatusBadge, tone } from "@/components/ui";
import { requireUser } from "@/lib/auth/session";
import { TX_STATUS_LABELS } from "@/lib/defaults";
import { deltaVsSnapshot, transactionEligibility } from "@/lib/engine/engine";
import { dateTr, pct, tl } from "@/lib/format";
import { currentCompetition, getStandings, latestSnapshots } from "@/lib/services/competition";
import { Celebrations } from "@/components/Celebrations";
import { AssistantChat } from "@/components/AssistantChat";
import { cardFileName, cardUrl, celebrationLabel, celebrationMessage, celebrationPeople, upcomingCelebrations } from "@/lib/celebrations";
import { CardShare } from "@/components/CardShare";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { missingProfileFields, PROFILE_SKIP_COOKIE } from "@/lib/profile";
import { todayIso } from "@/lib/config";
import { assistantEnabled } from "@/lib/services/assistant";
import { BADGES, computeBadges } from "@/lib/badges";
import { BadgeShelf } from "@/components/Badges";
import { yearPerformance } from "@/lib/services/performance";

export const dynamic = "force-dynamic";

export default async function PanelPage({ searchParams }: { searchParams: Promise<{ danisman?: string }> }) {
  const user = await requireUser();
  const comp = await currentCompetition();
  if (!comp) return <div className="p-8">Aktif yarışma yok.</div>;
  const { ds, st } = await getStandings(comp.id);
  const sp = await searchParams;
  // Danışman yalnızca kendi verisini görür; yönetici önizleme için danışman seçebilir
  const consultantId = user.role !== "consultant" ? sp.danisman ?? st.consultants[0]?.consultantId : user.consultant_id;
  const me = st.consultants.find((c) => c.consultantId === consultantId);
  // Profili eksik danışman girişte önce profil sayfasına yönlendirilir ("Daha sonra" derse 1 gün sorulmaz)
  const myRow = user.role === "consultant" ? ds.consultants.find((c) => c.id === user.consultant_id) : null;
  const missing = missingProfileFields(myRow);
  if (missing.length && !(await cookies()).get(PROFILE_SKIP_COOKIE)) redirect("/profil");
  const snaps = await latestSnapshots(comp.id);
  const prev = snaps[0] ? { label: snaps[0].label, data: snaps[0].data } : null;
  const rules = comp.rules;

  if (!me) {
    return (
      <>
        <AppHeader user={user} competitionName={comp.name} />
        <main className="mx-auto max-w-3xl p-8 text-center text-white/60">Bu yarışmada adınıza bir katılım kaydı bulunamadı. Lütfen yönetimle iletişime geçin.</main>
      </>
    );
  }

  const delta = deltaVsSnapshot(st, me.consultantId, prev);
  const badges = computeBadges(st, snaps.map((x) => x.data));
  const myBadges = badges[me.consultantId] ?? [];
  const perfYear = todayIso().slice(0, 4);
  const perf = await yearPerformance(perfYear).catch(() => null);
  const myPerf = perf?.people.find((p) => p.consultant.id === me.consultantId);
  const league = ds.leagues.find((l) => l.id === me.leagueId);
  const leagueRes = st.leagues.find((l) => l.leagueId === me.leagueId);
  const leagueRows = st.consultants.filter((c) => c.leagueId === me.leagueId);
  const team = st.teams.find((t) => t.teamId === me.teamId);
  const ref = st.referrals.find((r) => r.consultantId === me.consultantId);
  const refCount = ref?.count ?? me.referralCount;
  const myTx = ds.transactions.filter((t) => t.consultant_id === me.consultantId).sort((a, b) => (a.transaction_date < b.transaction_date ? 1 : -1));
  const period = { start: comp.start_date, end: comp.end_date };
  const lt = tone(league?.color);
  const isLeagueLeader = leagueRes?.winnerId === me.consultantId;
  const isOfficeLeader = st.office.winnerId === me.consultantId;

  return (
    <>
      <AppHeader user={user} competitionName={comp.name} />
      <AutoRefresh />
      <main className="mx-auto max-w-7xl space-y-6 px-4 py-6">
        {user.role !== "consultant" && (
          <form className="card no-print flex flex-wrap items-center gap-2 p-3 text-sm">
            <span className="text-white/60">Yönetici önizleme — danışman:</span>
            <select name="danisman" defaultValue={me.consultantId} className="input max-w-xs">
              {st.consultants.map((c) => <option key={c.consultantId} value={c.consultantId}>{c.code} · {c.name}</option>)}
            </select>
            <button className="btn-ghost btn-sm">Göster</button>
          </form>
        )}

        {/* Kişisel kutlama (bugün) */}
        {(() => {
          const mine = upcomingCelebrations(ds.consultants.filter((c) => c.id === me.consultantId), todayIso(), 0);
          return mine.map((c) => (
            <section key={c.kind} className="card-gold grid items-center gap-6 p-5 md:grid-cols-[1fr_auto]">
              <div className="flex items-center gap-4">
                <div className="text-5xl">{c.kind === "birthday" ? "🎂" : "🎉"}</div>
                <div>
                  <div className="h-display text-2xl font-bold gold-text">{c.kind === "birthday" ? `İyi ki doğdunuz, ${me.name.split(" ")[0]}!` : `Ofisimizde ${c.years}. yılınız kutlu olsun!`}</div>
                  <div className="text-sm text-white/70">{celebrationMessage(c.kind, c.years, `${c.consultantId}:${c.date.slice(0, 4)}`)}</div>
                  <div className="mt-1 text-xs text-white/40">Kartınızı indirip paylaşabilirsiniz.</div>
                </div>
              </div>
              <div className="w-full md:w-72"><CardShare src={cardUrl(c)} fileName={cardFileName(c)} title={celebrationLabel(c)} size={288} /></div>
            </section>
          ));
        })()}

        {missing.length > 0 && (
          <Link href="/profil" className="card flex flex-wrap items-center gap-4 border-gold-500/40 p-4 hover:border-gold-400">
            <div className="text-3xl">👤</div>
            <div className="min-w-[200px] flex-1">
              <div className="font-bold">Profilinizi tamamlayın</div>
              <div className="text-sm text-white/60">Eksik: {missing.join(", ")}</div>
            </div>
            <span className="btn-gold btn-sm">Tamamla →</span>
          </Link>
        )}

        {/* HERO */}
        <section className="card-gold relative overflow-hidden p-6">
          <div className={`pointer-events-none absolute -left-20 -top-20 h-72 w-72 rounded-full ${lt.bg} blur-3xl`} />
          <div className="relative grid gap-6 lg:grid-cols-[1fr_auto]">
            <div className="flex flex-wrap items-center gap-5">
              <Avatar name={me.name} url={me.photoUrl} size={96} ring="ring-gold-400" />
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className={`badge border ${lt.border} ${lt.bg} ${lt.text}`}>{me.leagueName ?? "Lig atanmamış"} · sabit lig</span>
                  {me.teamName && <span className="badge bg-white/10">{me.isTeamLeader ? "★ Takım Lideri · " : ""}{me.teamName}</span>}
                  <PhaseBadge phase={st.phase} />
                </div>
                <h1 className="h-display mt-2 text-4xl font-bold">{me.name}</h1>
                <div className="mt-1 text-sm text-white/50">{me.code}</div>
                <div className="mt-3 font-display text-5xl font-bold gold-text tabular-nums">{tl(me.revenue)}</div>
                <div className="text-xs uppercase tracking-widest text-white/50">Doğrulanmış kişisel ciro · {me.txCount} tamamlanmış işlem</div>
              </div>
            </div>
            <div className="flex flex-col items-start gap-2 lg:items-end">
              <div className="text-[11px] font-bold uppercase tracking-[.25em] text-white/60">Yarışma bitişine kalan</div>
              <Countdown end={comp.end_date} />
              <div className="text-xs text-white/50">{dateTr(comp.start_date)} – {dateTr(comp.end_date)}</div>
            </div>
          </div>
        </section>

        {/* KPI */}
        <section className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-6">
          {[
            ["Ofis sıralaması", `#${me.officeRank}`, <RankDelta key="d" v={delta.rankDelta} />],
            ["Lig sıralaması", me.leagueRank ? `#${me.leagueRank}` : "—", <RankDelta key="d" v={delta.leagueRankDelta} />],
            ["Takım içi sıra", me.teamRank ? `#${me.teamRank}` : "—", team ? <span key="d" className="text-white/50">Takım #{team.rank}</span> : null],
            ["Hedef gerçekleşme", pct(me.progressPct), <span key="d" className="text-white/50">Lig min. {league ? tl(league.min_revenue) : "—"}</span>],
            ["Minimuma kalan", me.meetsLeagueMin ? "Sağlandı ✓" : tl(me.remainingToMin), null],
            ["Haftalık değişim", delta.revenueDelta === null ? "—" : `${delta.revenueDelta >= 0 ? "+" : ""}${tl(delta.revenueDelta)}`, <span key="d" className="text-white/50">{delta.previousLabel ? `${delta.previousLabel} yayınına göre` : "Yayın yok"}</span>],
          ].map(([label, value, sub], i) => (
            <div key={i} className="card p-4">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-white/50">{label}</div>
              <div className="mt-1 font-display text-2xl font-bold tabular-nums">{value}</div>
              <div className="mt-0.5 text-xs">{sub}</div>
            </div>
          ))}
        </section>

        {/* Yıllık performans (yarışmadan bağımsız) */}
        {perf && perf.total > 0 && myPerf && (
          <section className="card p-5">
            <SectionTitle kicker={`${perfYear} · yıllık performans`} title={myPerf.rank ? `Ofiste ${myPerf.rank}. sıradasınız` : "Bu yıl henüz onaylı işleminiz yok"} />
            <div className="flex flex-wrap items-end gap-6">
              <div><div className="text-xs text-white/50">Yıllık ciro</div><div className="font-display text-2xl font-bold text-gold-200">{tl(myPerf.revenue)}</div></div>
              <div><div className="text-xs text-white/50">İşlem</div><div className="font-display text-2xl font-bold">{myPerf.deals.toLocaleString("tr-TR")}</div></div>
              <div><div className="text-xs text-white/50">Sıralamadaki danışman</div><div className="font-display text-2xl font-bold">{perf.activeSellers}</div></div>
              <Link href="/performans" className="ml-auto text-sm text-gold-300 hover:underline">Yıllık sıralamanın tamamı →</Link>
            </div>
          </section>
        )}

        {/* Rozetlerim */}
        <section className="card p-5">
          <SectionTitle kicker={`${myBadges.length} / ${BADGES.length} rozet`} title="Rozetlerim" />
          <BadgeShelf earned={myBadges} />
          <Link href="/siralama?sekme=rozet" className="mt-3 inline-block text-sm text-gold-300 hover:underline">Kimler hangi rozeti kazandı? →</Link>
        </section>

        {/* Portföy */}
        <section className="grid grid-cols-2 gap-3 md:grid-cols-4">
          <div className="card p-4"><div className="text-[11px] font-semibold uppercase tracking-wider text-white/50">Aktif ilan</div><div className="mt-1 font-display text-2xl font-bold">{me.activeListings ?? "—"}</div><div className="text-xs text-white/40">{me.portfolioAsOf ? `${dateTr(me.portfolioAsOf)} itibarıyla` : "Henüz girilmedi"}</div></div>
          <div className="card p-4"><div className="text-[11px] font-semibold uppercase tracking-wider text-white/50">Yeni portföy (dönem)</div><div className="mt-1 font-display text-2xl font-bold">{me.newListings ?? "—"}</div><div className="text-xs text-white/40">Yarışma döneminde eklenen</div></div>
          <div className="card col-span-2 p-4"><div className="text-[11px] font-semibold uppercase tracking-wider text-white/50">Portföy sıralaması</div><div className="mt-1 font-display text-2xl font-bold">{me.activeListings == null ? "—" : `#${1 + st.consultants.filter((c) => (c.activeListings ?? -1) > (me.activeListings ?? -1)).length}`}</div><div className="text-xs text-white/40">Aktif ilan sayısına göre ofis içi sıra</div></div>
        </section>

        {/* Yapay zekâ asistanı */}
        <AssistantChat enabled={assistantEnabled()} firstName={me.name.split(" ")[0]} consultantId={user.role === "consultant" ? undefined : me.consultantId} />

        {/* Ödül durumu */}
        <section className="grid gap-4 lg:grid-cols-3">
          <div className="card p-5">
            <div className="text-[11px] font-bold uppercase tracking-[.2em] text-gold-400">🏆 Ofis Ciro Şampiyonu</div>
            <div className="mt-2 flex items-center justify-between"><span className="text-sm text-white/60">Min. {tl(rules.officeChampion.minRevenue)}</span><StatusBadge status={st.office.status} /></div>
            <Progress className="mt-3" value={(me.revenue / rules.officeChampion.minRevenue) * 100} />
            <p className="mt-2 text-sm">
              {isOfficeLeader ? <b className="text-gold-300">Şu an ofis lideri sizsiniz!</b> : me.meetsOfficeMin ? "Minimum şartı sağladınız." : `Minimuma ${tl(rules.officeChampion.minRevenue - me.revenue)} kaldı.`}
            </p>
            <p className="mt-1 text-xs text-white/50">Ödül: {rules.officeChampion.prize}. Ofis şampiyonu lig ödülü alamaz.</p>
          </div>
          <div className={`card border p-5 ${lt.border}`}>
            <div className={`text-[11px] font-bold uppercase tracking-[.2em] ${lt.text}`}>🌍 {league?.name ?? "Lig"} Ödülü</div>
            <div className="mt-2 flex items-center justify-between"><span className="text-sm text-white/60">Min. {league ? tl(league.min_revenue) : "—"}</span>{leagueRes && <StatusBadge status={leagueRes.status} />}</div>
            <Progress className="mt-3" value={me.progressPct} bar={lt.bar} />
            <p className="mt-2 text-sm">
              {isLeagueLeader ? <b className="text-gold-300">Lig ödülünde güncel lider sizsiniz!</b>
                : leagueRes?.tiedIds.includes(me.consultantId) ? <b className="text-crimson-400">Eşit ciro — yönetim kararı bekleniyor.</b>
                : me.meetsLeagueMin ? "Minimum ciro şartını sağladınız." : `Minimuma ${tl(me.remainingToMin)} kaldı.`}
            </p>
            {leagueRes?.transferNote && <p className="mt-1 text-xs text-white/50">{leagueRes.transferNote}</p>}
            <p className="mt-1 text-xs text-white/50">Ödül: {league?.prize}</p>
          </div>
          <div className="card p-5">
            <div className="text-[11px] font-bold uppercase tracking-[.2em] text-royal-400">🤝 Referans Ödülü</div>
            <div className="mt-2 flex items-end gap-2"><span className="font-display text-4xl font-bold">{refCount}</span><span className="pb-1 text-white/50">/ {rules.referral.minRecruits} yeni danışman</span></div>
            <Progress className="mt-3" value={(refCount / rules.referral.minRecruits) * 100} bar="from-royal-600 to-royal-400" />
            <p className="mt-2 text-sm">{refCount >= rules.referral.minRecruits ? <b className="text-emerald-300">Referans hedefini tamamladınız!</b> : `Hedefe ${rules.referral.minRecruits - refCount} referans kaldı.`}</p>
            {ref?.pending ? <p className="text-xs text-white/50">{ref.pending} referans onay bekliyor.</p> : null}
            <p className="mt-1 text-xs text-white/50">Ödül: {rules.referral.prize}</p>
          </div>
        </section>

        <Celebrations consultants={celebrationPeople(ds)} today={todayIso()} days={14} />

        {/* Takım */}
        {team && (
          <section>
            <SectionTitle kicker="Takım" title="Takımın ödül uygunluk durumu" right={st.teamCategory.winnerId === team.teamId ? <StatusBadge status={st.teamCategory.status} /> : <span className={`badge ${team.eligible ? "bg-emerald-500/15 text-emerald-300" : "bg-crimson-500/15 text-crimson-400"}`}>{team.eligible ? "Şartlar sağlandı · takım #" + team.rank : "Takım şartları eksik"}</span>} />
            <div className="grid gap-4 lg:grid-cols-[1fr_1fr]">
              <TeamCard t={team} minRevenue={rules.team.minRevenue} minActive={rules.team.minActiveMembers} ratio={rules.team.minTransactingRatio} highlight />
              <CategoryCard res={st.teamCategory} st={st} icon="🛡️" />
            </div>
          </section>
        )}

        {/* Lig sıralaması */}
        <section className="card p-5">
          <SectionTitle kicker="Lig sıralaması" title={league?.name ?? "Lig"} right={<Link href="/siralama" className="btn-ghost btn-sm">Tüm sıralamalar →</Link>} />
          <LeaderboardTable rows={leagueRows} highlight={me.consultantId} show="league" badges={badges} />
        </section>

        {/* İşlemlerim */}
        <section className="card p-5">
          <SectionTitle kicker="Şeffaflık" title="Ciro detayım" />
          {me.breakdown.totalAsOf && (
            <p className="mb-3 text-sm text-white/70">{dateTr(me.breakdown.totalAsOf)} itibarıyla yönetim onaylı toplam: <b>{tl(me.breakdown.fromTotal)}</b> + sonrasındaki doğrulanmış işlemler: <b>{tl(me.breakdown.fromTransactions)}</b></p>
          )}
          <div className="overflow-x-auto">
            <table className="table">
              <thead><tr><th>İşlem No</th><th>Tarih</th><th>Durum</th><th className="text-right">Tutar</th><th>Ciroya dahil mi?</th></tr></thead>
              <tbody>
                {myTx.map((t) => {
                  const el = transactionEligibility(t, period);
                  const covered = el.eligible && me.breakdown.totalAsOf && t.transaction_date <= me.breakdown.totalAsOf;
                  return (
                    <tr key={t.id}>
                      <td className="font-mono text-xs">{t.external_ref}</td>
                      <td>{dateTr(t.transaction_date)}</td>
                      <td>{TX_STATUS_LABELS[t.status]}</td>
                      <td className="whitespace-nowrap text-right tabular-nums">{tl(t.amount)}</td>
                      <td className="text-xs">{el.eligible ? (covered ? <span className="text-white/60">Toplam kaydına dahil</span> : <span className="text-emerald-300">✓ Dahil</span>) : <span className="text-crimson-400">✕ {el.reasons.join(", ")}</span>}</td>
                    </tr>
                  );
                })}
                {myTx.length === 0 && <tr><td colSpan={5} className="py-4 text-center text-white/40">Kayıtlı işlem yok</td></tr>}
              </tbody>
            </table>
          </div>
          <p className="mt-2 text-xs text-white/40">Veriler yalnızca yönetim tarafından güncellenir. Hatalı gördüğünüz bir kayıt için yönetimle iletişime geçin.</p>
        </section>

        {/* Ödüller + şartlar */}
        <section className="grid gap-4 lg:grid-cols-2">
          <div className="card p-5">
            <SectionTitle kicker="Ödüller" title="Şampiyonlar Sezonu ödülleri" />
            <ul className="space-y-3 text-sm">
              <li className="flex justify-between gap-3"><span>🏆 Ofis Ciro Şampiyonu <span className="text-white/40">(min. {tl(rules.officeChampion.minRevenue)})</span></span><b className="text-right text-gold-300">{rules.officeChampion.prize}</b></li>
              {ds.leagues.sort((a, b) => a.sort_order - b.sort_order).map((l) => (
                <li key={l.id} className="flex justify-between gap-3"><span className={tone(l.color).text}>🌍 {l.name} <span className="text-white/40">(min. {tl(l.min_revenue)})</span></span><b className="text-right text-gold-300">{l.prize}</b></li>
              ))}
              <li className="flex justify-between gap-3"><span>🛡️ Takım Şampiyonu <span className="text-white/40">(min. {tl(rules.team.minRevenue)})</span></span><b className="text-right text-gold-300">{rules.team.prize}</b></li>
              <li className="flex justify-between gap-3"><span>🤝 Referans Ödülü <span className="text-white/40">(min. {rules.referral.minRecruits} danışman)</span></span><b className="text-right text-gold-300">{rules.referral.prize}</b></li>
            </ul>
          </div>
          <div className="card p-5">
            <SectionTitle kicker="Resmi" title="Yarışma katılım şartları" />
            <ol className="list-decimal space-y-1.5 pl-5 text-sm text-white/80">{rules.officialTerms.map((t, i) => <li key={i}>{t}</li>)}</ol>
          </div>
        </section>
      </main>
    </>
  );
}
