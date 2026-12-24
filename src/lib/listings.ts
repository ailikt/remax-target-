import type { ListingActivity } from "./types";

/** İlan faaliyet türleri (rapor bu kataloğa göre gruplanır) */
export interface ActivityKind {
  id: string;
  icon: string;
  label: string;
  group: "marketing" | "interest" | "portal" | "other";
  /** Varsa adet sorulur (ör. kaç kişiye gösterildi) */
  qty?: string;
  /** Varsa tutar sorulur (teklif, yeni fiyat) */
  amount?: string;
}

export const ACTIVITY_KINDS: ActivityKind[] = [
  { id: "photo", icon: "📸", label: "Fotoğraf / video çekimi", group: "marketing" },
  { id: "publish", icon: "🌐", label: "İlan yayına alındı", group: "marketing" },
  { id: "boost", icon: "⭐", label: "Portalda öne çıkarma", group: "marketing" },
  { id: "social", icon: "📱", label: "Sosyal medya paylaşımı", group: "marketing" },
  { id: "network", icon: "🤝", label: "Ofis / danışman ağına sunum", group: "marketing" },
  { id: "showing", icon: "🏠", label: "Yer gösterme", group: "interest", qty: "Kaç kişi / aile" },
  { id: "openhouse", icon: "🚪", label: "Açık ev", group: "interest", qty: "Ziyaretçi sayısı" },
  { id: "call", icon: "📞", label: "Gelen arama", group: "interest", qty: "Arama sayısı" },
  { id: "message", icon: "💬", label: "Mesaj / e-posta", group: "interest", qty: "Mesaj sayısı" },
  { id: "offer", icon: "💰", label: "Teklif", group: "interest", amount: "Teklif tutarı (TL)" },
  { id: "views", icon: "👁️", label: "Portal görüntülenme", group: "portal", qty: "Görüntülenme sayısı" },
  { id: "favorites", icon: "❤️", label: "Portal favoriye ekleme", group: "portal", qty: "Favori sayısı" },
  { id: "price", icon: "🏷️", label: "Fiyat güncellemesi", group: "other", amount: "Yeni fiyat (TL)" },
  { id: "note", icon: "📝", label: "Not / diğer", group: "other" },
];
export const kindOf = (id: string) => ACTIVITY_KINDS.find((k) => k.id === id) ?? { id, icon: "•", label: id, group: "other" as const };

export const OFFER_STATUS: Record<string, string> = { pending: "Değerlendiriliyor", countered: "Karşı teklif verildi", rejected: "Kabul edilmedi", accepted: "Kabul edildi" };

/** Rapor özeti: dönemdeki faaliyetlerin toplamları */
export function summarize(acts: ListingActivity[]) {
  const sum = (kind: string) => acts.filter((a) => a.kind === kind).reduce((s, a) => s + (a.quantity ?? 1), 0);
  return {
    views: sum("views"),
    favorites: sum("favorites"),
    calls: sum("call"),
    messages: sum("message"),
    showings: sum("showing") + sum("openhouse"),
    offers: acts.filter((a) => a.kind === "offer").length,
    marketing: acts.filter((a) => kindOf(a.kind).group === "marketing").length,
  };
}

export function addDays(iso: string, n: number) {
  const d = new Date(iso + "T00:00:00Z");
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

/** 0532 123 45 67 → 905321234567 (wa.me biçimi); geçersizse null */
export function waNumber(phone: string | null | undefined) {
  let d = (phone ?? "").replace(/\D/g, "");
  if (d.startsWith("0")) d = d.slice(1);
  if (d.length === 10) d = "90" + d;
  return d.length >= 11 ? d : null;
}
