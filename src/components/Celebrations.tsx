import { celebrationLabel, upcomingCelebrations, whenLabel } from "@/lib/celebrations";
import { dateTr } from "@/lib/format";
import type { Consultant } from "@/lib/types";
import { Avatar, SectionTitle } from "./ui";

export function Celebrations({ consultants, today, days = 7, title = "Yaklaşan kutlamalar" }: { consultants: Consultant[]; today: string; days?: number; title?: string }) {
  const list = upcomingCelebrations(consultants, today, days);
  return (
    <section className="card p-5">
      <SectionTitle kicker={`Önümüzdeki ${days} gün`} title={title} />
      {list.length === 0 ? (
        <p className="text-sm text-white/50">Bu dönemde doğum günü veya ofis yıldönümü yok.</p>
      ) : (
        <ul className="space-y-2">
          {list.map((c) => (
            <li key={c.consultantId + c.kind} className={`flex items-center gap-3 rounded-lg px-3 py-2 ${c.daysUntil === 0 ? "bg-gold-500/15" : "bg-white/5"}`}>
              <Avatar name={c.name} url={c.photoUrl} size={36} />
              <div className="min-w-0 flex-1">
                <div className="truncate font-semibold">{c.kind === "birthday" ? "🎂" : "🎉"} {c.name}</div>
                <div className="text-xs text-white/50">{celebrationLabel(c)} · {dateTr(c.date).replace(/ \d{4}$/, "")}</div>
              </div>
              <span className={`badge ${c.daysUntil === 0 ? "bg-gold-500 text-navy-950" : "bg-white/10"}`}>{whenLabel(c.daysUntil)}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
