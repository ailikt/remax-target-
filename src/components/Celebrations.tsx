import { announcement, cardFileName, cardUrl, celebrationLabel, upcomingCelebrations, whatsappLink, whenLabel, type CelebrationPerson } from "@/lib/celebrations";
import { CardShare } from "./CardShare";
import { dateTr } from "@/lib/format";
import { Avatar, SectionTitle } from "./ui";

export function Celebrations({ consultants, today, days = 7, title = "Yaklaşan kutlamalar", showCards = true }: { consultants: CelebrationPerson[]; today: string; days?: number; title?: string; showCards?: boolean }) {
  const list = upcomingCelebrations(consultants, today, days);
  const todays = list.filter((c) => c.daysUntil === 0);
  return (
    <section className="card p-5">
      <SectionTitle kicker={`Önümüzdeki ${days} gün`} title={title} />
      {showCards && todays.length > 0 && (
        <div className="mb-5 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {todays.map((c) => (
            <div key={c.consultantId + c.kind} className="flex flex-col items-center gap-2">
              <CardShare src={cardUrl(c)} fileName={cardFileName(c)} title={`${c.name} · ${celebrationLabel(c)}`} size={320} />
              <a href={whatsappLink(announcement(c))} target="_blank" rel="noopener noreferrer" className="btn btn-sm bg-emerald-600 text-[#fff] hover:bg-emerald-500">💬 WhatsApp'ta duyur</a>
            </div>
          ))}
        </div>
      )}
      {list.length === 0 ? (
        <p className="text-sm text-white/50">Bu dönemde doğum günü veya ofis yıldönümü yok.</p>
      ) : (
        <ul className="space-y-2">
          {list.map((c) => (
            <li key={c.consultantId + c.kind} className={`flex items-center gap-3 rounded-lg px-3 py-2 ${c.daysUntil === 0 ? "bg-gold-500/15" : "bg-white/5"}`}>
              <Avatar name={c.name} url={c.photoUrl} size={36} />
              <div className="min-w-0 flex-1">
                <div className="truncate font-semibold">{c.kind === "birthday" ? "🎂" : "🎉"} {c.name}</div>
                <div className="text-xs text-white/50">{celebrationLabel(c)} · {dateTr(c.date).replace(/ \d{4}$/, "")}{c.group === "ekip" ? ` · Ofis ekibi${c.title ? ` (${c.title})` : ""}` : ""}</div>
              </div>
              <span className={`badge ${c.daysUntil === 0 ? "bg-gold-500 text-[#050c1f]" : "bg-white/10"}`}>{whenLabel(c.daysUntil)}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
