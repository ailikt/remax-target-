import Link from "next/link";
import { headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { AppHeader } from "@/components/AppHeader";
import { ActionForm } from "@/components/ActionForm";
import { ActivityFields } from "@/components/ActivityFields";
import { WeeklyUpdateFields } from "@/components/WeeklyUpdateFields";
import { ListingFields } from "@/components/ListingForm";
import { ReadOnlyProvider } from "@/components/ReadOnly";
import { ReportShare } from "@/components/ReportShare";
import { SectionTitle } from "@/components/ui";
import { requireUser } from "@/lib/auth/session";
import { todayIso } from "@/lib/config";
import { getStore } from "@/lib/data";
import { dateTimeTr, dateTr, tl } from "@/lib/format";
import { addDays, kindOf, OFFER_STATUS, summarize, waNumber } from "@/lib/listings";
import { currentCompetition } from "@/lib/services/competition";
import { canEdit, loadListing } from "@/lib/services/listings";
import { addActivityAction, createReportAction, deleteActivityAction, deleteListingAction, revokeReportAction, saveListingAction, saveWeeklyAction, attachLinkAction } from "../actions";
import type { ListingStat } from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function ListingPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ link?: string }> }) {
  const fromLink = (await searchParams).link === "1";
  const user = await requireUser();
  if (user.role === "observer") redirect("/admin");
  const { id } = await params;
  const data = await loadListing(user, id);
  if (!data) notFound();
  const { listing: l, activities, reports, stats, siblings } = data;
  const lastStat: Record<string, ListingStat | undefined> = {};
  for (const st of [...stats].sort((a, b) => (a.as_of < b.as_of ? -1 : 1))) lastStat[st.platform] = st;
  const sameOwner = (x: typeof l) => (!!l.owner_phone && x.owner_phone === l.owner_phone) || (!!l.owner_name && x.owner_name?.toLocaleLowerCase("tr") === l.owner_name.toLocaleLowerCase("tr"));
  const PORTALS = ["remax", "sahibinden", "hepsiemlak", "emlakjet"];
  const portalViews = PORTALS.reduce((t, k) => t + (lastStat[k]?.views ?? 0), 0);
  const others = [...siblings].filter((x) => x.status === "active" || sameOwner(x)).sort((a, b) => Number(sameOwner(b)) - Number(sameOwner(a)));
  const comp = await currentCompetition();
  const consultant = await getStore().get("consultants", l.consultant_id);
  const editable = canEdit(user, l);
  const today = todayIso();
  const weekStart = addDays(today, -6);
  const week = summarize(activities.filter((a) => a.activity_date >= weekStart));
  const total = summarize(activities);
  const h = await headers();
  const origin = `${h.get("x-forwarded-proto") ?? "https"}://${h.get("x-forwarded-host") ?? h.get("host")}`;
  const nowIso = new Date().toISOString();
  const waText = (url: string, r: { period_start: string; period_end: string }) =>
    `Merhaba${l.owner_name ? ` ${l.owner_name}` : ""}, ${l.title} ilanınız için ${dateTr(r.period_start)} – ${dateTr(r.period_end)} haftalık raporunuz hazır. Bu hafta yaptığımız çalışmaları, gelen aramaları ve teklifleri buradan görebilirsiniz:\n${url}\n\n${consultant?.full_name ?? ""} · RE/MAX Target İzmir`;
  const wa = waNumber(l.owner_phone);
  const Stat = ({ icon, label, w, t }: { icon: string; label: string; w: number; t: number }) => (
    <div className="rounded-xl border border-white/10 bg-white/[.03] p-3">
      <div className="text-xs text-white/50">{icon} {label}</div>
      <div className="font-display text-2xl font-bold text-gold-200">{w}</div>
      <div className="text-[11px] text-white/40">toplam {t}</div>
    </div>
  );

  return (
    <>
      <AppHeader user={user} competitionName={comp?.name} />
      <ReadOnlyProvider readOnly={!editable}>
        <main className="mx-auto max-w-6xl space-y-6 px-4 py-6">
          <Link href="/ilanlar" className="text-sm text-white/50 hover:text-gold-300">← İlanlar</Link>
          <section className="card-gold p-5">
            <div className="text-xs font-semibold uppercase tracking-widest text-gold-300">{l.kind === "rent" ? "Kiralık" : "Satılık"}{l.portfolio_no ? ` · ${l.portfolio_no}` : ""}</div>
            <h1 className="h-display mt-1 text-3xl font-bold">{l.title}</h1>
            <div className="mt-1 text-sm text-white/60">{[l.district, l.price ? tl(l.price) : null, consultant?.full_name].filter(Boolean).join(" · ")}</div>
            {(l.owner_name || l.owner_phone) && <div className="mt-2 text-sm text-white/70">Mal sahibi: <b>{l.owner_name ?? "—"}</b>{l.owner_phone && <> · <a className="text-gold-300" href={`tel:${l.owner_phone.replace(/\s/g, "")}`}>{l.owner_phone}</a></>}</div>}
            <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-5">
              <Stat icon="👁️" label="Portal görüntülenme" w={portalViews + total.views} t={portalViews + total.views} />
              <Stat icon="📞" label="Arama + mesaj (7 gün)" w={week.calls + week.messages + week.whatsapp} t={total.calls + total.messages + total.whatsapp} />
              <Stat icon="🏠" label="Gösterim" w={week.showings} t={total.showings} />
              <Stat icon="💰" label="Teklif" w={week.offers} t={total.offers} />
              <Stat icon="📣" label="Pazarlama" w={week.marketing} t={total.marketing} />
            </div>
          </section>

          {editable && fromLink && (
            <div className="rounded-xl border border-gold-400/40 bg-gold-500/10 p-4 text-sm">✅ İlan linkten eklendi. Bilgileri kontrol edin; eksik ya da yanlış bir şey varsa en alttaki <b>“İlan bilgilerini düzenle”</b> bölümünden düzeltin.</div>
          )}

          {editable && (
            <section className="card p-5">
              <SectionTitle kicker="Diğer portallar" title="🔗 Başka portal linki ekle" />
              <p className="-mt-2 mb-3 text-sm text-white/60">Aynı ilanın diğer portallardaki linkini yapıştırın; ilan numarası platform tablosuna yazılır, boş kalan fiyat / bölge / portföy no tamamlanır.</p>
              <ActionForm action={attachLinkAction} className="flex flex-col gap-2 sm:flex-row" resetOnSuccess>
                <input type="hidden" name="listing_id" value={l.id} />
                <input name="url" type="url" inputMode="url" required placeholder="https://www.emlakjet.com/ilan/…" aria-label="Portal linki" className="input flex-1" />
                <button className="btn-gold shrink-0">Linki ekle</button>
              </ActionForm>
            </section>
          )}

          {editable && (
            <section className="card-gold p-5">
              <SectionTitle kicker="Her hafta tek seferde" title="Haftalık güncelleme" />
              <p className="-mt-2 mb-4 text-sm text-white/60">Portal sayıları, haftanın ilgisi, yapılan çalışmalar ve notlar tek formda. Doldurduğunuz her şey mal sahibinin raporuna girer.</p>
              <ActionForm action={saveWeeklyAction} className="space-y-4" resetOnSuccess>
                <WeeklyUpdateFields listingId={l.id} today={today} last={lastStat} />
                <button className="btn-gold w-full sm:w-auto">💾 Haftalık güncellemeyi kaydet</button>
              </ActionForm>
            </section>
          )}

          <div className="grid gap-6 lg:grid-cols-[1.1fr_1fr]">
            <section className="card p-5">
              <SectionTitle kicker="Tek tek kayıt" title="Faaliyet ekle" />
              <ActionForm action={addActivityAction} className="space-y-3" resetOnSuccess>
                <ActivityFields listingId={l.id} today={today} />
                <button className="btn-gold w-full sm:w-auto">Kaydet</button>
              </ActionForm>
            </section>

            <section className="card p-5">
              <SectionTitle kicker="Mal sahibine" title="Haftalık rapor oluştur" />
              <ActionForm action={createReportAction} className="space-y-3">
                <input type="hidden" name="listing_id" value={l.id} />
                <div className="grid grid-cols-2 gap-2">
                  <div><label className="label">Başlangıç</label><input name="period_start" type="date" defaultValue={weekStart} max={today} className="input" /></div>
                  <div><label className="label">Bitiş</label><input name="period_end" type="date" defaultValue={today} max={today} className="input" /></div>
                </div>
                <div><label className="label" htmlFor="rp-sum">Danışmanın genel değerlendirmesi ve yorumu</label><textarea id="rp-sum" name="summary_note" rows={6} maxLength={3000} className="input" placeholder={`Sayın ${l.owner_name ?? "…"},\nBu hafta ilanınızı takip ettim. … için 23 WhatsApp mesajı aldım. Bu görüşmelerden henüz ciddi bir alıcı geri dönüşü gelmedi.\nİlan MyRE/MAX'ta 1.844, Hepsiemlak'ta 627 görüntülenmeye ulaştı.`} /></div>
                <div><label className="label" htmlFor="rp-next">Sonraki faaliyetler / önümüzdeki hafta planı</label><textarea id="rp-next" name="next_plan" rows={4} maxLength={3000} className="input" placeholder="Ör. İlgilenen adayların bütçesini ve kullanım amacını netleştirip yerinde incelemek isteyenlerle randevu planlayacağım." /></div>
                {others.length > 0 && (
                  <div>
                    <div className="label">Rapora eklenecek diğer ilanlar <span className="normal-case text-white/40">(aynı mal sahibinin portföyü)</span></div>
                    <div className="max-h-48 space-y-1 overflow-y-auto rounded-xl border border-white/10 p-2">
                      {others.map((x) => (
                        <label key={x.id} className="flex cursor-pointer items-center gap-2 rounded-lg px-2 py-1 text-sm hover:bg-white/5">
                          <input type="checkbox" name="listing_ids" value={x.id} defaultChecked={sameOwner(x)} className="h-4 w-4 accent-[#d4af37]" />
                          <span className="min-w-0 flex-1 truncate">{x.title}</span>{sameOwner(x) && <span className="text-[10px] text-gold-300">aynı mal sahibi</span>}
                        </label>
                      ))}
                    </div>
                  </div>
                )}
                <button className="btn-gold">📋 Raporu oluştur</button>
              </ActionForm>
              <div className="mt-5 space-y-3">
                {reports.map((r) => {
                  const url = `${origin}/r/${r.token}`;
                  const active = r.expires_at > nowIso;
                  return (
                    <div key={r.id} className={`rounded-xl border p-3 ${active ? "border-white/10 bg-white/[.03]" : "border-white/5 opacity-50"}`}>
                      <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                        <b>{dateTr(r.period_start)} – {dateTr(r.period_end)}{r.listing_ids && r.listing_ids.length > 1 ? ` · ${r.listing_ids.length} ilan` : ""}</b>
                        <span className="text-xs text-white/50">{r.view_count > 0 ? `👀 Mal sahibi ${r.view_count} kez açtı · son ${dateTimeTr(r.last_viewed_at)}` : "Henüz açılmadı"}</span>
                      </div>
                      {active ? (
                        <div className="mt-2 space-y-2">
                          <ReportShare url={url} waHref={`https://wa.me/${wa ?? ""}?text=${encodeURIComponent(waText(url, r))}`} />
                          {!wa && <div className="text-[11px] text-white/40">Mal sahibinin telefonu girilmediği için WhatsApp'ta kişiyi siz seçeceksiniz.</div>}
                          {editable && <ActionForm action={revokeReportAction} confirm="Bu rapor bağlantısı kapatılsın mı? Mal sahibi artık açamaz."><input type="hidden" name="id" value={r.id} /><button className="text-xs text-white/40 underline hover:text-crimson-400">Bağlantıyı kapat</button></ActionForm>}
                        </div>
                      ) : <div className="mt-1 text-xs text-white/40">Bağlantı kapalı / süresi doldu</div>}
                    </div>
                  );
                })}
              </div>
            </section>
          </div>

          <section className="card p-5">
            <SectionTitle kicker={`${activities.length} kayıt`} title="Faaliyet geçmişi" />
            <ul className="divide-y divide-white/5">
              {activities.map((a) => {
                const k = kindOf(a.kind);
                return (
                  <li key={a.id} className="flex items-start gap-3 py-2.5">
                    <div className="text-2xl">{k.icon}</div>
                    <div className="min-w-0 flex-1">
                      <div className="font-semibold">{k.label}{a.quantity != null && ("qty" in k && k.qty) ? ` · ${a.quantity}` : ""}{a.amount != null ? ` · ${tl(a.amount)}` : ""}{a.offer_status ? <span className="ml-1 text-xs text-gold-300">({OFFER_STATUS[a.offer_status]})</span> : null}</div>
                      {a.note && <div className="text-sm text-white/60">{a.note}</div>}
                      <div className="text-[11px] text-white/40">{dateTr(a.activity_date)}</div>
                    </div>
                    {editable && <ActionForm action={deleteActivityAction} confirm="Bu faaliyet silinsin mi?" inlineFlash={false}><input type="hidden" name="id" value={a.id} /><button className="text-xs text-white/30 hover:text-crimson-400" aria-label="Sil">✕</button></ActionForm>}
                  </li>
                );
              })}
              {activities.length === 0 && <li className="py-4 text-center text-sm text-white/40">Henüz faaliyet yok. Yukarıdan ilk kaydınızı ekleyin.</li>}
            </ul>
          </section>

          {editable && (
            <details className="card p-5">
              <summary className="cursor-pointer font-semibold">✏️ İlan bilgilerini düzenle</summary>
              <ActionForm action={saveListingAction} className="mt-4 space-y-3">
                <ListingFields l={l} />
                <button className="btn-gold">Kaydet</button>
              </ActionForm>
              <ActionForm action={deleteListingAction} confirm="İlan, tüm faaliyetleri ve raporlarıyla birlikte silinsin mi? Bu geri alınamaz." className="mt-4 border-t border-white/10 pt-4">
                <input type="hidden" name="id" value={l.id} />
                <button className="text-sm text-crimson-400 underline">İlanı sil</button>
              </ActionForm>
            </details>
          )}
        </main>
      </ReadOnlyProvider>
    </>
  );
}
