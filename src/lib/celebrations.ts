import type { Consultant } from "./types";
import { daysBetween } from "./engine/engine";

export interface Celebration {
  consultantId: string;
  name: string;
  photoUrl: string | null;
  kind: "birthday" | "anniversary";
  date: string; // bu yılki (veya önümüzdeki) kutlama günü, YYYY-MM-DD
  daysUntil: number; // 0 = bugün
  years: number | null; // ofis yıldönümünde kaçıncı yıl
}

const isLeap = (y: number) => (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;

function nextOccurrence(md: string, today: string): string {
  const y = +today.slice(0, 4);
  const fix = (yr: number) => (md === "02-29" && !isLeap(yr) ? "02-28" : md);
  const thisYear = `${y}-${fix(y)}`;
  return thisYear >= today ? thisYear : `${y + 1}-${fix(y + 1)}`;
}

/** Önümüzdeki `days` gün içindeki doğum günleri ve ofis yıldönümleri (bugün dahil). Yaş gösterilmez. */
export function upcomingCelebrations(consultants: Consultant[], today: string, days = 7): Celebration[] {
  const out: Celebration[] = [];
  for (const c of consultants) {
    if (c.birth_date && /^\d{4}-\d{2}-\d{2}$/.test(c.birth_date)) {
      const d = nextOccurrence(c.birth_date.slice(5), today);
      const n = daysBetween(today, d);
      if (n <= days) out.push({ consultantId: c.id, name: c.full_name, photoUrl: c.photo_url, kind: "birthday", date: d, daysUntil: n, years: null });
    }
    if (c.join_date && /^\d{4}-\d{2}-\d{2}$/.test(c.join_date) && c.join_date < today) {
      const d = nextOccurrence(c.join_date.slice(5), today);
      const years = +d.slice(0, 4) - +c.join_date.slice(0, 4);
      const n = daysBetween(today, d);
      if (years >= 1 && n <= days) out.push({ consultantId: c.id, name: c.full_name, photoUrl: c.photo_url, kind: "anniversary", date: d, daysUntil: n, years });
    }
  }
  return out.sort((a, b) => a.daysUntil - b.daysUntil || a.name.localeCompare(b.name, "tr"));
}

export const celebrationLabel = (c: Celebration) =>
  c.kind === "birthday" ? "Doğum günü" : `Ofisimizde ${c.years}. yıl`;
export const whenLabel = (n: number) => (n === 0 ? "Bugün" : n === 1 ? "Yarın" : `${n} gün sonra`);
