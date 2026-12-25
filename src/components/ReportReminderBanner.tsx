import Link from "next/link";
import { getStore } from "@/lib/data";
import { todayIso } from "@/lib/config";
import { isSunday, pendingReportListings } from "@/lib/reportReminders";
import type { SessionUser } from "@/lib/auth/session";

/** Pazar günleri: danışmana kendi raporsuz ilanlarını, yönetime toplam durumu hatırlatır */
export async function ReportReminderBanner({ user }: { user: SessionUser }) {
  try {
    const today = todayIso();
    if (!isSunday(today) || user.role === "observer") return null;
    const s = getStore();
    const mine = user.role === "consultant";
    if (mine && !user.consultant_id) return null;
    const [listings, reports] = await Promise.all([
      mine ? s.list("listings", { consultant_id: user.consultant_id! }) : s.list("listings"),
      s.list("listing_reports"),
    ]);
    const pending = pendingReportListings(listings, reports, today);
    if (!pending.length) return null;
    const people = new Set(pending.map((l) => l.consultant_id)).size;
    return (
      <div className="no-print border-b border-crimson-500/30 bg-gradient-to-r from-crimson-600/25 via-crimson-500/10 to-crimson-600/25">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-x-4 gap-y-1 px-4 py-2 text-sm">
          <span className="font-semibold text-white">📋 Pazar hatırlatması:</span>
          <span className="text-white/80">{mine ? `Bu hafta ${pending.length} ilanınızın mal sahibi raporu henüz gönderilmedi.` : `${people} danışmanın ${pending.length} ilanının bu haftaki raporu gönderilmedi.`}</span>
          <Link href={mine ? "/ilanlar" : "/ilanlar#hatirlatma"} className="rounded-full bg-white px-3 py-0.5 text-xs font-bold text-[#0a1733] hover:bg-gold-200">{mine ? "Raporları gönder →" : "Danışmanlara hatırlat →"}</Link>
        </div>
      </div>
    );
  } catch {
    return null;
  }
}
