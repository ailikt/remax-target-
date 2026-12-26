import type { Metadata } from "next";
import { getSessionUser } from "@/lib/auth/session";
import { dateTr, tl } from "@/lib/format";
import { COUNTERS, kindOf, NOTE_FIELDS, OFFER_STATUS, summarize, waNumber } from "@/lib/listings";
import { publicReport } from "@/lib/services/listings";
import { PrintButton } from "@/components/PrintButton";
import type { Listing, ListingActivity } from "@/lib/types";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Portföy İlerleme Raporu · RE/MAX Target", robots: { index: false, follow: false }, referrer: "no-referrer" };

const NAVY = "#003da5";
const longDate = (iso: string) => new Date(iso + "T12:00:00Z").toLocaleDateString("tr-TR", { day: "numeric", month: "long", weekday: "long", timeZone: "UTC" });
const n = (v: number | null | undefined) => (v == null ? "—" : v.toLocaleString("tr-TR"));
const MONTHS = ["OCAK", "ŞUBAT", "MART", "NİSAN", "MAYIS", "HAZİRAN", "TEMMUZ", "AĞUSTOS", "EYLÜL", "EKİM", "KASIM", "ARALIK"];
function periodLabel(a: string, b: string) {
  const [ya, ma, da] = a.split("-").map(Number); const [yb, mb, db] = b.split("-").map(Number);
  if (ya === yb && ma === mb) return `${da}–${db} ${MONTHS[mb - 1]} ${yb}`;
  if (ya === yb) return `${da} ${MONTHS[ma - 1]} – ${db} ${MONTHS[mb - 1]} ${yb}`;
  return `${da} ${MONTHS[ma - 1]} ${ya} – ${db} ${MONTHS[mb - 1]} ${yb}`;
}
function authLabel(l: Listing) {
  if (!l.auth_end) return "—";
  if (!l.auth_start) return `${dateTr(l.auth_end)} tarihine kadar`;
  const m = Math.round((Date.parse(l.auth_end) - Date.parse(l.auth_start)) / (30.44 * 864e5));
  const d = m >= 12 && m % 12 === 0 ? `${m / 12} Yıl` : `${m} Ay`;
  return `${d} (${dateTr(l.auth_end)})`;
}
const daysLive = (l: Listing, until: string) => Math.max(0, Math.round((Date.parse(until) - Date.parse(l.auth_start ?? l.created_at.slice(0, 10))) / 864e5));

function Header({ sub, period }: { sub: string; period: string }) {
  return (
    <div>
      <div className="h-2" style={{ background: NAVY }} />
      <div className="mt-1 h-1" style={{ background: NAVY }} />
      <div className="flex items-start justify-between gap-4 px-6 pt-6 sm:px-10">
        <div>
          <div className="text-lg font-extrabold tracking-wide text-[#dc1c2e]">RE/MAX TARGET</div>
          <div className="text-3xl font-extrabold sm:text-4xl" style={{ color: NAVY }}>Portföy İlerleme Raporu</div>
          <div className="mt-3 text-sm font-bold tracking-wide text-[#0a1733]">{sub}</div>
          <div className="mt-1 text-xs font-bold tracking-wider text-[#0a1733]/70">{period}</div>
        </div>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/remax-target-logo.png" alt="RE/MAX Target" className="h-16 w-auto sm:h-20" />
      </div>
    </div>
  );
}

function Signature({ c, photo }: { c: { full_name: string; phone?: string | null; email?: string | null } | null; photo: string | null }) {
  if (!c) return null;
  const wa = waNumber(c.phone);
  return (
    <div className="mt-8 flex items-end justify-between gap-4 border-t border-slate-100 px-6 pb-6 pt-5 sm:px-10">
      <div>
        <div className="font-bold" style={{ color: NAVY }}>{c.full_name}</div>
        <div className="text-xs text-slate-500">Gayrimenkul Danışmanı | RE/MAX Target İzmir</div>
        <div className="text-xs text-slate-500">{[c.phone, c.email].filter(Boolean).join(" | ")}</div>
        <div className="no-print mt-3 flex flex-wrap gap-2">
          {c.phone && <a href={`tel:${c.phone.replace(/\s/g, "")}`} className="rounded-full px-4 py-1.5 text-sm font-semibold text-white" style={{ background: NAVY }}>📞 Ara</a>}
          {wa && <a href={`https://wa.me/${wa}`} target="_blank" rel="noopener noreferrer" className="rounded-full bg-[#25d366] px-4 py-1.5 text-sm font-semibold text-white">WhatsApp</a>}
        </div>
      </div>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {photo && <img src={photo} alt={c.full_name} className="h-28 w-24 rounded-lg object-cover sm:h-36 sm:w-28" />}
    </div>
  );
}

const Box = ({ title, children }: { title: string; children: React.ReactNode }) => (
  <div className="mt-6">
    <div className="text-sm font-extrabold uppercase tracking-wide" style={{ color: NAVY }}>{title}</div>
    <div className="mt-1.5 text-sm leading-relaxed text-slate-700">{children}</div>
  </div>
);

export default async function OwnerReport({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  // Danışman / yönetim kendi açtığında "mal sahibi açtı" sayılmaz
  const viewer = await getSessionUser().catch(() => null);
  const data = await publicReport(token, { countView: !viewer });
  if (!data) {
    return (
      <main className="theme-dark flex min-h-screen items-center justify-center bg-slate-50 p-6 text-center text-[#0a1733]">
        <div><div className="text-5xl">🔒</div><h1 className="mt-3 text-xl font-bold">Bu rapor bağlantısı geçerli değil</h1><p className="mt-1 text-sm text-slate-500">Bağlantının süresi dolmuş olabilir. Güncel rapor için danışmanınızla iletişime geçin.</p></div>
      </main>
    );
  }
  const { report: r, listing: main, consultant: c, items } = data;
  const period = periodLabel(r.period_start, r.period_end);
  const owner = main.owner_name ?? "";
  const photo = c?.photo_url ? `/api/ilan-rapor/${token}/foto` : null;
  const multi = items.length > 1;
  const page = "mx-auto max-w-[820px] overflow-hidden bg-white shadow-sm print:shadow-none sm:rounded-lg print:rounded-none";

  return (
    <div className="theme-dark min-h-screen space-y-6 bg-slate-200 py-4 text-[#0a1733] print:space-y-0 print:bg-white print:py-0 sm:py-8">
      <style>{`@media print { .no-print { display:none !important } .sheet { break-after: page } .sheet:last-of-type { break-after: auto } @page { size: A4; margin: 0 } body { -webkit-print-color-adjust: exact; print-color-adjust: exact } }`}</style>

      {/* Kapak: danışmanın mektubu */}
      <section className={`sheet ${page}`}>
        <Header sub={`${owner.toLocaleUpperCase("tr")}${owner ? "   /   " : ""}${period}`} period="" />
        <div className="px-6 pt-6 sm:px-10">
          <div className="border-t border-slate-200 pt-6 text-sm leading-relaxed text-slate-800">
            {owner && <p className="font-semibold">Sayın {owner},</p>}
            {r.summary_note ? <p className="mt-2 whitespace-pre-line">{r.summary_note}</p> : <p className="mt-2">{period.toLocaleLowerCase("tr")} dönemine ait portföy ilerleme raporunuzu bilgilerinize sunarım.</p>}
            {r.next_plan && (<><p className="mt-4 font-semibold">Önümüzdeki dönem planım</p><p className="mt-1 whitespace-pre-line">{r.next_plan}</p></>)}
            <p className="mt-6 text-slate-600">Mülk{multi ? "lerinizle" : "ünüzle"} ilgili güncel portföy bilgileri aşağıda sunulmuştur. {dateTr(r.period_end)}</p>
            {c && (
              <div className="mt-6 text-right text-sm">
                <div>Saygılarımla,</div>
                <div className="mt-3 font-semibold">{c.full_name}</div>
                <div className="text-slate-500">Gayrimenkul Danışmanı</div>
                {c.license_no && <div className="text-slate-500">Yetki Belgesi No: {c.license_no}</div>}
              </div>
            )}
          </div>
          {multi && (
            <div className="mt-8">
              <div className="text-sm font-extrabold uppercase" style={{ color: NAVY }}>Bu dosyadaki {items.length} portföy</div>
              <ol className="mt-3 space-y-2">
                {items.map((it, i) => (
                  <li key={it.listing.id} className={`flex items-center gap-4 border-l-4 border-[#dc1c2e] px-3 py-2 text-xs font-bold ${i % 2 ? "" : "bg-slate-50"}`} style={{ color: NAVY }}>
                    <span className="text-[#dc1c2e]">{String(i + 1).padStart(2, "0")}</span>
                    <a href={`#ilan-${i + 1}`} className="uppercase">{it.listing.title}{it.listing.district ? ` / ${it.listing.district}` : ""}</a>
                  </li>
                ))}
              </ol>
            </div>
          )}
        </div>
        <Signature c={c} photo={photo} />
      </section>

      {items.map((it, i) => <ListingSheet key={it.listing.id} idx={i} total={items.length} it={it} period={period} periodEnd={r.period_end} c={c} photo={photo} pageCls={page} />)}

      <div className="no-print flex flex-col items-center gap-2 px-4 pb-6 text-center">
        <PrintButton />
        <p className="text-[11px] text-slate-500">Bu rapor yalnızca size özeldir. Portal sayaçları danışmanınız tarafından girilmiştir. · RE/MAX Target İzmir</p>
      </div>
    </div>
  );
}

type Item = NonNullable<Awaited<ReturnType<typeof publicReport>>>["items"][number];

function ListingSheet({ idx, total, it, period, periodEnd, c, photo, pageCls }: { idx: number; total: number; it: Item; period: string; periodEnd: string; c: Parameters<typeof Signature>[0]["c"]; photo: string | null; pageCls: string }) {
  const l = it.listing;
  const acts = it.activities;
  const w = summarize(acts);
  const all = summarize(it.sinceStart);
  const rows = it.stats.rows.filter((x) => x.cur);
  const diffs = it.stats.rows.filter((x) => x.viewsDiff != null);
  const notes = (kind: string) => acts.filter((a) => a.kind === kind && a.note);
  const offers = acts.filter((a) => a.kind === "offer");
  const timeline = acts.filter((a) => !["views", "favorites", ...NOTE_FIELDS.map((f) => f.kind)].includes(a.kind));
  const days = [...new Set(timeline.map((a) => a.activity_date))];
  const counters: [string, number, number][] = [
    ...COUNTERS.map((k): [string, number, number] => [k, acts.filter((a) => a.kind === k).reduce((s, a) => s + (a.quantity ?? 1), 0), it.sinceStart.filter((a) => a.kind === k).reduce((s, a) => s + (a.quantity ?? 1), 0)]),
    ["offer", w.offers, all.offers] as [string, number, number],
  ].filter(([, v, t]) => v > 0 || t > 0);
  const th = "border border-white px-2 py-2 text-center text-[11px] font-semibold text-white";
  const td = "border border-slate-300 px-2 py-1.5 text-center text-xs";
  const line = (a: ListingActivity) => {
    const k = kindOf(a.kind);
    const showQty = a.quantity != null && (k.qty || a.quantity !== 1);
    return `${k.icon} ${k.label}${showQty ? ` · ${n(a.quantity)}` : ""}${a.amount != null ? ` · ${tl(a.amount)}` : ""}${a.offer_status ? ` (${OFFER_STATUS[a.offer_status]})` : ""}`;
  };

  return (
    <section id={`ilan-${idx + 1}`} className={`sheet ${pageCls}`}>
      <Header sub="" period="" />
      <div className="px-6 sm:px-10">
        <div className="mt-2 text-sm font-extrabold uppercase text-[#dc1c2e]">{total > 1 ? `${String(idx + 1).padStart(2, "0")} / ${String(total).padStart(2, "0")}   •   ` : ""}{l.title}{l.district ? ` / ${l.district}` : ""}</div>
        <div className="mt-3 text-xs font-bold tracking-wider" style={{ color: NAVY }}>{period}{l.district ? `   |   ${l.district.toLocaleUpperCase("tr")}` : ""}</div>

        <table className="mt-6 w-full border-collapse text-sm">
          <tbody>
            {([["Portföy Cinsi ve Bulunduğu Adres", `${l.title}${l.district ? ` / ${l.district}` : ""}`], [l.kind === "rent" ? "Kira Bedeli" : "İlan Fiyatı", l.price ? tl(l.price) : "—"], ["Sözleşme Yetki Süresi", authLabel(l)]] as const).map(([k, v]) => (
              <tr key={k}><td className="w-[44%] border border-slate-300 bg-slate-50 px-3 py-2 text-xs font-bold">{k}</td><td className="border border-slate-300 px-3 py-2 text-xs">{v}</td></tr>
            ))}
          </tbody>
        </table>

        {rows.length > 0 && (
          <div className="mt-6 overflow-x-auto">
            <table className="w-full min-w-[560px] border-collapse">
              <thead><tr style={{ background: NAVY }}><th className={th}>İlan Platformu</th><th className={th}>İlan Bağlantıları</th><th className={th}>Görüntülenme</th><th className={th}>Favori Sayısı</th><th className={th}>Mesaj Sayısı</th><th className={th}>Not</th></tr></thead>
              <tbody>
                {rows.map(({ platform: p, cur }) => (
                  <tr key={p.id}>
                    <td className={`${td} text-left`}>{p.label}</td>
                    <td className={td}>{cur!.ref ?? ""}</td>
                    <td className={td}>{n(cur!.views)}</td>
                    <td className={td}>{n(cur!.favorites)}</td>
                    <td className={td}>{n(cur!.messages)}</td>
                    <td className={td}>{[p.id === "remax" ? `${daysLive(l, periodEnd)} gündür yayında` : null, cur!.note].filter(Boolean).join(" · ")}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {rows.length > 0 && (
          <Box title="İlan görüntülenmeleri">
            <p className="text-xs">Portal sayaçları, son güncellemedeki birikimli değerlerdir{it.stats.curDate ? ` (${dateTr(it.stats.curDate)})` : ""}.</p>
            {diffs.length > 0 && <p className="text-xs">Önceki güncellemeye göre fark · {diffs.map((d) => `${d.platform.label.replace(" portföy", "")} ${d.viewsDiff! >= 0 ? "+" : ""}${n(d.viewsDiff)}`).join(" | ")}</p>}
          </Box>
        )}

        {counters.length > 0 && <Box title="Bu dönem gelen ilgi">
          <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
            {counters.map(([k, v, t]) => (
              <div key={k} className="rounded-lg border border-slate-200 p-2 text-center">
                <div className="text-[11px] text-slate-500">{kindOf(k).icon} {kindOf(k).label}</div>
                <div className="text-2xl font-extrabold" style={{ color: NAVY }}>{n(v)}</div>
                <div className="text-[10px] text-slate-400">toplam {n(t)}</div>
              </div>
            ))}
          </div>
        </Box>}
        {counters.length === 0 && rows.length === 0 && days.length === 0 && <Box title="Bu dönem">Bu dönem için kayıtlı bir gelişme bulunmuyor.</Box>}

        {NOTE_FIELDS.map((f) => notes(f.kind).length > 0 && (
          <Box key={f.kind} title={f.label}>{notes(f.kind).map((a) => <p key={a.id} className="whitespace-pre-line">{a.note}</p>)}</Box>
        ))}

        {offers.length > 0 && (
          <Box title="Gelen teklifler">
            <table className="w-full text-xs">
              <thead><tr className="text-left text-slate-400"><th className="py-1 font-medium">Tarih</th><th className="py-1 text-right font-medium">Tutar</th><th className="py-1 text-right font-medium">Durum</th><th className="py-1 pl-3 font-medium">Not</th></tr></thead>
              <tbody>{offers.map((o) => <tr key={o.id} className="border-t border-slate-100"><td className="py-1.5">{dateTr(o.activity_date)}</td><td className="py-1.5 text-right font-semibold">{o.amount != null ? tl(o.amount) : "—"}</td><td className="py-1.5 text-right">{o.offer_status ? OFFER_STATUS[o.offer_status] : "—"}</td><td className="py-1.5 pl-3 text-slate-500">{o.note ?? ""}</td></tr>)}</tbody>
            </table>
          </Box>
        )}

        {days.length > 0 && (
          <Box title="Yapılan çalışmalar">
            <ol className="space-y-3">
              {days.map((d) => (
                <li key={d}>
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">{longDate(d)}</div>
                  <ul className="mt-1 space-y-1 border-l-2 border-slate-200 pl-3">
                    {timeline.filter((a) => a.activity_date === d).map((a) => (
                      <li key={a.id}><span className="font-semibold">{line(a)}</span>{a.note && <span className="text-slate-500"> — {a.note}</span>}</li>
                    ))}
                  </ul>
                </li>
              ))}
            </ol>
          </Box>
        )}
      </div>
      <Signature c={c} photo={photo} />
    </section>
  );
}
