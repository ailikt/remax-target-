import type { Consultant, Listing, ListingReport } from "./types";
import { addDays } from "./listings";

/** Türkiye saatine göre bugünün pazar olup olmadığı (todayIso YYYY-MM-DD) */
export const isSunday = (today: string) => new Date(today + "T12:00:00Z").getUTCDay() === 0;

/**
 * Son 7 günde raporu gönderilmemiş aktif ilanlar.
 * Çok ilanlı raporda listing_ids içindeki her ilan "gönderildi" sayılır.
 */
export function pendingReportListings(listings: Listing[], reports: ListingReport[], today: string): Listing[] {
  const since = addDays(today, -6);
  const covered = new Set<string>();
  for (const r of reports) {
    if (r.created_at.slice(0, 10) < since) continue;
    covered.add(r.listing_id);
    for (const id of r.listing_ids ?? []) covered.add(id);
  }
  return listings.filter((l) => l.status === "active" && !covered.has(l.id));
}

export interface ReminderRow { consultant: Consultant; listings: Listing[] }

export function remindersByConsultant(listings: Listing[], reports: ListingReport[], consultants: Consultant[], today: string): ReminderRow[] {
  const pending = pendingReportListings(listings, reports, today);
  return consultants
    .map((c) => ({ consultant: c, listings: pending.filter((l) => l.consultant_id === c.id) }))
    .filter((r) => r.listings.length > 0)
    .sort((a, b) => b.listings.length - a.listings.length || a.consultant.full_name.localeCompare(b.consultant.full_name, "tr"));
}

export function reminderText(c: Consultant, ls: Listing[], origin: string) {
  const first = c.full_name.split(" ")[0];
  const list = ls.slice(0, 8).map((l) => `• ${l.title}`).join("\n");
  return `Merhaba ${first} 👋\nPazar hatırlatması: Bu hafta ${ls.length} ilanınızın mal sahibi raporu henüz gönderilmedi.\n${list}${ls.length > 8 ? `\n… ve ${ls.length - 8} ilan daha` : ""}\n\nHaftalık güncellemeyi doldurup raporu WhatsApp'tan göndermek 5 dakika sürer:\n${origin}/ilanlar\n\nRE/MAX Target İzmir`;
}
