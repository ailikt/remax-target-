import { redirect } from "next/navigation";
import { Crest } from "@/components/Brand";
import { Countdown } from "@/components/Countdown";
import { Avatar, tone } from "@/components/ui";
import { canViewAdmin, getSessionUser } from "@/lib/auth/session";
import type { CategoryResult, ConsultantStanding, StandingsResult } from "@/lib/engine/types";
import { dateTr, tl, tlShort } from "@/lib/format";
import { currentCompetition, getStandings } from "@/lib/services/competition";
import { TvStage } from "./TvStage";
import { cardUrl, celebrationLabel, celebrationPeople, upcomingCelebrations, whenLabel } from "@/lib/celebrations";
import { todayIso } from "@/lib/config";
import { logAccess } from "@/lib/services/access";

export const dynamic = "force-dynamic";

function Frame({ kicker, title, children, accent = "gold", endDate }: { kicker: string; title: string; children: React.ReactNode; accent?: string; endDate: string }) {
  const t = tone(accent);
  return (
    <div className="relative h-full w-full overflow-hidden bg-navy-950 p-16">
      <div className="absolute inset-0 bg-[radial-gradient(1200px_700px_at_0%_0%,rgba(31,63,122,.7),transparent_60%),radial-gradient(900px_600px_at_100%_100%,rgba(220,28,46,.25),transparent_60%)]" />
      <div className={`absolute -right-40 top-20 h-[600px] w-[600px] rounded-full ${t.bg} blur-3xl`} />
      <div className="relative flex h-full flex-col">
        <div className="flex items-start justify-between">
          <div className="flex items-center gap-6">
            <Crest className="h-24 w-24" />
            <div>
              <div className={`text-2xl font-bold uppercase tracking-[.35em] ${t.text}`}>{kicker}</div>
              <div className="h-display text-7xl font-bold">{title}</div>
            </div>
          </div>
          <div className="text-right">
            <div className="h-display text-3xl font-bold"><span className="gold-text">TARGET</span> LEAGUE</div>
            <div className="mb-3 text-lg uppercase tracking-[.3em] text-white/50">RE/MAX Target İzmir</div>
            <Countdown end={endDate} />
          </div>
        </div>
        <div className="mt-10 flex-1">{children}</div>
      </div>
    </div>
  );
}

function statusLine(res: CategoryResult) {
  if (res.status === "tie_pending_decision") return "EŞİTLİK · YÖNETİM KARARI BEKLENİYOR";
  if (res.status === "awaiting_dependency") return "OFİS ŞAMPİYONU KARARINA BAĞLI";
  if (res.status === "no_candidate") return "MİNİMUM ŞARTI SAĞLAYAN YOK";
  return res.status === "winner" ? "KAZANAN" : "GÜNCEL LİDER";
}

function Rows({ rows, rankKey, accent, show }: { rows: ConsultantStanding[]; rankKey: "officeRank" | "leagueRank"; accent?: string; show: boolean }) {
  const t = tone(accent);
  return (
    <div className="grid grid-cols-2 gap-x-10 gap-y-4">
      {rows.map((r) => (
        <div key={r.consultantId} className="flex items-center gap-5 rounded-2xl border border-white/10 bg-white/[.04] px-6 py-4">
          <div className={`h-display w-16 text-center text-5xl font-bold ${r[rankKey] === 1 ? "gold-text" : "text-white/70"}`}>{r[rankKey]}</div>
          <Avatar name={r.name} url={r.photoUrl} size={72} />
          <div className="min-w-0 flex-1">
            <div className="truncate text-3xl font-bold">{r.name}</div>
            <div className={`text-xl ${t.text}`}>{rankKey === "officeRank" ? r.leagueName : r.teamName ?? ""}</div>
          </div>
          {show ? <div className="h-display shrink-0 text-4xl font-bold tabular-nums text-gold-300">{tlShort(r.revenue)}</div>
            : r.meetsLeagueMin ? <div className="shrink-0 rounded-full bg-emerald-500/15 px-4 py-1 text-xl font-bold text-emerald-300">✓ Lig hedefi</div> : null}
        </div>
      ))}
    </div>
  );
}

function Spotlight({ res, st, accent, show }: { res: CategoryResult; st: StandingsResult; accent?: string; show: boolean }) {
  const p = res.winnerId ? st.consultants.find((c) => c.consultantId === res.winnerId) : null;
  const t = tone(accent);
  return (
    <div className={`flex items-center gap-8 rounded-3xl border-2 ${t.border} bg-gradient-to-r from-navy-800/90 to-navy-950/80 p-8`}>
      {p ? <Avatar name={p.name} url={p.photoUrl} size={140} ring="ring-gold-400" /> : <div className="text-8xl">🏆</div>}
      <div className="flex-1">
        <div className={`text-2xl font-bold tracking-[.3em] ${res.status === "tie_pending_decision" ? "text-crimson-400" : t.text}`}>{statusLine(res)}</div>
        <div className="h-display text-6xl font-bold">{p?.name ?? (res.tiedIds.length ? res.tiedIds.map((id) => st.consultants.find((c) => c.consultantId === id)?.name).join(" & ") : "—")}</div>
        <div className="mt-1 text-2xl text-white/60">Ödül: <span className="text-white">{res.prize}</span> · Min. {tl(res.minRevenue)}</div>
      </div>
      {p && show && <div className="h-display text-6xl font-bold gold-text">{tlShort(p.revenue)}</div>}
    </div>
  );
}

export default async function TvPage({ searchParams }: { searchParams: Promise<{ key?: string; sure?: string; ciro?: string }> }) {
  const sp = await searchParams;
  const keyOk = !!process.env.TV_ACCESS_KEY && sp.key === process.env.TV_ACCESS_KEY;
  const user = await getSessionUser();
  if (!keyOk && !user) redirect("/giris");
  await logAccess(user, "view", "/tv");
  // Ofis TV'sinde ciro rakamları GİZLİDİR. Yalnızca giriş yapmış yönetim, ?ciro=1 ile açıkça isterse gösterilir.
  const show = sp.ciro === "1" && canViewAdmin(user);
  const comp = await currentCompetition();
  if (!comp) return <div className="p-10">Aktif yarışma yok</div>;
  const { ds, st } = await getStandings(comp.id);
  const end = comp.end_date;

  const slides: React.ReactNode[] = [
    <Frame key="o" kicker={comp.name} title="Ofis Ciro Şampiyonu" endDate={end}>
      <Spotlight res={st.office} st={st} show={show} />
      <div className="mt-8"><Rows rows={st.consultants.slice(0, 6)} rankKey="officeRank" show={show} /></div>
    </Frame>,
    <Frame key="top" kicker="Ofis sıralaması" title="Top 10" endDate={end}>
      <Rows rows={st.consultants.slice(0, 10)} rankKey="officeRank" show={show} />
    </Frame>,
    ...st.leagues.map((l) => (
      <Frame key={l.key} kicker={`Min. ${tl(l.minRevenue)} · ${l.prize}`} title={l.title} accent={l.color} endDate={end}>
        <Spotlight res={l} st={st} accent={l.color} show={show} />
        {l.transferNote && <div className="mt-4 text-2xl text-white/60">↪ {l.transferNote}</div>}
        <div className="mt-8"><Rows rows={st.consultants.filter((c) => c.leagueId === l.leagueId).slice(0, 6)} rankKey="leagueRank" accent={l.color} show={show} /></div>
      </Frame>
    )),
    <Frame key="t" kicker={`Min. ${tl(comp.rules.team.minRevenue)} · ${comp.rules.team.prize}`} title="Takım Şampiyonası" accent="crimson" endDate={end}>
      <div className="grid grid-cols-1 gap-5">
        {st.teams.slice(0, 5).map((t) => (
          <div key={t.teamId} className={`flex items-center gap-8 rounded-2xl border px-8 py-5 ${st.teamCategory.winnerId === t.teamId ? "border-gold-500 bg-gold-500/10" : "border-white/10 bg-white/[.04]"}`}>
            <div className="h-display w-16 text-6xl font-bold text-gold-300">{t.rank}</div>
            <div className="flex-1">
              <div className="text-4xl font-bold">{t.name}</div>
              <div className="text-xl text-white/60">Lider: {t.leaderName ?? "—"} · {t.activeCount} aktif · {t.transactingCount}/{t.requiredTransacting} işlem şartı</div>
            </div>
            <div className={`rounded-full px-5 py-2 text-xl font-bold ${t.eligible ? "bg-emerald-500/20 text-emerald-300" : "bg-crimson-500/20 text-crimson-400"}`}>{t.eligible ? "ŞARTLAR TAMAM" : "ŞARTLAR EKSİK"}</div>
            {show && <div className="h-display shrink-0 text-right text-5xl font-bold gold-text">{tlShort(t.revenue)}</div>}
          </div>
        ))}
      </div>
    </Frame>,
    <Frame key="r" kicker={`Min. ${comp.rules.referral.minRecruits} yeni danışman · ${comp.rules.referral.prize}`} title="Referans Ödülü" accent="royal" endDate={end}>
      <div className="grid grid-cols-2 gap-5">
        {st.referrals.slice(0, 8).map((r) => (
          <div key={r.consultantId} className="flex items-center justify-between rounded-2xl border border-white/10 bg-white/[.04] px-8 py-5">
            <div className="text-3xl font-bold">{r.name}</div>
            <div className={`h-display text-5xl font-bold ${r.qualifies ? "text-emerald-300" : "text-white/70"}`}>{r.count}/{st.referralMin} {r.qualifies && "✓"}</div>
          </div>
        ))}
      </div>
      <div className="mt-10 text-2xl text-white/50">Sezon: {dateTr(comp.start_date)} – {dateTr(comp.end_date)} · Veriler yönetim onaylıdır.</div>
    </Frame>,
  ];
  // Kutlamalar slaytı: önümüzdeki 7 günde doğum günü / ofis yıldönümü varsa
  const cel = upcomingCelebrations(celebrationPeople(ds), todayIso(), 7);
  if (cel.length) {
    slides.splice(cel.some((c) => c.daysUntil === 0) ? 0 : 1, 0,
      <Frame key="kutlama" kicker="RE/MAX Target ailesi" title="Bu Hafta Kutluyoruz" accent="gold" endDate={end}>
        {(() => {
          const allToday = cel.filter((c) => c.daysUntil === 0);
          const todays = allToday.slice(0, 3); // en fazla 3 kart yan yana
          const cardSize = todays.length >= 3 ? 540 : 620;
          // Kart gösterilemeyen bugünküler + yaklaşanlar listede
          const rest = [...allToday.slice(3), ...cel.filter((c) => c.daysUntil !== 0)].slice(0, todays.length >= 3 ? 0 : todays.length ? 4 : 8);
          return (
            <div className="flex gap-10">
              {todays.map((c) => (
                // eslint-disable-next-line @next/next/no-img-element
                <img key={c.consultantId + c.kind} src={cardUrl(c, keyOk ? sp.key : undefined)} alt={c.name} width={cardSize} height={cardSize} className="rounded-3xl border-2 border-gold-500 shadow-gold" />
              ))}
              {rest.length > 0 && <div className={`grid flex-1 content-start gap-5 ${todays.length ? "grid-cols-1" : "grid-cols-2"}`}>
                {rest.map((c) => (
                  <div key={c.consultantId + c.kind} className="flex items-center gap-6 rounded-2xl border border-white/10 bg-white/[.04] px-8 py-5">
                    <div className="text-5xl">{c.kind === "birthday" ? "🎂" : "🎉"}</div>
                    <Avatar name={c.name} url={c.photoUrl} size={72} />
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-3xl font-bold">{c.name}</div>
                      <div className="text-2xl text-gold-300">{celebrationLabel(c)} · {whenLabel(c.daysUntil)}</div>
                    </div>
                  </div>
                ))}
              </div>}
            </div>
          );
        })()}
      </Frame>,
    );
  }
  return <TvStage slides={slides} seconds={Number(sp.sure) || 12} versionKey={keyOk ? sp.key : undefined} />;
}
