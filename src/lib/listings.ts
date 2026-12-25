import type { ListingActivity } from "./types";

/** İlan faaliyet türleri (rapor bu kataloğa göre gruplanır) */
export interface ActivityKind {
  id: string;
  icon: string;
  label: string;
  group: "marketing" | "interest" | "portal" | "notes" | "other";
  /** Varsa adet sorulur (ör. kaç kişiye gösterildi) */
  qty?: string;
  /** Varsa tutar sorulur (teklif, yeni fiyat) */
  amount?: string;
}

export const ACTIVITY_KINDS: ActivityKind[] = [
  { id: "photo", icon: "📸", label: "Fotoğraf çekimi", group: "marketing" },
  { id: "video", icon: "🎬", label: "Video / drone çekimi", group: "marketing" },
  { id: "publish", icon: "🌐", label: "İlan yayına alındı / güncellendi", group: "marketing" },
  { id: "boost", icon: "⭐", label: "Portalda öne çıkarma", group: "marketing" },
  { id: "social", icon: "📱", label: "Sosyal medya paylaşımı", group: "marketing" },
  { id: "ad", icon: "📣", label: "Reklam kampanyası (Meta vb.)", group: "marketing" },
  { id: "network", icon: "🤝", label: "Ofis / danışman ağına sunum", group: "marketing" },
  { id: "sign", icon: "🪧", label: "Tabela asıldı", group: "marketing" },
  { id: "brochure", icon: "📄", label: "Broşür / el ilanı", group: "marketing" },
  { id: "showing", icon: "🏠", label: "Yer gösterme", group: "interest", qty: "Kaç kişi / aile" },
  { id: "openhouse", icon: "🚪", label: "Açık ev", group: "interest", qty: "Ziyaretçi sayısı" },
  { id: "call", icon: "📞", label: "Gelen arama", group: "interest", qty: "Arama sayısı" },
  { id: "whatsapp", icon: "🟢", label: "WhatsApp mesajı", group: "interest", qty: "Mesaj sayısı" },
  { id: "message", icon: "💬", label: "Portal mesajı / e-posta", group: "interest", qty: "Mesaj sayısı" },
  { id: "offer", icon: "💰", label: "Teklif", group: "interest", amount: "Teklif tutarı (TL)" },
  { id: "views", icon: "👁️", label: "Portal görüntülenme", group: "portal", qty: "Görüntülenme sayısı" },
  { id: "favorites", icon: "❤️", label: "Portal favoriye ekleme", group: "portal", qty: "Favori sayısı" },
  { id: "feedback", icon: "🗣️", label: "Müşteri geri bildirimi", group: "notes" },
  { id: "marketing_note", icon: "📊", label: "Pazarlama ve gelen talepler", group: "notes" },
  { id: "ad_note", icon: "📈", label: "Reklam kampanyası sonuçları", group: "notes" },
  { id: "price", icon: "🏷️", label: "Fiyat güncellemesi", group: "other", amount: "Yeni fiyat (TL)" },
  { id: "note", icon: "📝", label: "Not / diğer", group: "other" },
];

/** Haftalık güncellemedeki portal tablosunun satırları (örnek rapordaki sırayla) */
export const PLATFORMS: { id: string; label: string; refLabel: string; counters: boolean }[] = [
  { id: "remax", label: "RE/MAX portföy", refLabel: "Portföy no", counters: true },
  { id: "sahibinden", label: "sahibinden.com", refLabel: "İlan no", counters: true },
  { id: "hepsiemlak", label: "Hepsi Emlak", refLabel: "İlan no", counters: true },
  { id: "emlakjet", label: "Emlak Jet", refLabel: "İlan no", counters: true },
  { id: "meta", label: "Meta reklamı", refLabel: "Kampanya", counters: true },
  { id: "instagram", label: "Instagram", refLabel: "Hesap / bağlantı", counters: true },
  { id: "facebook", label: "Facebook", refLabel: "Hesap / bağlantı", counters: true },
  { id: "whatsapp", label: "WhatsApp", refLabel: "Durum", counters: true },
  { id: "callcenter", label: "Ofis Çağrı Merkezi", refLabel: "Durum", counters: true },
];
export const platformLabel = (id: string) => PLATFORMS.find((p) => p.id === id)?.label ?? id;

/** Haftalık güncellemede çoklu seçilebilen pazarlama işleri */
export const MARKETING_TASKS = ["photo", "video", "publish", "boost", "social", "ad", "network", "sign", "brochure"] as const;
/** Haftalık güncellemede sayı ile girilen ilgi kalemleri */
export const COUNTERS = ["call", "whatsapp", "message", "showing", "openhouse"] as const;
/** Haftalık güncellemedeki serbest metin alanları */
export const NOTE_FIELDS: { kind: string; label: string; hint: string }[] = [
  { kind: "feedback", label: "Müşteri geri bildirimleri / teklifler", hint: "Ör. Gösterim yapılan aile fiyatı yüksek buldu; 700.000 TL sözlü teklif geldi." },
  { kind: "marketing_note", label: "Pazarlama ve gelen talepler", hint: "Ör. Bu dönem 23 WhatsApp mesajı geldi; ciddi alıcı geri dönüşü henüz yok." },
  { kind: "ad_note", label: "Reklam kampanyası (Meta vb.) sonuçları", hint: "Ör. 15.298 görüntüleme, 9.134 erişim, 51 konuşma; 1.553 TL harcama." },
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
    whatsapp: sum("whatsapp"),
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
