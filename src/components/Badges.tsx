import { Avatar } from "./ui";
import { BADGES, topBadges, type EarnedBadge } from "@/lib/badges";
import type { ConsultantStanding } from "@/lib/engine/types";

/** Sıralama tablosunda isim yanındaki küçük rozetler */
export function BadgeIcons({ list, n = 3 }: { list?: EarnedBadge[]; n?: number }) {
  const top = topBadges(list, n);
  if (!top.length) return null;
  const more = (list?.length ?? 0) - top.length;
  return (
    <span className="ml-1 inline-flex items-center gap-0.5 align-middle">
      {top.map((b) => <span key={b.id} title={`${b.title}${b.detail ? ` · ${b.detail}` : ""}`} className="text-sm leading-none">{b.icon}</span>)}
      {more > 0 && <span className="text-[10px] font-semibold text-white/40">+{more}</span>}
    </span>
  );
}

/** Danışman paneli: kazanılan ve henüz kilitli rozetler */
export function BadgeShelf({ earned }: { earned: EarnedBadge[] }) {
  const has = new Map(earned.map((b) => [b.id, b]));
  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
      {BADGES.map((d) => {
        const e = has.get(d.id);
        return (
          <div key={d.id} className={`rounded-xl border p-3 ${e ? "border-gold-500/50 bg-gradient-to-br from-gold-500/15 to-transparent" : "border-white/10 bg-white/[.02] opacity-60"}`}>
            <div className={`text-3xl ${e ? "" : "grayscale"}`}>{e ? d.icon : "🔒"}</div>
            <div className={`mt-1 font-bold ${e ? "text-gold-200" : "text-white/70"}`}>{d.title}</div>
            <div className="text-xs text-white/50">{e ? e.detail ?? "Kazanıldı ✓" : d.how}</div>
          </div>
        );
      })}
    </div>
  );
}

/** Sıralamalar → Rozetler sekmesi: her rozet ve sahipleri */
export function BadgeBoard({ badges, people, me }: { badges: Record<string, EarnedBadge[]>; people: ConsultantStanding[]; me?: string | null }) {
  return (
    <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
      {BADGES.map((d) => {
        const owners = people.filter((p) => badges[p.consultantId]?.some((b) => b.id === d.id));
        return (
          <div key={d.id} className={`card p-4 ${owners.length ? "" : "opacity-60"}`}>
            <div className="flex items-center gap-3">
              <div className="text-4xl">{d.icon}</div>
              <div className="min-w-0">
                <div className="h-display text-lg font-bold">{d.title}</div>
                <div className="text-xs text-white/50">{d.how}</div>
              </div>
              <div className="ml-auto text-right"><div className="font-display text-2xl font-bold text-gold-300">{owners.length}</div><div className="text-[10px] uppercase tracking-wider text-white/40">kişi</div></div>
            </div>
            {owners.length > 0 ? (
              <ul className="mt-3 flex flex-wrap gap-2">
                {owners.slice(0, 12).map((o) => {
                  const b = badges[o.consultantId].find((x) => x.id === d.id);
                  return (
                    <li key={o.consultantId} title={b?.detail} className={`flex items-center gap-1.5 rounded-full border py-0.5 pl-0.5 pr-2.5 text-xs ${o.consultantId === me ? "border-gold-400 bg-gold-500/15" : "border-white/10 bg-white/5"}`}>
                      <Avatar name={o.name} url={o.photoUrl} size={22} />{o.name}
                    </li>
                  );
                })}
                {owners.length > 12 && <li className="self-center text-xs text-white/40">+{owners.length - 12} kişi</li>}
              </ul>
            ) : <div className="mt-3 text-xs text-white/40">Henüz kazanan yok — ilk sen ol!</div>}
          </div>
        );
      })}
    </div>
  );
}
