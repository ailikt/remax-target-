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
const num = (n: number | null | undefined) => (n == null ? "—" : n.toLocaleString("tr-TR", { maximumFractionDigits: 2 }));

export default async function PerformancePage({ searchParams }: { searchParams: Promise<{ yil?: string; tumu?: string }> }) {
  const user = await requireUser();
  const comp = await currentCompetition();
  const sp = await searchParams;
  const thisYear = todayIso().slice(0, 4);
  const year = /^\d{4}$/.test(sp.yil ?? "") ? sp.yil! : thisYear;
  const y = await yearPerformance(year);
  const years = [...new Set([thisYear, ...y.years])].sort().reverse();
  const rep = y.source === "summary";
  // Danışmanlar ofis toplamını (ve ondan türeyen payı / aylık ofis cirosunu) görmez
  const staff = user.role !== "consultant";
  const me = y.people.find((p) => p.consultantId && p.consultantId === user.consultant_id);
  const hasMonthly = staff && y.monthly.some((v) => v > 0);
  const max = Math.max(1, ...y.monthly);
  const sellers = y.people.filter((p) => p.revenue > 0 || p.pending > 0);
  const others = y.people.filter((p) => p.revenue === 0 && p.pending === 0);
  const pendingTotal = y.people.reduce((t, p) => t + p.pending, 0);
  const share = (v: number) => (y.total ? `%${num(Math.round((v / y.total) * 1000) / 10)}` : "—");

  const kpis: [string, string, string][] = staff ? [
    ["💰", "Ofis toplam ciro", tl(y.total)],
    ["🏠", "Satılık / kiralık", `${kisa(y.saleTotal)} / ${kisa(y.rentTotal)}`],
    ["🤝", "İşlem sayısı", num(y.dealCount)],
    rep ? ["📋", "Yayına alınan portföy", num(y.listedTotal)] : ["⏳", "Onay bekleyen", tl(pendingTotal)],
  ] : [];

  return (
    <>
      <AppHeader user={user} competitionName={comp?.name} />
      <main className="mx-auto max-w-7xl space-y-6 px-4 py-6">
        <section className="card-gold p-5">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <SectionTitle kicker="Ofis · yarışmadan bağımsız" title={`${year} Yıllık Danışman Performansı`} />
            <div className="flex flex-wrap items-center gap-2">
              {years.map((x) => <Link key={x} href={`/performans?yil=${x}`} className={`rounded-full px-3 py-1 text-sm font-semibold ${x === year ? "bg-gold-500 text-[#050c1f]" : "bg-white/5 text-white/70 hover:bg-white/10"}`}>{x}</Link>)}
              {y.source !== "none" && <a href={`/api/performans/excel?yil=${year}`} className="btn-ghost btn-sm">⬇️ Excel indir</a>}
              {user.role === "admin" && <Link href="/performans/yukle" className="btn-gold btn-sm">📥 MyRE/MAX yükle</Link>}
            </div>
          </div>
          <p className="-mt-1 text-sm text-white/60">
            {rep ? <>Kaynak: MyRE/MAX danışman performans raporu · <b>{dateTr(y.asOf)}</b> tarihine kadar. </> : y.source === "deals" ? <>Kaynak: MyRE/MAX işlem listesi (yalnızca onaylanmış işlemler). </> : null}
            Ciro = hizmet bedeli (KDV dahil). Ortak işlemlerde ciro ve işlem sayısı paylaştırılır.
          </p>
          {kpis.length > 0 && <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
            {kpis.map(([i, t, v]) => (
              <div key={t} className="rounded-xl border border-white/10 bg-white/[.03] p-3"><div className="text-xs text-white/50">{i} {t}</div><div className="mt-1 font-display text-xl font-bold text-gold-200 sm:text-2xl">{v}</div></div>
            ))}
          </div>}
        </section>

        {me && (
          <section className="card border-gold-500/40 p-5">
            <SectionTitle kicker={`${year} · sizin yeriniz`} title={me.rank ? `${me.rank}. sıradasınız` : "Bu yıl henüz cironuz yok"} />
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-5">
              <div><div className="text-xs text-white/50">Yıllık ciro</div><div className="font-display text-2xl font-bold text-gold-200">{tl(me.revenue)}</div>{staff && <div className="text-[11px] text-white/40">ofis toplamının {share(me.revenue)}</div>}</div>
              <div><div className="text-xs text-white/50">Satılık / kiralık</div><div className="font-display text-lg font-bold">{kisa(me.saleRevenue)} / {kisa(me.rentRevenue)}</div></div>
              <div><div className="text-xs text-white/50">İşlem</div><div className="font-display text-2xl font-bold">{num(me.deals)}</div><div className="text-[11px] text-white/40">{num(me.sold)} {rep ? "satılan" : "satış"} · {num(me.rented)} {rep ? "kiralanan" : "kira"}</div></div>
              {rep && <div><div className="text-xs text-white/50">Yayına alınan portföy</div><div className="font-display text-2xl font-bold">{num(me.listed)}</div></div>}
              {rep && <div><div className="text-xs text-white/50">Rapor / müşteri yorumu</div><div className="font-display text-2xl font-bold">{num(me.reports)} / {num(me.reviews)}</div></div>}
            </div>
          </section>
        )}

        {hasMonthly && (
          <section className="card p-5">
            <SectionTitle kicker="Ofis" title="Aylık ciro" />
            <div className="flex h-48 items-end gap-1.5 sm:gap-3">
              {y.monthly.map((v, i) => (
                <div key={i} className="flex h-full flex-1 flex-col items-center justify-end gap-1">
                  {v > 0 && <div className="text-[10px] text-white/60 sm:text-xs">{kisa(v)}</div>}
                  <div className="w-full rounded-t-md bg-gradient-to-t from-gold-600 to-gold-400" style={{ height: `${Math.max(v > 0 ? 3 : 0, (v / max) * 100)}%` }} title={`${MONTHS[i]}: ${tl(v)}`} />
                  <div className="text-[10px] text-white/50 sm:text-xs">{MONTHS[i]}</div>
                </div>
              ))}
            </div>
          </section>
        )}

        <section className="card p-5">
          <SectionTitle kicker={`${sellers.length} danışman`} title="Yıllık sıralama" />
          {y.source === "none" ? (
            <p className="text-sm text-white/50">{year} için henüz veri yüklenmedi.{user.role === "admin" && <> <Link href="/performans/yukle" className="text-gold-300 underline">MyRE/MAX raporunu yükleyin →</Link></>}</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="table">
                <thead><tr>
                  <th>#</th><th>Danışman</th><th className="text-right">Toplam ciro</th>
                  <th className="hidden text-right md:table-cell">Satılık</th><th className="hidden text-right md:table-cell">Kiralık</th>
                  <th className="text-right">İşlem</th>
                  <th className="hidden text-right sm:table-cell">{rep ? "Satılan / kiralanan" : "Satış / kira"}</th>
                  {rep && <th className="hidden text-right lg:table-cell">Yayına alınan</th>}
                  {rep && <th className="hidden text-right lg:table-cell">Rapor</th>}
                  {rep && <th className="hidden text-right xl:table-cell">Yorum</th>}
                  {staff && <th className="hidden text-right lg:table-cell">Pay</th>}
                  {hasMonthly && <th className="hidden xl:table-cell">Aylık</th>}
                </tr></thead>
                <tbody>
                  {sellers.map((p) => {
                    const mine = !!p.consultantId && p.consultantId === user.consultant_id;
                    const pm = Math.max(1, ...p.monthly);
                    return (
                      <tr key={p.key} className={mine ? "bg-gold-500/10" : ""}>
                        <td className="font-display text-lg font-bold text-gold-300">{p.rank || "—"}{p.rank === 1 ? " 🥇" : p.rank === 2 ? " 🥈" : p.rank === 3 ? " 🥉" : ""}</td>
                        <td className="font-semibold">{p.name}{mine && <span className="ml-1 text-xs text-gold-300">(siz)</span>}{p.left && <span className="ml-1 text-[10px] text-white/40">(ayrıldı)</span>}</td>
                        <td className="text-right font-semibold tabular-nums">{tl(p.revenue)}</td>
                        <td className="hidden text-right tabular-nums text-white/70 md:table-cell">{p.saleRevenue ? tl(p.saleRevenue) : "—"}</td>
                        <td className="hidden text-right tabular-nums text-white/70 md:table-cell">{p.rentRevenue ? tl(p.rentRevenue) : "—"}</td>
                        <td className="text-right tabular-nums">{num(p.deals)}</td>
                        <td className="hidden text-right tabular-nums sm:table-cell">{num(p.sold)} / {num(p.rented)}</td>
                        {rep && <td className="hidden text-right tabular-nums lg:table-cell">{num(p.listed)}</td>}
                        {rep && <td className="hidden text-right tabular-nums lg:table-cell">{num(p.reports)}</td>}
                        {rep && <td className="hidden text-right tabular-nums xl:table-cell">{p.reviews ? num(p.reviews) : "—"}</td>}
                        {staff && <td className="hidden text-right tabular-nums text-white/50 lg:table-cell">{share(p.revenue)}</td>}
                        {hasMonthly && <td className="hidden xl:table-cell"><div className="flex h-6 items-end gap-px">{p.monthly.map((v, i) => <div key={i} className="w-1.5 rounded-sm bg-gold-500/70" style={{ height: `${v ? Math.max(12, (v / pm) * 100) : 4}%`, opacity: v ? 1 : 0.2 }} title={`${MONTHS[i]}: ${tl(v)}`} />)}</div></td>}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
          {others.length > 0 && <p className="mt-3 text-xs text-white/40">{year} yılında cirosu olmayan danışmanlar: {others.map((p) => p.name).join(", ")}</p>}
        </section>
      </main>
    </>
  );
}
