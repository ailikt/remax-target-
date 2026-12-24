"use client";
import { useState } from "react";
import { ACTIVITY_KINDS, OFFER_STATUS } from "@/lib/listings";

const GROUPS: [string, string][] = [["marketing", "Pazarlama"], ["interest", "İlgi"], ["portal", "Portal istatistiği"], ["other", "Diğer"]];

/** Faaliyet türüne göre adet / tutar / teklif durumu alanlarını gösterir */
export function ActivityFields({ listingId, today }: { listingId: string; today: string }) {
  const [kind, setKind] = useState("showing");
  const k = ACTIVITY_KINDS.find((x) => x.id === kind)!;
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <input type="hidden" name="listing_id" value={listingId} />
      <div className="sm:col-span-2">
        <span className="label">Ne yaptınız?</span>
        <div className="space-y-2">
          {GROUPS.map(([g, title]) => (
            <div key={g}>
              <div className="mb-1 text-[11px] font-semibold uppercase tracking-wider text-white/40">{title}</div>
              <div className="flex flex-wrap gap-1.5">
                {ACTIVITY_KINDS.filter((x) => x.group === g).map((x) => (
                  <label key={x.id} className={`cursor-pointer rounded-full border px-3 py-1.5 text-sm transition ${kind === x.id ? "border-gold-400 bg-gold-500/20 text-gold-100" : "border-white/10 bg-white/5 hover:border-white/30"}`}>
                    <input type="radio" name="kind" value={x.id} checked={kind === x.id} onChange={() => setKind(x.id)} className="sr-only" />{x.icon} {x.label}
                  </label>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
      <div><label className="label" htmlFor="act-date">Tarih</label><input id="act-date" name="activity_date" type="date" defaultValue={today} max={today} className="input" /></div>
      {k.qty && <div><label className="label" htmlFor="act-qty">{k.qty}</label><input id="act-qty" name="quantity" type="number" min={0} step={1} defaultValue={1} className="input" /></div>}
      {k.amount && <div><label className="label" htmlFor="act-amt">{k.amount} *</label><input id="act-amt" name="amount" inputMode="numeric" required placeholder="8.250.000" className="input" /></div>}
      {kind === "offer" && <div><label className="label" htmlFor="act-os">Teklif durumu</label><select id="act-os" name="offer_status" defaultValue="pending" className="input">{Object.entries(OFFER_STATUS).map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select></div>}
      <div className="sm:col-span-2"><label className="label" htmlFor="act-note">Not (mal sahibi raporda görür)</label><input id="act-note" name="note" maxLength={500} placeholder={kind === "showing" ? "Ör. Genç bir aile, ikinci gösterim istediler" : kind === "social" ? "Ör. Instagram ve Facebook'ta reklam" : "İsteğe bağlı"} className="input" /></div>
    </div>
  );
}
