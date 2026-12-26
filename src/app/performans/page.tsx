import Link from "next/link";
import { AppHeader } from "@/components/AppHeader";
import { SectionTitle } from "@/components/ui";
import { requireUser } from "@/lib/auth/session";
import { todayIso } from "@/lib/config";
import { dateTr, tl } from "@/lib/format";
import { currentCompetition } from "@/lib/services/competition";
import { yearPerformance } from "@/lib/services/performance";

export const dynamic = "force-dynamic";
const MONTHS = ["Oca", "Şub", "Mar", "Nis", "May", "Haz", "Tem", "Ağu", "Eyl", "Eki", "Kas", "Ara"];
const kisa = (n: number) => (n >= 1e6 ? `${(n / 1e6).toLocaleString("tr-TR", { maximumFractionDigits: 1 })} M` : n >= 1e3 ? `${Math.round(n / 1e3).toLocaleString("tr-TR")} B` : n.toLocaleString("tr-TR"));
const num = (n: number) => n.toLocaleString("tr-TR", { maximumFractionDigits: 2 });

export default async function PerformancePage({ searchParams }: { searchParams: Promise<{ yil?: string }> }) {
  const user = await requireUser();
  const comp = await currentCompetition();
  const sp = await searchParams;
  const thisYear = todayIso().slice(0, 4);
  const year = /^\d{4}$/.test(sp.yil ?? "") ? sp.yil! : thisYear;
  const y = await yearPerformance(year);
  const years = [...new Set([thisYear, ...y.years])].sort().reverse();
  const me = y.people.find((p) => p.consultant.id === user.consultant_id);
  const max = Math.max(1, ...y.monthly);
  const sellers = y.people.filter((p) => p.revenue > 0 || p.pending > 0);
  const others = y.people.filter((p) => p.revenue === 0 && p.pending === 0);
  const pendingTotal = y.people.reduce((t, p) => t + p.pending, 0);
  const lastDeal = y.deals.filter((d) => d.status === "approved").map((d) => d.deal_date).sort().at(-1);

  return (
    <>
      <AppHeader user={user} competitionName={comp?.name} />
      <main className="mx-auto max-w-6xl space-y-6 px-4 py-6">
        <section className="card-gold p-5">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <SectionTitle kicker="Ofis · yarışmadan bağımsız" title={`${year} Yıllık Danışman Performansı`} />
            <div className="flex flex-wrap items-center gap-2">
              {years.map((x) => <Link key={x} href={`/performans?yil=${x}`} className={`rounded-full px-3 py-1 text-sm font-semibold ${x === year ? "bg-gold-500 text-[#050c1f]" : "bg-white/5 text-white/70 hover:bg-white/10"}`}>{x}</Link>)}
              <a href={`/api/performans/excel?yil=${year}`} className="btn-ghost btn-sm">⬇️ Excel indir</a>
              {user.role === "admin" && <Link href="/performans/yukle" className="btn-gold btn-sm">📥 MyRE/MAX yükle</Link>}
            </div>
          </div>
          <p className="-mt-1 text-sm text-white/60">MyRE/MAX'te <b>onaylanmış</b> işlemlerin hizmet bedeli (KDV dahil). Ortak işlemlerde tutar ve işlem sayısı danışmanlar arasında eşit bölünür.{lastDeal && <> Son işlem: {dateTr(lastDeal)}.</>}</p>
          <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
            {([["💰", "Ofis toplam ciro", tl(y.total)], ["🤝", "İşlem sayısı", num(y.dealCount)], ["👥", "İşlem yapan danışman", String(y.activeSellers)], ["⏳", "Onay bekleyen", tl(pendingTotal)]] as const).map(([i, t, v]) => (
              <div key={t} className="rounded-xl border border-white/10 bg-white/[.03] p-3"><div className="text-xs text-white/50">{i} {t}</div><div className="mt-1 font-display text-2xl font-bold text-gold-200">{v}</div></div>
            ))}
          </div>
        </section>

        {me && (
          <section className="card border-gold-500/40 p-5">
            <SectionTitle kicker={`${year} · sizin yeriniz`} title={me.rank ? `${me.rank}. sıradasınız` : "Henüz onaylı işleminiz yok"} />
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div><div className="text-xs text-white/50">Yıllık ciro</div><div className="font-display text-2xl font-bold text-gold-200">{tl(me.revenue)}</div></div>
              <div><div className="text-xs text-white/50">İşlem</div><div className="font-display text-2xl font-bold">{num(me.deals)}</div><div className="text-[11px] text-white/40">{num(me.sale)} satış · {num(me.rent)} kira</div></div>
              <div><div className="text-xs text-white/50">Onay bekleyen</div><div className="font-display text-2xl font-bold">{tl(me.pending)}</div></div>
              <div><div className="text-xs text-white/50">Ofis toplamındaki payınız</div><div className="font-display text-2xl font-bold">%{y.total ? num(Math.round((me.revenue / y.total) * 1000) / 10) : 0}</div></div>
            </div>
          </section>
        )}

        <section className="card p-5">
          <SectionTitle kicker="Ofis" title="Aylık ciro" />
          {y.total === 0 ? <p className="text-sm text-white/50">{year} için henüz veri yüklenmedi.{user.role === "admin" && <> <Link href="/performans/yukle" className="text-gold-300 underline">MyRE/MAX işlem dökümünü yükleyin →</Link></>}</p> : (
            <div className="flex h-48 items-end gap-1.5 sm:gap-3">
              {y.monthly.map((v, i) => (
                <div key={i} className="flex h-full flex-1 flex-col items-center justify-end gap-1">
                  {v > 0 && <div className="text-[10px] text-white/60 sm:text-xs">{kisa(v)}</div>}
                  <div className="w-full rounded-t-md bg-gradient-to-t from-gold-600 to-gold-400" style={{ height: `${Math.max(v > 0 ? 3 : 0, (v / max) * 100)}%` }} title={`${MONTHS[i]}: ${tl(v)}`} />
                  <div className="text-[10px] text-white/50 sm:text-xs">{MONTHS[i]}</div>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="card p-5">
          <SectionTitle kicker={`${sellers.length} danışman`} title="Yıllık sıralama" />
          <div className="overflow-x-auto">
            <table className="table">
              <thead><tr><th>#</th><th>Danışman</th><th className="text-right">Ciro</th><th className="text-right">İşlem</th><th className="hidden text-right sm:table-cell">Satış</th><th className="hidden text-right sm:table-cell">Kira</th><th className="hidden text-right md:table-cell">Ort. işlem</th><th className="hidden text-right md:table-cell">Bekleyen</th><th className="hidden lg:table-cell">Aylık</th></tr></thead>
              <tbody>
                {sellers.map((p) => {
                  const mine = p.consultant.id === user.consultant_id;
                  const pm = Math.max(1, ...p.monthly);
                  return (
                    <tr key={p.consultant.id} className={mine ? "bg-gold-500/10" : ""}>
                      <td className="font-display text-lg font-bold text-gold-300">{p.rank || "—"}{p.rank === 1 ? " 🥇" : p.rank === 2 ? " 🥈" : p.rank === 3 ? " 🥉" : ""}</td>
                      <td className="font-semibold">{p.consultant.full_name}{mine && <span className="ml-1 text-xs text-gold-300">(siz)</span>}</td>
                      <td className="text-right font-semibold tabular-nums">{tl(p.revenue)}</td>
                      <td className="text-right tabular-nums">{num(p.deals)}</td>
                      <td className="hidden text-right tabular-nums sm:table-cell">{num(p.sale)}</td>
                      <td className="hidden text-right tabular-nums sm:table-cell">{num(p.rent)}</td>
                      <td className="hidden text-right tabular-nums md:table-cell">{p.deals ? tl(Math.round(p.revenue / p.deals)) : "—"}</td>
                      <td className="hidden text-right tabular-nums text-white/50 md:table-cell">{p.pending ? tl(p.pending) : "—"}</td>
                      <td className="hidden lg:table-cell"><div className="flex h-6 items-end gap-px">{p.monthly.map((v, i) => <div key={i} className="w-1.5 rounded-sm bg-gold-500/70" style={{ height: `${v ? Math.max(12, (v / pm) * 100) : 4}%`, opacity: v ? 1 : 0.2 }} title={`${MONTHS[i]}: ${tl(v)}`} />)}</div></td>
                    </tr>
                  );
                })}
                {sellers.length === 0 && <tr><td colSpan={9} className="py-6 text-center text-white/40">Henüz veri yok</td></tr>}
              </tbody>
            </table>
          </div>
          {others.length > 0 && <p className="mt-3 text-xs text-white/40">{year} yılında onaylı işlemi olmayan danışmanlar: {others.map((p) => p.consultant.full_name).join(", ")}</p>}
        </section>
      </main>
    </>
  );
}
