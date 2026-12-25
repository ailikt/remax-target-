/**
 * İlan linkinden bilgi çekme (yalnızca bilinen emlak portalları; SSRF'e karşı alan adı listesi).
 * Sayfadaki herkese açık bilgiler okunur: başlık, fiyat, satılık/kiralık, bölge, ilan / portföy no.
 */
export const LINK_HOSTS: { host: RegExp; platform: string; label: string }[] = [
  { host: /(^|\.)remax\.com\.tr$/, platform: "remax", label: "RE/MAX" },
  { host: /(^|\.)sahibinden\.com$/, platform: "sahibinden", label: "sahibinden.com" },
  { host: /(^|\.)hepsiemlak\.com$/, platform: "hepsiemlak", label: "Hepsi Emlak" },
  { host: /(^|\.)emlakjet\.com$/, platform: "emlakjet", label: "Emlak Jet" },
];

export interface LinkInfo {
  url: string;
  platform: string;
  title: string | null;
  price: number | null;
  kind: "sale" | "rent" | null;
  district: string | null;
  portfolio_no: string | null;
  /** Portaldaki ilan no (platform tablosundaki "İlan bağlantısı") */
  ref: string | null;
}

export function checkUrl(raw: string): { url: URL; platform: string } {
  let url: URL;
  try { url = new URL(raw.trim()); } catch { throw new Error("Geçerli bir ilan linki yapıştırın (https://… ile başlayan)."); }
  if (url.protocol !== "https:" && url.protocol !== "http:") throw new Error("Geçerli bir ilan linki yapıştırın.");
  url.protocol = "https:";
  const h = LINK_HOSTS.find((x) => x.host.test(url.hostname.toLowerCase()));
  if (!h || url.port) throw new Error(`Bu site desteklenmiyor. Desteklenenler: ${LINK_HOSTS.map((x) => x.label).join(", ")}.`);
  return { url, platform: h.platform };
}

const decode = (s: string) => s
  .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(Number(d)))
  .replace(/&#x([0-9a-f]+);/gi, (_, d) => String.fromCodePoint(parseInt(d, 16)))
  .replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&")
  .replace(/\s+/g, " ").trim();

function meta(html: string, key: string) {
  const re = new RegExp(`<meta[^>]+(?:property|name)=["']${key}["'][^>]*>`, "i");
  const tag = html.match(re)?.[0];
  const c = tag?.match(/content=["']([^"']*)["']/i)?.[1];
  return c ? decode(c) : null;
}

function parsePrice(v: unknown): number | null {
  if (typeof v === "number") return v > 0 ? Math.round(v) : null;
  if (typeof v !== "string") return null;
  const t = v.replace(/\s/g, "");
  // 8.500.000 / 8.500.000,00 / 8500000.00
  const m = t.match(/\d{1,3}(?:\.\d{3})+(?:,\d+)?|\d+(?:[.,]\d{1,2})?/);
  if (!m) return null;
  const s = m[0];
  const n = /\.\d{3}/.test(s) ? Number(s.replace(/\./g, "").replace(",", ".")) : Number(s.replace(",", "."));
  return Number.isFinite(n) && n >= 1000 ? Math.round(n) : null;
}

/** JSON-LD içindeki tüm nesneleri düz liste olarak verir */
function jsonLd(html: string): Record<string, unknown>[] {
  const out: Record<string, unknown>[] = [];
  const walk = (x: unknown) => {
    if (Array.isArray(x)) x.forEach(walk);
    else if (x && typeof x === "object") { out.push(x as Record<string, unknown>); for (const v of Object.values(x)) if (v && typeof v === "object") walk(v); }
  };
  for (const m of html.matchAll(/<script[^>]+application\/ld\+json[^>]*>([\s\S]*?)<\/script>/gi)) {
    try { walk(JSON.parse(m[1].trim())); } catch { /* bozuk JSON-LD yok sayılır */ }
  }
  return out;
}

const clean = (t: string | null) => t?.replace(/\s*[|–-]\s*(sahibinden\.com|hepsiemlak|emlakjet|remax[^|–-]*|RE\/MAX[^|–-]*)\s*$/i, "").trim() || null;

export function parseListingHtml(html: string, rawUrl: string): LinkInfo {
  const { url, platform } = checkUrl(rawUrl);
  const ld = jsonLd(html);
  const ldName = ld.map((o) => o.name).find((x): x is string => typeof x === "string" && x.length > 5) ?? null;
  const ldPrice = ld.map((o) => o.price ?? (o.offers as Record<string, unknown> | undefined)?.price).map(parsePrice).find((x) => x != null) ?? null;
  const addr = ld.map((o) => o.address).find((a): a is Record<string, string> => !!a && typeof a === "object");
  const ldDistrict = addr ? [addr.addressLocality, addr.addressRegion].filter((x) => typeof x === "string" && x).join(", ") || null : null;

  const ogTitle = meta(html, "og:title");
  const titleTag = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1];
  const title = clean(ogTitle ?? ldName ?? (titleTag ? decode(titleTag) : null));
  const desc = meta(html, "og:description") ?? meta(html, "description") ?? "";

  const metaPrice = parsePrice(meta(html, "product:price:amount") ?? meta(html, "og:price:amount"));
  const textPrice = (() => {
    const m = `${title ?? ""} ${desc}`.match(/(\d{1,3}(?:\.\d{3})+(?:,\d+)?)\s*(?:TL|₺)/i) ?? html.match(/(\d{1,3}(?:\.\d{3})+(?:,\d+)?)\s*(?:TL|₺)/i);
    return m ? parsePrice(m[1]) : null;
  })();

  const hay = `${url.pathname} ${title ?? ""} ${desc}`.toLocaleLowerCase("tr");
  const kind = /kiral[ıi]k|kiralik/.test(hay) ? "rent" : /sat[ıi]l[ıi]k|satilik/.test(hay) ? "sale" : null;

  const path = url.pathname;
  const ref =
    platform === "hepsiemlak" ? path.match(/(\d{4,}-\d+)\/?$/)?.[1] ?? null :
    platform === "emlakjet" ? path.match(/(\d{6,})\/?$/)?.[1] ?? null :
    platform === "sahibinden" ? path.match(/(\d{9,})/)?.[1] ?? null :
    null;
  const portfolio_no = (path.match(/\b(P\d{7,9})\b/i)?.[1] ?? (platform === "remax" ? html.match(/\b(P\d{8})\b/)?.[1] : null))?.toUpperCase() ?? null;

  // Bölge: JSON-LD adresi; yoksa sayfadaki açık kırıntı (breadcrumb) / başlıktaki "İzmir / Karşıyaka / Bostanlı"
  const crumbs = ld.filter((o) => o["@type"] === "BreadcrumbList").flatMap((o) => (o.itemListElement as Record<string, unknown>[] | undefined) ?? [])
    .map((e) => (typeof e.name === "string" ? e.name : typeof (e.item as Record<string, unknown>)?.name === "string" ? (e.item as Record<string, string>).name : null))
    .filter((x): x is string => !!x && !/emlak|konut|sat[ıi]l[ıi]k|kiral[ıi]k|ana ?sayfa|daire|arsa|i̇lan/i.test(x));
  const district = ldDistrict ?? (crumbs.length ? crumbs.slice(-3).join(", ") : null);

  return { url: url.toString(), platform, title: title?.slice(0, 140) ?? null, price: ldPrice ?? metaPrice ?? textPrice, kind, district, portfolio_no: platform === "remax" ? portfolio_no ?? null : portfolio_no, ref: platform === "remax" ? portfolio_no : ref };
}

export async function fetchListingLink(raw: string): Promise<LinkInfo> {
  let { url } = checkUrl(raw);
  let res: Response | null = null;
  for (let hop = 0; hop < 4; hop++) {
    res = await fetch(url, {
      redirect: "manual", signal: AbortSignal.timeout(9000), cache: "no-store",
      headers: { "user-agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126 Safari/537.36", "accept-language": "tr-TR,tr;q=0.9", accept: "text/html" },
    }).catch(() => null);
    if (!res) throw new Error("İlan sayfasına ulaşılamadı. Linki kontrol edin ya da bilgileri elle girin.");
    if (res.status >= 300 && res.status < 400 && res.headers.get("location")) {
      url = checkUrl(new URL(res.headers.get("location")!, url).toString()).url; // yönlendirme de yalnızca izinli sitelere
      continue;
    }
    break;
  }
  if (!res || !res.ok) throw new Error(res?.status === 403 || res?.status === 429
    ? "Bu site otomatik okumaya izin vermedi (sahibinden.com sık yapar). RE/MAX, Hepsi Emlak veya Emlak Jet linkini deneyin ya da bilgileri elle girin."
    : "İlan sayfası açılamadı. Linki kontrol edin.");
  const len = Number(res.headers.get("content-length") ?? 0);
  if (len > 4_000_000) throw new Error("İlan sayfası okunamadı (çok büyük).");
  const html = (await res.text()).slice(0, 4_000_000);
  const info = parseListingHtml(html, url.toString());
  if (!info.title || /just a moment|access denied|robot|captcha|güvenlik/i.test(info.title)) throw new Error("Bu site otomatik okumaya izin vermedi. Başka bir portalın linkini deneyin ya da bilgileri elle girin.");
  return info;
}
