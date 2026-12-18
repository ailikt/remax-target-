import { getStore } from "@/lib/data";
import { todayIso } from "@/lib/config";
import { upcomingCelebrations, type CelebrationPerson } from "@/lib/celebrations";

/** O gün doğum günü / ofis yıldönümü olanları siteye giren HERKESE duyurur (kişinin kendisi hariç) */
export async function TodayBanner({ selfId }: { selfId?: string | null }) {
  try {
    const s = getStore();
    const [consultants, office] = await Promise.all([s.list("consultants"), s.list("office_members").catch(() => [])]);
    const people: CelebrationPerson[] = [...consultants.map((c) => ({ ...c, group: "danisman" as const })), ...office.map((m) => ({ ...m, group: "ekip" as const }))];
    const today = upcomingCelebrations(people, todayIso(), 0).filter((c) => c.consultantId !== selfId);
    if (!today.length) return null;
    const parts = today.map((c) => (c.kind === "birthday" ? `🎂 Bugün ${c.name} doğum gününü kutluyor` : `🎉 ${c.name} bugün ofisimizde ${c.years}. yılını dolduruyor`));
    return (
      <div className="no-print border-b border-gold-500/30 bg-gradient-to-r from-gold-600/20 via-gold-500/10 to-gold-600/20">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-x-6 gap-y-1 px-4 py-2 text-sm font-semibold text-gold-200">
          {parts.map((t) => <span key={t}>{t}!</span>)}
          <span className="text-xs font-normal text-white/60">Kutlamayı unutmayın 🥳</span>
        </div>
      </div>
    );
  } catch {
    return null;
  }
}
