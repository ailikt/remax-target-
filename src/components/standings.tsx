import type { CategoryResult, ConsultantStanding, StandingsResult, TeamStanding } from "@/lib/engine/types";
import { BadgeIcons } from "./Badges";
import type { EarnedBadge } from "@/lib/badges";
import { tl, tlShort } from "@/lib/format";
import { Avatar, Check, Progress, StatusBadge, tone } from "./ui";

export function CategoryCard({ res, st, accent = "gold", icon = "🏆" }: { res: CategoryResult; st: StandingsResult; accent?: string; icon?: string }) {
  const t = tone(accent);
  const leader = res.winnerId ? st.consultants.find((c) => c.consultantId === res.winnerId) : null;
  const team = res.key === "team" && res.winnerId ? st.teams.find((x) => x.teamId === res.winnerId) : null;
  const name = leader?.name ?? team?.name ?? null;
  const revenue = leader?.revenue ?? team?.revenue ?? null;
  const tiedNames = res.tiedIds.map((id) => st.consultants.find((c) => c.consultantId === id)?.name ?? st.teams.find((x) => x.teamId === id)?.name ?? id);
  return (
    <div className={`card relative overflow-hidden border ${t.border} p-5`}>
      <div className={`pointer-events-none absolute -right-8 -top-8 h-32 w-32 rounded-full ${t.bg} blur-2xl`} />
      <div className="flex items-start justify-between gap-2">
        <div>
          <div className={`text-[11px] font-bold uppercase tracking-[.2em] ${t.text}`}>{icon} {res.title}</div>
          <div className="mt-0.5 text-xs text-white/50">Min. {tl(res.minRevenue)} · Ödül: <span className="text-white/80">{res.prize}</span></div>
        </div>
        <StatusBadge status={res.status} />
      </div>
      <div className="mt-4 flex items-center gap-3">
        {name ? (
          <>
            {leader && <Avatar name={leader.name} url={leader.photoUrl} size={52} />}
            {team && <div className="flex h-[52px] w-[52px] items-center justify-center rounded-full bg-gold-500/15 text-2xl">🛡️</div>}
            <div className="min-w-0">
              <div className="truncate font-display text-xl font-bold">{name}</div>
              <div className="text-sm font-semibold text-gold-300">{revenue != null ? tl(revenue) : ""}</div>
            </div>
          </>
        ) : res.status === "tie_pending_decision" ? (
          <div className="text-sm text-crimson-400">Eşit adaylar: <b>{tiedNames.join(", ")}</b></div>
        ) : (
          <div className="text-sm text-white/50">Henüz minimum şartı sağlayan uygun aday yok.</div>
        )}
      </div>
      {res.transferNote && <p className="mt-3 rounded-lg bg-white/5 p-2 text-xs text-white/70">↪ {res.transferNote}</p>}
      {res.note && <p className="mt-2 text-xs text-white/50">{res.note}</p>}
    </div>
  );
}

export function LeaderboardTable({
  rows, highlight, show = "office", limit, badges,
}: { rows: ConsultantStanding[]; highlight?: string | null; show?: "office" | "league" | "team"; limit?: number; badges?: Record<string, EarnedBadge[]> }) {
  const list = limit ? rows.slice(0, limit) : rows;
  return (
    <div className="overflow-x-auto">
      <table className="table">
        <thead>
          <tr>
            <th className="w-12">Sıra</th>
            <th>Danışman</th>
            {show !== "league" && <th className="hidden sm:table-cell">Lig</th>}
            <th className="hidden md:table-cell">Takım</th>
            <th className="text-right">Ciro</th>
            <th className="hidden text-right sm:table-cell">İşlem</th>
            <th className="hidden w-40 lg:table-cell">Lig hedefi</th>
          </tr>
        </thead>
        <tbody>
          {list.map((r) => {
            const rank = show === "league" ? r.leagueRank : show === "team" ? r.teamRank : r.officeRank;
            return (
              <tr key={r.consultantId} className={highlight === r.consultantId ? "bg-gold-500/10" : ""}>
                <td>
                  <span className={`inline-flex h-7 w-7 items-center justify-center rounded-full font-display text-sm font-bold ${rank === 1 ? "bg-gold-500 text-[#050c1f]" : rank === 2 ? "bg-white/80 text-[#050c1f]" : rank === 3 ? "bg-amber-700 text-white" : "bg-white/10"}`}>{rank}</span>
                </td>
                <td>
                  <div className="flex items-center gap-2">
                    <Avatar name={r.name} url={r.photoUrl} size={30} />
                    <div className="min-w-0">
                      <div className="truncate font-semibold">{r.name} {r.isTeamLeader && <span title="Takım lideri" className="text-gold-400">★</span>}{badges && <BadgeIcons list={badges[r.consultantId]} />}</div>
                      <div className="text-[11px] text-white/40">{r.code}{!r.prizeEligible && <span className="ml-1 text-crimson-400">· ödüle uygun değil</span>}</div>
                    </div>
                  </div>
                </td>
                {show !== "league" && <td className="hidden text-white/70 sm:table-cell">{r.leagueName ?? "—"}</td>}
                <td className="hidden text-white/70 md:table-cell">{r.teamName ?? "—"}</td>
                <td className="whitespace-nowrap text-right font-semibold tabular-nums text-gold-200">{tl(r.revenue)}</td>
                <td className="hidden text-right tabular-nums sm:table-cell">{r.txCount}</td>
                <td className="hidden lg:table-cell">
                  <Progress value={r.progressPct} bar={r.meetsLeagueMin ? "from-emerald-600 to-emerald-400" : undefined} />
                  <div className="mt-0.5 text-[10px] text-white/40">{r.meetsLeagueMin ? "Minimum sağlandı" : `Kalan ${tlShort(r.remainingToMin)}`}</div>
                </td>
              </tr>
            );
          })}
          {list.length === 0 && (
            <tr><td colSpan={7} className="py-6 text-center text-white/40">Kayıt bulunamadı</td></tr>
          )}
        </tbody>
      </table>
    </div>
  );
}

export function TeamCard({ t, minRevenue, minActive, ratio, highlight }: { t: TeamStanding; minRevenue: number; minActive: number; ratio: number; highlight?: boolean }) {
  return (
    <div className={`card p-5 ${highlight ? "border-gold-500/60" : ""}`}>
      <div className="flex items-start justify-between gap-2">
        <div>
          <div className="text-[11px] font-bold uppercase tracking-widest text-white/50">#{t.rank} Takım</div>
          <div className="font-display text-xl font-bold">{t.name}</div>
          <div className="text-xs text-white/50">Lider: {t.leaderName ?? "—"}</div>
        </div>
        <div className="text-right">
          <div className="font-display text-xl font-bold text-gold-300">{tlShort(t.revenue)}</div>
          <span className={`badge ${t.eligible ? "bg-emerald-500/15 text-emerald-300" : "bg-crimson-500/15 text-crimson-400"}`}>{t.eligible ? "Ödüle uygun" : "Şartlar eksik"}</span>
        </div>
      </div>
      <Progress className="mt-3" value={(t.revenue / minRevenue) * 100} />
      <div className="mt-3 grid gap-1.5">
        <Check ok={t.checks.minActive} label={`En az ${minActive} aktif danışman (${t.activeCount})`} />
        <Check ok={t.checks.transactingRatio} label={`Aktiflerin %${Math.round(ratio * 100)}'ı işlem yaptı (${t.transactingCount}/${t.requiredTransacting} gerekli)`} />
        <Check ok={t.checks.minRevenue} label={`Takım cirosu ≥ ${tlShort(minRevenue)}`} />
        <Check ok={t.checks.hasLeader} label="Takım lideri belirlendi" />
      </div>
      {t.issues.length > 0 && <ul className="mt-2 list-disc pl-5 text-xs text-white/50">{t.issues.map((i) => <li key={i}>{i}</li>)}</ul>}
      <details className="mt-3">
        <summary className="cursor-pointer text-xs font-semibold text-gold-300">Üyeler ({t.members.length})</summary>
        <ul className="mt-2 space-y-1 text-sm">
          {t.members.map((m) => (
            <li key={m.consultantId} className="flex items-center justify-between gap-2">
              <span className={m.counted ? "" : "text-white/40 line-through"}>{m.isLeader && "★ "}{m.name}
                {!m.counted && <span className="ml-1 text-[10px] no-underline">({m.activeStatus === "passive" ? "pasif" : "onay bekliyor"})</span>}
              </span>
              <span className="tabular-nums text-white/70">{tlShort(m.revenue)} {m.transacted ? "✓" : ""}</span>
            </li>
          ))}
        </ul>
      </details>
    </div>
  );
}
