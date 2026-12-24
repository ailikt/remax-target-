import type { Metadata } from "next";
import { getSessionUser } from "@/lib/auth/session";
import { dateTr, tl } from "@/lib/format";
import { kindOf, OFFER_STATUS, summarize, waNumber } from "@/lib/listings";
import { publicReport } from "@/lib/services/listings";
import { PrintButton } from "@/components/PrintButton";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Haftalık İlan Raporu · RE/MAX Target", robots: { index: false, follow: false }, referrer: "no-referrer" };

const longDate = (iso: string) => new Date(iso + "T12:00:00Z").toLocaleDateString("tr-TR", { day: "numeric", month: "long", weekday: "long", timeZone: "UTC" });

export default async function OwnerReport({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  // Danışman / yönetim kendi açtığında "mal sahibi açtı" sayılmaz
  const viewer = await getSessionUser().catch(() => null);
  const data = await publicReport(token, { countView: !viewer });
  if (!data) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-slate-50 p-6 text-center text-[#0a1733]">
        <div><div className="text-5xl">🔒</div><h1 className="mt-3 text-xl font-bold">Bu rapor bağlantısı geçerli değil</h1><p className="mt-1 text-sm text-slate-500">Bağlantının süresi dolmuş olabilir. Güncel rapor için danışmanınızla iletişime geçin.</p></div>
      </main>
    );
  }
  const { report: r, listing: l, consultant: c, activities, sinceStart } = data;
  const w = summarize(activities);
  const all = summarize(sinceStart);
  const offers = activities.filter((a) => a.kind === "offer");
  const timeline = activities.filter((a) => a.kind !== "views" && a.kind !== "favorites");
  const days = [...new Set(timeline.map((a) => a.activity_date))];
  const wa = waNumber(c?.phone);
  const stats: [string, string, number, number][] = [
    ["👁️", "Görüntülenme", w.views, all.views], ["❤️", "Favori", w.favorites, all.favorites], ["📞", "Arama", w.calls, all.calls],
    ["💬", "Mesaj", w.messages, all.messages], ["🏠", "Yer gösterme", w.showings, all.showings], ["💰", "Teklif", w.offers, all.offers],
  ];

  return (
    <div className="min-h-screen bg-slate-100 text-[#0a1733] print:bg-white">
      <style>{`@media print { .no-print { display:none !important } @page { margin: 12mm } body { -webkit-print-color-adjust: exact; print-color-adjust: exact } }`}</style>
      <header className="bg-[#0a1733] px-5 pb-16 pt-6 text-white">
        <div className="mx-auto flex max-w-3xl items-center gap-4">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/remax-target-logo.png" alt="RE/MAX Target" className="h-20 w-auto rounded-xl bg-white p-1.5" />
          <div>
            <div className="text-xs font-semibold uppercase tracking-[.25em] text-[#e9cf74]">Haftalık ilan raporu</div>
            <div className="mt-1 text-xl font-bold leading-tight sm:text-2xl">{dateTr(r.period_start)} – {dateTr(r.period_end)}</div>
            {l.owner_name && <div className="mt-1 text-sm text-white/70">Sayın {l.owner_name}</div>}
          </div>
        </div>
      </header>

      <main className="mx-auto -mt-12 max-w-3xl space-y-4 px-4 pb-10">
        <section className="rounded-2xl bg-white p-5 shadow-sm">
          <div className="text-xs font-semibold uppercase tracking-wider text-[#dc1c2e]">{l.kind === "rent" ? "Kiralık" : "Satılık"}{l.portfolio_no ? ` · Portföy ${l.portfolio_no}` : ""}</div>
          <h1 className="mt-1 text-2xl font-bold">{l.title}</h1>
          <div className="mt-1 text-sm text-slate-500">{[l.district, l.price ? tl(l.price) : null].filter(Boolean).join(" · ")}</div>
        </section>

        <section className="rounded-2xl bg-white p-5 shadow-sm">
          <h2 className="text-lg font-bold">Bu hafta ilanınız</h2>
          <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3">
            {stats.map(([i, t, v, total]) => (
              <div key={t} className="rounded-xl border border-slate-200 p-3">
                <div className="text-sm text-slate-500">{i} {t}</div>
                <div className="text-3xl font-extrabold text-[#003da5]">{v.toLocaleString("tr-TR")}</div>
                <div className="text-[11px] text-slate-400">yayından bu yana {total.toLocaleString("tr-TR")}</div>
              </div>
            ))}
          </div>
          {w.marketing > 0 && <p className="mt-3 text-sm text-slate-600">📣 Bu hafta ilanınız için <b>{w.marketing} pazarlama çalışması</b> yapıldı.</p>}
        </section>

        {r.summary_note && (
          <section className="rounded-2xl border-l-4 border-[#d4af37] bg-white p-5 shadow-sm">
            <h2 className="text-lg font-bold">Danışmanınızın değerlendirmesi</h2>
            <p className="mt-2 whitespace-pre-line text-slate-700">{r.summary_note}</p>
          </section>
        )}

        <section className="rounded-2xl bg-white p-5 shadow-sm">
          <h2 className="text-lg font-bold">Neler yaptık?</h2>
          {days.length === 0 && <p className="mt-2 text-sm text-slate-500">Bu dönemde kayıtlı faaliyet yok.</p>}
          <ol className="mt-3 space-y-4">
            {days.map((d) => (
              <li key={d}>
                <div className="text-xs font-semibold uppercase tracking-wider text-slate-400">{longDate(d)}</div>
                <ul className="mt-1.5 space-y-1.5 border-l-2 border-slate-200 pl-4">
                  {timeline.filter((a) => a.activity_date === d).map((a) => {
                    const k = kindOf(a.kind);
                    return (
                      <li key={a.id}>
                        <div className="font-semibold">{k.icon} {k.label}{a.quantity != null && a.quantity !== 1 ? ` · ${a.quantity}` : a.kind === "showing" || a.kind === "openhouse" ? ` · ${a.quantity ?? 1}` : ""}{a.amount != null ? ` · ${tl(a.amount)}` : ""}{a.offer_status ? ` (${OFFER_STATUS[a.offer_status]})` : ""}</div>
                        {a.note && <div className="text-sm text-slate-600">{a.note}</div>}
                      </li>
                    );
                  })}
                </ul>
              </li>
            ))}
          </ol>
        </section>

        {offers.length > 0 && (
          <section className="rounded-2xl bg-white p-5 shadow-sm">
            <h2 className="text-lg font-bold">Gelen teklifler</h2>
            <table className="mt-2 w-full text-sm">
              <thead><tr className="text-left text-slate-400"><th className="py-1 font-medium">Tarih</th><th className="py-1 text-right font-medium">Tutar</th><th className="py-1 text-right font-medium">Durum</th></tr></thead>
              <tbody>{offers.map((o) => <tr key={o.id} className="border-t border-slate-100"><td className="py-2">{dateTr(o.activity_date)}</td><td className="py-2 text-right font-semibold">{o.amount != null ? tl(o.amount) : "—"}</td><td className="py-2 text-right">{o.offer_status ? OFFER_STATUS[o.offer_status] : "—"}</td></tr>)}</tbody>
            </table>
          </section>
        )}

        {r.next_plan && (
          <section className="rounded-2xl bg-white p-5 shadow-sm">
            <h2 className="text-lg font-bold">Önümüzdeki hafta planımız</h2>
            <p className="mt-2 whitespace-pre-line text-slate-700">{r.next_plan}</p>
          </section>
        )}

        {c && (
          <section className="flex flex-wrap items-center gap-4 rounded-2xl bg-[#0a1733] p-5 text-white shadow-sm">
            {c.photo_url
              // eslint-disable-next-line @next/next/no-img-element
              ? <img src={`/api/ilan-rapor/${token}/foto`} alt={c.full_name} className="h-20 w-20 rounded-full object-cover ring-2 ring-[#d4af37]" />
              : <div className="flex h-20 w-20 items-center justify-center rounded-full bg-[#14275a] text-2xl font-bold text-[#e9cf74] ring-2 ring-[#d4af37]">{c.full_name.split(" ").map((p) => p[0]).slice(0, 2).join("")}</div>}
            <div className="min-w-0 flex-1">
              <div className="text-xs uppercase tracking-widest text-[#e9cf74]">Gayrimenkul danışmanınız</div>
              <div className="text-xl font-bold">{c.full_name}</div>
              <div className="text-sm text-white/70">RE/MAX Target İzmir{c.phone ? ` · ${c.phone}` : ""}</div>
            </div>
            <div className="no-print flex gap-2">
              {c.phone && <a href={`tel:${c.phone.replace(/\s/g, "")}`} className="rounded-full bg-white px-4 py-2 text-sm font-semibold text-[#0a1733]">📞 Ara</a>}
              {wa && <a href={`https://wa.me/${wa}`} target="_blank" rel="noopener noreferrer" className="rounded-full bg-[#25d366] px-4 py-2 text-sm font-semibold text-white">WhatsApp</a>}
            </div>
          </section>
        )}

        <div className="flex flex-col items-center gap-2 pt-2 text-center">
          <PrintButton />
          <p className="text-[11px] text-slate-400">Bu rapor yalnızca size özeldir. Portal istatistikleri danışmanınız tarafından girilmiştir. · RE/MAX Target İzmir</p>
        </div>
      </main>
    </div>
  );
}
