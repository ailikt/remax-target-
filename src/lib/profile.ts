import type { Consultant } from "./types";

export const PROFILE_SKIP_COOKIE = "tl_profil_sonra";

/** Türkiye cep telefonu → "0532 123 45 67"; geçersizse null */
export function normalizePhone(raw: string): string | null {
  let d = raw.replace(/\D/g, "");
  if (d.startsWith("90") && d.length === 12) d = d.slice(2);
  if (d.startsWith("0") && d.length === 11) d = d.slice(1);
  if (d.length !== 10 || !d.startsWith("5")) return null;
  return `0${d.slice(0, 3)} ${d.slice(3, 6)} ${d.slice(6, 8)} ${d.slice(8)}`;
}

/** Profilde eksik kalan alanlar (boşsa profil tamam) */
export function missingProfileFields(c: Pick<Consultant, "photo_url" | "birth_date" | "email" | "phone"> | null | undefined): string[] {
  if (!c) return [];
  const m: string[] = [];
  if (!c.photo_url) m.push("Fotoğraf");
  if (!c.birth_date) m.push("Doğum günü");
  if (!c.email) m.push("E-posta");
  if (!c.phone) m.push("Telefon");
  return m;
}
