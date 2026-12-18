import Link from "next/link";
import { CategoryCard } from "@/components/standings";
import { PhaseBadge, SectionTitle } from "@/components/ui";
import { transactionEligibility } from "@/lib/engine/engine";
import { dateTimeTr, tl } from "@/lib/format";
import { currentCompetition, getStandings, latestSnapshots } from "@/lib/services/competition";
import { getStore } from "@/lib/data";
import { getSessionUser } from "@/lib/auth/session";
import { Celebrations } from "@/components/Celebrations";
import { celebrationPeople } from "@/lib/celebrations";
import { todayIso } from "@/lib/config";

export default async function AdminHome() {
  const comp = (await currentCompetition())!;
  const observer = (await getSessionUser())?.role === "observer";
  const { ds, st } = await getStandings(comp.id);
  const period = { start: comp.start_date, end: comp.end_date };
  const unverifiedActive = ds.participations.filter((p) => p.active_status === "active" && !p.active_verified).length;
  const txPending = ds.transactions.filter((t) => !t.voided && t.status === "completed" && !transactionEligibility(t, period).eligible).length;
  const refPending = ds.referrals.filter((r) => r.status === "pending").length;
  const resetPending = (await getStore().list("reset_requests").catch(() => [])).filter((r) => r.status === "pending").length;
  const ties = [st.office, ...st.leagues, st.teamCategory].filter((c) => c.status === "tie_pending_decision");
  const snaps = await latestSnapshots(comp.id);
  const audits = (await getStore().list("audit_log", { competition_id: comp.id })).sort((a, b) => (a.at < b.at ? 1 : -1)).slice(0, 6);
  const total = st.consultants.reduce((s, c) => s + c.revenue, 0);

  const kpis: [string, string, string?][] = [
    ["Katılımcı", String(st.consultants.length)],
    ["Toplam doğrulanmış ciro", tl(total)],
    ["Kalan gün", String(st.daysLeft)],
    ["Son yayın", snaps[0]?.label ?? "Yok"],
  ];
  const todos: [number, string, string][] = [
    [ties.length, "eşitlik için yönetim kararı gerekli", "/admin/kararlar"],
    [unverifiedActive, "danışmanın aktiflik belgesi/onayı bekliyor", "/admin/danismanlar#aktiflik"],
    [txPending, "tamamlanmış işlem doğrulama eksiği nedeniyle ciroya dahil değil", "/admin/islemler?uygunluk=hayir"],
    [refPending, "referans kaydı onay bekliyor", "/admin/referanslar"],
    [resetPending, "şifre sıfırlama talebi bekliyor", "/admin/danismanlar#sifre-talepleri"],
  ];

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <div className="text-[11px] font-bold uppercase tracking-[.25em] text-gold-400">Yönetim Paneli</div>
          <h1 className="h-display text-3xl font-bold">{comp.name}</h1>
          <div className="mt-1"><PhaseBadge phase={st.phase} /></div>
        </div>
        {!observer && <div className="flex flex-wrap gap-2">
          <Link href="/admin/islemler" className="btn-gold">+ İşlem ekle</Link>
          <Link href="/admin/aktarim" className="btn-ghost">Excel aktar</Link>
          <Link href="/admin/yayin" className="btn-ghost">Haftalık yayın</Link>
        </div>}
      </div>

      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {kpis.map(([l, v]) => (
          <div key={l} className="card p-4"><div className="text-[11px] font-semibold uppercase tracking-wider text-white/50">{l}</div><div className="mt-1 font-display text-2xl font-bold text-gold-200">{v}</div></div>
        ))}
      </section>

      <section className="card p-5">
        <SectionTitle kicker="Kural motoru" title="Yapılacaklar" />
        <ul className="space-y-2">
          {todos.map(([n, label, href]) => (
            <li key={href}>
              <Link href={href} className={`flex items-center gap-3 rounded-lg px-3 py-2 ${n ? "bg-crimson-500/10 hover:bg-crimson-500/20" : "bg-white/5"}`}>
                <span className={`font-display text-xl font-bold ${n ? "text-crimson-400" : "text-emerald-300"}`}>{n}</span>
                <span className="text-sm">{label}</span>
              </Link>
            </li>
          ))}
          {st.warnings.map((w) => <li key={w} className="rounded-lg bg-gold-500/10 px-3 py-2 text-sm text-gold-200">⚠ {w}</li>)}
        </ul>
      </section>

      <Celebrations consultants={celebrationPeople(ds)} today={todayIso()} days={7} title="Bu hafta kutlananlar" />

      <section>
        <SectionTitle kicker="Canlı" title="Ödül uygunluk durumu" right={<Link href="/siralama" className="btn-ghost btn-sm">Tüm sıralamalar →</Link>} />
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          <CategoryCard res={st.office} st={st} />
          {st.leagues.map((l) => <CategoryCard key={l.key} res={l} st={st} accent={l.color} icon="🌍" />)}
          <CategoryCard res={st.teamCategory} st={st} icon="🛡️" />
          <div className="card p-5">
            <div className="text-[11px] font-bold uppercase tracking-[.2em] text-royal-400">🤝 Referans Ödülü</div>
            <ul className="mt-3 space-y-1 text-sm">
              {st.referrals.map((r) => <li key={r.consultantId} className={r.qualifies ? "text-emerald-300" : "text-white/70"}>{r.qualifies ? "✓" : "•"} {r.name}: {r.count}/{st.referralMin}{r.pending ? ` (+${r.pending} bekliyor)` : ""}</li>)}
            </ul>
          </div>
        </div>
      </section>

      {!observer && <section className="card p-5">
        <SectionTitle kicker="Denetim" title="Son değişiklikler" right={<Link href="/admin/kayitlar" className="btn-ghost btn-sm">Tümü →</Link>} />
        <ul className="divide-y divide-white/5 text-sm">
          {audits.map((a) => <li key={a.id} className="flex justify-between gap-3 py-2"><span><b>{a.actor_name}</b> · <code className="text-gold-300">{a.action}</code></span><span className="text-white/50">{dateTimeTr(a.at)}</span></li>)}
        </ul>
      </section>}
    </>
  );
}
