import type { Dataset } from "./types";
import { daysBetween } from "./engine/engine";

/** Kutlanabilecek kişi: yarışmadaki danışman veya ofis ekibi üyesi */
export interface CelebrationPerson {
  id: string;
  full_name: string;
  photo_url: string | null;
  birth_date?: string | null;
  join_date?: string | null;
  group?: "danisman" | "ekip";
  title?: string | null;
}

/** Danışmanlar + ofis ekibi */
export const celebrationPeople = (ds: Pick<Dataset, "consultants" | "office">): CelebrationPerson[] => [
  ...ds.consultants.map((c) => ({ ...c, group: "danisman" as const })),
  ...(ds.office ?? []).map((m) => ({ ...m, group: "ekip" as const })),
];

export interface Celebration {
  group: "danisman" | "ekip";
  title: string | null;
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
export function upcomingCelebrations(consultants: CelebrationPerson[], today: string, days = 7): Celebration[] {
  const out: Celebration[] = [];
  for (const c of consultants) {
    if (c.birth_date && /^\d{4}-\d{2}-\d{2}$/.test(c.birth_date)) {
      const d = nextOccurrence(c.birth_date.slice(5), today);
      const n = daysBetween(today, d);
      if (n <= days) out.push({ group: c.group ?? "danisman", title: c.title ?? null, consultantId: c.id, name: c.full_name, photoUrl: c.photo_url, kind: "birthday", date: d, daysUntil: n, years: null });
    }
    if (c.join_date && /^\d{4}-\d{2}-\d{2}$/.test(c.join_date) && c.join_date < today) {
      const d = nextOccurrence(c.join_date.slice(5), today);
      const years = +d.slice(0, 4) - +c.join_date.slice(0, 4);
      const n = daysBetween(today, d);
      if (years >= 1 && n <= days) out.push({ group: c.group ?? "danisman", title: c.title ?? null, consultantId: c.id, name: c.full_name, photoUrl: c.photo_url, kind: "anniversary", date: d, daysUntil: n, years });
    }
  }
  return out.sort((a, b) => a.daysUntil - b.daysUntil || a.name.localeCompare(b.name, "tr"));
}

/** Kutlama kartı görselinin adresi */
export const cardUrl = (c: Pick<Celebration, "consultantId" | "kind">, key?: string) =>
  `/api/kutlama/${c.consultantId}?tur=${c.kind === "birthday" ? "dogum" : "yildonumu"}${key ? `&key=${encodeURIComponent(key)}` : ""}`;
export const cardFileName = (c: Pick<Celebration, "name" | "kind">) =>
  `${c.kind === "birthday" ? "dogum-gunu" : "yildonumu"}-${c.name.toLocaleLowerCase("tr").replace(/ı/g, "i").replace(/ğ/g, "g").replace(/ü/g, "u").replace(/ş/g, "s").replace(/ö/g, "o").replace(/ç/g, "c").replace(/[^a-z0-9]+/g, "-")}.png`;

export const celebrationLabel = (c: Celebration) =>
  c.kind === "birthday" ? "Doğum günü" : `Ofisimizde ${c.years}. yıl`;
export const whenLabel = (n: number) => (n === 0 ? "Bugün" : n === 1 ? "Yarın" : `${n} gün sonra`);

/** Deterministik seçim: aynı kişi + aynı yıl için hep aynı mesaj */
function pick<T>(arr: T[], seed: string): T {
  let h = 0;
  for (const ch of seed) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return arr[h % arr.length];
}

/** Kartta ve panelde görünen kutlama metni */
export function celebrationMessage(kind: "birthday" | "anniversary", years: number | null, seed: string): string {
  if (kind === "birthday") {
    return pick([
      "Yeni yaşında sağlık, mutluluk ve bol satışlı günler dileriz!",
      "Nice mutlu, huzurlu ve başarılarla dolu yıllara!",
      "Enerjin ve gülüşün ofisimizin en değerli portföyü. İyi ki varsın!",
      "Yeni yaşın tüm hedeflerine ulaştığın bir yıl olsun!",
    ], seed);
  }
  const n = years ?? 1;
  if (n === 1) return "İlk yılını birlikte tamamladık! Nice başarılı yıllara, hep birlikte.";
  if (n % 5 === 0) return `${n} yıllık emeğin, bağlılığın ve başarıların için teşekkür ederiz. Seninle gurur duyuyoruz!`;
  return pick([
    `RE/MAX Target ailesinde ${n}. yılın kutlu olsun! Birlikte nice zirvelere.`,
    `${n} yıldır bu ailenin değerli bir parçasısın. İyi ki bizimlesin!`,
    `${n}. yılında da hedeflerin büyük, başarıların daim olsun!`,
  ], seed);
}

/** Ofis WhatsApp grubuna gönderilecek hazır mesaj */
export function announcement(c: Pick<Celebration, "name" | "kind" | "years">) {
  const first = c.name.split(" ")[0];
  return c.kind === "birthday"
    ? `🎂 Bugün doğum günü: ${c.name}!\nİyi ki doğdun ${first}, nice mutlu yıllara! 🎉\n— RE/MAX Target İzmir ailesi`
    : `🎉 ${c.name} bugün ofisimizde ${c.years}. yılını dolduruyor!\nTebrikler ${first}, birlikte nice yıllara! 🙌\n— RE/MAX Target İzmir ailesi`;
}
export const whatsappLink = (text: string) => `https://wa.me/?text=${encodeURIComponent(text)}`;
