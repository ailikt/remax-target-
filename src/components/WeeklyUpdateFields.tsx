import { COUNTERS, MARKETING_TASKS, NOTE_FIELDS, OFFER_STATUS, PLATFORMS, kindOf } from "@/lib/listings";
import { dateTr } from "@/lib/format";
import type { ListingStat } from "@/lib/types";

/** Haftalık toplu güncelleme alanları — son girilen portal değerleri hazır gelir, yalnızca değişenler güncellenir */
export function WeeklyUpdateFields({ listingId, today, last }: { listingId: string; today: string; last: Record<string, ListingStat | undefined> }) {
  const lastDate = Object.values(last).map((x) => x?.as_of).filter(Boolean).sort().at(-1);
  const num = "input px-2 text-right tabular-nums";
  return (
    <div className="space-y-6">
      <input type="hidden" name="listing_id" value={listingId} />
      <div className="flex flex-wrap items-end gap-3">
        <div><label className="label" htmlFor="wk-date">Güncelleme tarihi</label><input id="wk-date" name="as_of" type="date" defaultValue={today} max={today} className="input" /></div>
        <p className="pb-2 text-xs text-white/50">{lastDate ? `Son girilen değerler (${dateTr(lastDate)}) hazır geldi; yalnızca değişenleri güncelleyin.` : "İlk güncelleme: portallardaki güncel sayıları girin."}</p>
      </div>

      {/* 1) Portal tablosu */}
      <div>
        <div className="mb-2 font-semibold">1 · İlan platformları <span className="text-xs font-normal text-white/40">(portallardaki birikimli sayılar)</span></div>
        <div className="hidden grid-cols-[150px_1fr_100px_80px_80px_1.2fr] gap-2 px-1 text-[11px] font-semibold uppercase tracking-wider text-white/40 md:grid">
          <span>Platform</span><span>İlan no / bağlantı</span><span className="text-right">Görüntülenme</span><span className="text-right">Favori</span><span className="text-right">Mesaj</span><span>Not</span>
        </div>
        <div className="space-y-2">
          {PLATFORMS.map((p) => {
            const l = last[p.id];
            return (
              <div key={p.id} className="grid grid-cols-3 gap-2 rounded-xl border border-white/10 bg-white/[.02] p-2 md:grid-cols-[150px_1fr_100px_80px_80px_1.2fr] md:items-center md:border-0 md:bg-transparent md:p-0">
                <div className="col-span-3 self-center text-sm font-semibold md:col-span-1">{p.label}</div>
                <input name={`st_${p.id}_ref`} defaultValue={l?.ref ?? ""} placeholder={p.refLabel} aria-label={`${p.label} ${p.refLabel}`} className="input col-span-3 px-2 md:col-span-1" />
                <input name={`st_${p.id}_views`} inputMode="numeric" defaultValue={l?.views ?? ""} placeholder="Görüntülenme" aria-label={`${p.label} görüntülenme`} className={num} />
                <input name={`st_${p.id}_fav`} inputMode="numeric" defaultValue={l?.favorites ?? ""} placeholder="Favori" aria-label={`${p.label} favori`} className={num} />
                <input name={`st_${p.id}_msg`} inputMode="numeric" defaultValue={l?.messages ?? ""} placeholder="Mesaj" aria-label={`${p.label} mesaj`} className={num} />
                <input name={`st_${p.id}_note`} defaultValue={l?.note ?? ""} placeholder="Not (ör. Telefon 2 · WA 1)" aria-label={`${p.label} not`} className="input col-span-3 px-2 md:col-span-1" />
              </div>
            );
          })}
        </div>
      </div>

      {/* 2) Bu haftanın sayıları */}
      <div>
        <div className="mb-2 font-semibold">2 · Bu hafta gelen ilgi</div>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
          {COUNTERS.map((k) => {
            const d = kindOf(k);
            return (
              <div key={k}><label className="label" htmlFor={`cnt-${k}`}>{d.icon} {d.label}</label><input id={`cnt-${k}`} name={`cnt_${k}`} type="number" min={0} step={1} placeholder="0" className="input" /></div>
            );
          })}
        </div>
        <div className="mt-2"><input name="cnt_showing_note" maxLength={300} placeholder="Yer gösterme notu (ör. 2 aile ikinci gösterim istedi)" className="input" /></div>
        <div className="mt-3 grid gap-2 sm:grid-cols-[1fr_1fr_2fr]">
          <div><label className="label" htmlFor="wk-offer">💰 Teklif tutarı (TL)</label><input id="wk-offer" name="offer_amount" inputMode="numeric" placeholder="Varsa" className="input" /></div>
          <div><label className="label" htmlFor="wk-os">Teklif durumu</label><select id="wk-os" name="offer_status" defaultValue="pending" className="input">{Object.entries(OFFER_STATUS).map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select></div>
          <div><label className="label" htmlFor="wk-on">Teklif notu</label><input id="wk-on" name="offer_note" maxLength={300} placeholder="Ör. Peşin ödeme şartıyla" className="input" /></div>
        </div>
      </div>

      {/* 3) Pazarlama işleri — çoklu seçim */}
      <div>
        <div className="mb-2 font-semibold">3 · Bu hafta yapılan pazarlama çalışmaları <span className="text-xs font-normal text-white/40">(birden fazla seçebilirsiniz)</span></div>
        <div className="flex flex-wrap gap-2">
          {MARKETING_TASKS.map((k) => {
            const d = kindOf(k);
            return (
              <label key={k} className="flex cursor-pointer items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3 py-1.5 text-sm has-[:checked]:border-gold-400 has-[:checked]:bg-gold-500/20">
                <input type="checkbox" name="mk" value={k} className="h-4 w-4 accent-[#d4af37]" />{d.icon} {d.label}
              </label>
            );
          })}
        </div>
      </div>

      {/* 4) Rapor metinleri */}
      <div className="space-y-3">
        <div className="font-semibold">4 · Rapor notları</div>
        {NOTE_FIELDS.map((n) => (
          <div key={n.kind}><label className="label" htmlFor={`txt-${n.kind}`}>{kindOf(n.kind).icon} {n.label}</label><textarea id={`txt-${n.kind}`} name={`txt_${n.kind}`} rows={2} maxLength={2000} placeholder={n.hint} className="input" /></div>
        ))}
      </div>
    </div>
  );
}
