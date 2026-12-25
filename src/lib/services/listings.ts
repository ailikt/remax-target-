import { randomBytes } from "node:crypto";
import { getStore } from "../data";
import { todayIso } from "../config";
import type { SessionUser } from "../auth/session";
import type { Listing, ListingActivity, ListingReport, ListingStat } from "../types";
import { fetchListingLink, type LinkInfo } from "./listingLink";
import { ACTIVITY_KINDS, COUNTERS, MARKETING_TASKS, NOTE_FIELDS, PLATFORMS, addDays } from "../listings";
import { normalizePhone } from "../profile";
import { audit } from "./audit";

const fail = (m: string): never => { throw new Error(m); };
const now = () => new Date().toISOString();
const REPORT_DAYS = 60;

/** Görme: danışman yalnızca kendi ilanını; yönetici ve broker hepsini */
export function canView(u: SessionUser, l: Pick<Listing, "consultant_id">) {
  return u.role === "admin" || u.role === "viewer" || (u.role === "consultant" && u.consultant_id === l.consultant_id);
}
/** Değiştirme: ilanın danışmanı veya yönetici (broker/izleyici salt okunur) */
export function canEdit(u: SessionUser, l: Pick<Listing, "consultant_id">) {
  return u.role === "admin" || (u.role === "consultant" && u.consultant_id === l.consultant_id);
}

export async function listListings(u: SessionUser) {
  const s = getStore();
  if (u.role === "consultant") return u.consultant_id ? s.list("listings", { consultant_id: u.consultant_id }) : [];
  if (u.role === "admin" || u.role === "viewer") return s.list("listings");
  return [];
}

export async function loadListing(u: SessionUser, id: string) {
  const s = getStore();
  const l = await s.get("listings", id);
  if (!l || !canView(u, l)) return null;
  const [acts, reports, stats, siblings] = await Promise.all([
    s.list("listing_activities", { listing_id: id }), s.list("listing_reports", { listing_id: id }),
    s.list("listing_stats", { listing_id: id }).catch(() => [] as ListingStat[]), s.list("listings", { consultant_id: l.consultant_id }),
  ]);
  acts.sort((a, b) => (a.activity_date === b.activity_date ? (a.created_at < b.created_at ? 1 : -1) : a.activity_date < b.activity_date ? 1 : -1));
  reports.sort((a, b) => (a.created_at < b.created_at ? 1 : -1));
  return { listing: l, activities: acts, reports, stats, siblings: siblings.filter((x) => x.id !== id) };
}

async function editable(u: SessionUser, id: string) {
  const l = await getStore().get("listings", id);
  if (!l || !canEdit(u, l)) fail("Bu ilan üzerinde değişiklik yetkiniz yok");
  return l!;
}

const money = (v: FormDataEntryValue | null) => {
  const t = String(v ?? "").replace(/\s|TL|₺/gi, "").replace(/\./g, "").replace(",", ".");
  if (!t) return null;
  const n = Number(t);
  return Number.isFinite(n) && n >= 0 ? n : fail("Tutar geçersiz");
};
const date = (v: FormDataEntryValue | null) => {
  const t = String(v ?? "").trim();
  return !t ? null : /^\d{4}-\d{2}-\d{2}$/.test(t) ? t : fail("Tarih geçersiz");
};
const text = (v: FormDataEntryValue | null, max = 200) => String(v ?? "").trim().slice(0, max) || null;

export async function saveListing(u: SessionUser, fd: FormData) {
  const s = getStore();
  const id = text(fd.get("id"), 60);
  const title = text(fd.get("title"), 140) ?? fail("İlan başlığı zorunlu");
  const rawPhone = text(fd.get("owner_phone"), 40);
  const owner_phone = rawPhone ? normalizePhone(rawPhone) ?? fail("Mal sahibinin telefonu geçersiz (ör. 0532 123 45 67)") : null;
  const data = {
    title: title!,
    portfolio_no: text(fd.get("portfolio_no"), 40),
    kind: fd.get("kind") === "rent" ? "rent" as const : "sale" as const,
    district: text(fd.get("district"), 120),
    price: money(fd.get("price")),
    owner_name: text(fd.get("owner_name"), 120),
    owner_phone,
    auth_start: date(fd.get("auth_start")),
    auth_end: date(fd.get("auth_end")),
    status: (["active", "closed", "passive"].includes(String(fd.get("status"))) ? String(fd.get("status")) : "active") as Listing["status"],
    updated_at: now(),
  };
  if (id) {
    const before = await editable(u, id);
    const after = await s.update("listings", id, data);
    await audit(u, "listing.update", "listing", id, before, after, null);
    return after;
  }
  let consultant_id = u.consultant_id;
  if (u.role === "admin") consultant_id = text(fd.get("consultant_id"), 60) ?? fail("Danışman seçin");
  if (u.role !== "admin" && u.role !== "consultant") fail("İlan ekleme yetkiniz yok");
  if (!consultant_id) fail("Danışman hesabı bulunamadı");
  const row: Listing = { id: crypto.randomUUID(), consultant_id: consultant_id!, created_at: now(), ...data };
  await s.insert("listings", [row]);
  await audit(u, "listing.create", "listing", row.id, null, row, null);
  return row;
}

export async function deleteListing(u: SessionUser, id: string) {
  const before = await editable(u, id);
  const s = getStore();
  for (const a of await s.list("listing_activities", { listing_id: id })) await s.remove("listing_activities", a.id);
  for (const r of await s.list("listing_reports", { listing_id: id })) await s.remove("listing_reports", r.id);
  await s.remove("listings", id);
  await audit(u, "listing.delete", "listing", id, before, null, null);
}

export async function addActivity(u: SessionUser, fd: FormData) {
  const listingId = text(fd.get("listing_id"), 60) ?? fail("İlan bulunamadı");
  await editable(u, listingId!);
  const kind = ACTIVITY_KINDS.find((k) => k.id === fd.get("kind")) ?? fail("Faaliyet türü seçin");
  const activity_date = date(fd.get("activity_date")) ?? todayIso();
  if (activity_date! > addDays(todayIso(), 1)) fail("Gelecek tarihli faaliyet girilemez");
  const qRaw = String(fd.get("quantity") ?? "").trim();
  const quantity = kind!.qty ? (qRaw ? Number(qRaw) : 1) : null;
  if (quantity !== null && (!Number.isFinite(quantity) || quantity < 0 || quantity > 1_000_000)) fail("Adet geçersiz");
  const amount = kind!.amount ? money(fd.get("amount")) : null;
  if (kind!.amount && amount === null) fail(`${kind!.amount} zorunlu`);
  const os = String(fd.get("offer_status") ?? "");
  const row: ListingActivity = {
    id: crypto.randomUUID(), listing_id: listingId!, kind: kind!.id, activity_date: activity_date!, quantity, amount,
    offer_status: kind!.id === "offer" ? ((["pending", "rejected", "countered", "accepted"].includes(os) ? os : "pending") as ListingActivity["offer_status"]) : null,
    note: text(fd.get("note"), 500), created_by: u.id, created_at: now(),
  };
  await getStore().insert("listing_activities", [row]);
  if (kind!.id === "price" && amount) await getStore().update("listings", listingId!, { price: amount, updated_at: now() });
  return row;
}

export async function deleteActivity(u: SessionUser, id: string) {
  const s = getStore();
  const a = await s.get("listing_activities", id);
  if (!a) return;
  await editable(u, a.listing_id);
  await s.remove("listing_activities", id);
}

export async function createReport(u: SessionUser, fd: FormData) {
  const listingId = text(fd.get("listing_id"), 60) ?? fail("İlan bulunamadı");
  await editable(u, listingId!);
  const period_end = date(fd.get("period_end")) ?? todayIso();
  const period_start = date(fd.get("period_start")) ?? addDays(period_end!, -6);
  if (period_start! > period_end!) fail("Başlangıç tarihi bitişten sonra olamaz");
  // Aynı mal sahibinin diğer ilanları da aynı rapora eklenebilir (yalnızca aynı danışmanın ilanları)
  const main = (await getStore().get("listings", listingId!))!;
  const extra = [];
  for (const x of fd.getAll("listing_ids").map(String)) {
    if (x === listingId) continue;
    const o = await getStore().get("listings", x);
    if (o && o.consultant_id === main.consultant_id && canEdit(u, o)) extra.push(o.id);
  }
  const row: ListingReport = {
    id: crypto.randomUUID(), listing_id: listingId!, ...(extra.length ? { listing_ids: [listingId!, ...extra] } : {}), token: randomBytes(18).toString("base64url"),
    period_start: period_start!, period_end: period_end!,
    summary_note: text(fd.get("summary_note"), 1500), next_plan: text(fd.get("next_plan"), 1500),
    expires_at: new Date(Date.now() + REPORT_DAYS * 86400000).toISOString(), view_count: 0, last_viewed_at: null,
    created_by: u.id, created_at: now(),
  };
  await getStore().insert("listing_reports", [row]);
  await audit(u, "listing.report", "listing", listingId!, null, { report: row.id, period_start, period_end }, null);
  return row;
}

export async function revokeReport(u: SessionUser, id: string) {
  const s = getStore();
  const r = await s.get("listing_reports", id);
  if (!r) return;
  await editable(u, r.listing_id);
  await s.update("listing_reports", id, { expires_at: new Date(Date.now() - 1000).toISOString() });
}

/** Bir ilanın, tarih itibarıyla platform başına son ve bir önceki sayaçları */
export function statsAt(stats: ListingStat[], asOf: string) {
  const dates = [...new Set(stats.filter((x) => x.as_of <= asOf).map((x) => x.as_of))].sort();
  const cur = dates.at(-1) ?? null;
  const prev = dates.at(-2) ?? null;
  const rows = PLATFORMS.map((p) => {
    // Her platform için o güne kadarki en son kayıt (bazı platformlar her hafta güncellenmeyebilir)
    const hist = stats.filter((x) => x.platform === p.id && x.as_of <= asOf).sort((a, b) => (a.as_of < b.as_of ? -1 : 1));
    const last = hist.at(-1) ?? null;
    const before = last ? [...hist].reverse().find((x) => x.as_of < last.as_of) ?? null : null;
    const fresh = !!last && last.as_of === cur;
    return { platform: p, cur: last, viewsDiff: fresh && last?.views != null && before?.views != null ? last.views - before.views : null };
  });
  return { curDate: cur, prevDate: prev, rows };
}

/** Mal sahibinin açtığı rapor (giriş gerektirmez; yalnızca geçerli bağlantı anahtarıyla) */
export async function publicReport(token: string, opts?: { countView?: boolean }) {
  if (!/^[A-Za-z0-9_-]{20,40}$/.test(token)) return null;
  const s = getStore();
  const [r] = await s.list("listing_reports", { token });
  if (!r || r.expires_at < now()) return null;
  const main = await s.get("listings", r.listing_id);
  if (!main) return null;
  const c = await s.get("consultants", main.consultant_id);
  const ids = (Array.isArray(r.listing_ids) && r.listing_ids.length ? r.listing_ids : [r.listing_id]);
  const items = [];
  for (const id of ids) {
    const l = id === main.id ? main : await s.get("listings", id);
    if (!l || l.consultant_id !== main.consultant_id) continue;
    const all = await s.list("listing_activities", { listing_id: l.id });
    const stats = await s.list("listing_stats", { listing_id: l.id }).catch(() => [] as ListingStat[]);
    const activities = all.filter((a) => a.activity_date >= r.period_start && a.activity_date <= r.period_end)
      .sort((a, b) => (a.activity_date === b.activity_date ? (a.created_at < b.created_at ? -1 : 1) : a.activity_date < b.activity_date ? -1 : 1));
    items.push({ listing: l, activities, sinceStart: all.filter((a) => a.activity_date <= r.period_end), stats: statsAt(stats, r.period_end) });
  }
  if (opts?.countView) await s.update("listing_reports", r.id, { view_count: (r.view_count ?? 0) + 1, last_viewed_at: now() }).catch(() => undefined);
  // Geriye dönük uyumluluk: tek ilanlı alanlar
  return { report: r, listing: main, consultant: c, activities: items[0]?.activities ?? [], sinceStart: items[0]?.sinceStart ?? [], items };
}

const int = (v: FormDataEntryValue | null) => {
  const t = String(v ?? "").replace(/[.\s]/g, "").trim();
  if (!t) return null;
  const n = Number(t);
  return Number.isInteger(n) && n >= 0 && n < 1e9 ? n : fail("Sayılar tam sayı olmalı");
};

/**
 * Haftalık toplu güncelleme: portal tablosu + haftanın sayıları + pazarlama işleri + rapor notları tek formda.
 * Aynı tarihte aynı platform tekrar kaydedilirse eskisinin yerine geçer.
 */
export async function saveWeekly(u: SessionUser, fd: FormData) {
  const listingId = text(fd.get("listing_id"), 60) ?? fail("İlan bulunamadı");
  await editable(u, listingId!);
  const s = getStore();
  const as_of = date(fd.get("as_of")) ?? todayIso();
  if (as_of! > addDays(todayIso(), 1)) fail("Gelecek tarih girilemez");
  let statCount = 0, actCount = 0;

  const existing = await s.list("listing_stats", { listing_id: listingId! }).catch(() => [] as ListingStat[]);
  const newStats: ListingStat[] = [];
  for (const p of PLATFORMS) {
    const ref = text(fd.get(`st_${p.id}_ref`), 120);
    const views = int(fd.get(`st_${p.id}_views`));
    const favorites = int(fd.get(`st_${p.id}_fav`));
    const messages = int(fd.get(`st_${p.id}_msg`));
    const note = text(fd.get(`st_${p.id}_note`), 160);
    if (ref === null && views === null && favorites === null && messages === null && note === null) continue;
    for (const old of existing.filter((x) => x.platform === p.id && x.as_of === as_of)) await s.remove("listing_stats", old.id);
    newStats.push({ id: crypto.randomUUID(), listing_id: listingId!, as_of: as_of!, platform: p.id, ref, views, favorites, messages, note, created_by: u.id, created_at: now() });
  }
  if (newStats.length) { await s.insert("listing_stats", newStats); statCount = newStats.length; }

  const acts: ListingActivity[] = [];
  const mk = (kind: string, extra: Partial<ListingActivity> = {}): ListingActivity => ({
    id: crypto.randomUUID(), listing_id: listingId!, kind, activity_date: as_of!, quantity: null, amount: null, offer_status: null, note: null, created_by: u.id, created_at: now(), ...extra,
  });
  for (const k of COUNTERS) {
    const q = int(fd.get(`cnt_${k}`));
    if (q) acts.push(mk(k, { quantity: q, note: text(fd.get(`cnt_${k}_note`), 300) }));
  }
  const offerAmount = money(fd.get("offer_amount"));
  if (offerAmount) {
    const os = String(fd.get("offer_status") ?? "");
    acts.push(mk("offer", { amount: offerAmount, offer_status: (["pending", "rejected", "countered", "accepted"].includes(os) ? os : "pending") as ListingActivity["offer_status"], note: text(fd.get("offer_note"), 300) }));
  }
  const tasks = new Set(fd.getAll("mk").map(String));
  for (const k of MARKETING_TASKS) if (tasks.has(k)) acts.push(mk(k, { note: text(fd.get(`mk_${k}_note`), 300) }));
  for (const n of NOTE_FIELDS) {
    const t = text(fd.get(`txt_${n.kind}`), 2000);
    if (t) acts.push(mk(n.kind, { note: t }));
  }
  if (acts.length) { await s.insert("listing_activities", acts); actCount = acts.length; }
  if (!statCount && !actCount) fail("Kaydedilecek bir bilgi girmediniz");
  return { statCount, actCount };
}

/** Linkten gelen portal bilgisini ilanın platform tablosuna yazar (yalnızca ilan no, sayaçlara dokunmaz) */
async function recordLinkRef(u: SessionUser, listingId: string, info: LinkInfo) {
  const s = getStore();
  const ref = info.ref ?? info.url;
  const today = todayIso();
  const existing = (await s.list("listing_stats", { listing_id: listingId }).catch(() => [] as ListingStat[])).filter((x) => x.platform === info.platform);
  const sameDay = existing.find((x) => x.as_of === today);
  if (sameDay) await s.update("listing_stats", sameDay.id, { ref });
  else {
    const last = existing.sort((a, b) => (a.as_of < b.as_of ? -1 : 1)).at(-1);
    await s.insert("listing_stats", [{ id: crypto.randomUUID(), listing_id: listingId, as_of: today, platform: info.platform, ref, views: last?.views ?? null, favorites: last?.favorites ?? null, messages: last?.messages ?? null, note: last?.note ?? null, created_by: u.id, created_at: now() }]);
  }
}

/** İlan linkinden yeni ilan: başlık, fiyat, tür, bölge, portföy no otomatik; mal sahibi bilgileri formdan */
export async function addListingFromLink(u: SessionUser, fd: FormData, fetcher: (url: string) => Promise<LinkInfo> = fetchListingLink) {
  const info = await fetcher(String(fd.get("url") ?? ""));
  const f = new FormData();
  for (const k of ["consultant_id", "owner_name", "owner_phone", "auth_start", "auth_end"]) if (fd.get(k)) f.set(k, String(fd.get(k)));
  f.set("title", info.title ?? "İlan");
  if (info.portfolio_no) f.set("portfolio_no", info.portfolio_no);
  if (info.district) f.set("district", info.district);
  if (info.price) f.set("price", String(info.price));
  if (info.kind) f.set("kind", info.kind);
  const l = await saveListing(u, f);
  await recordLinkRef(u, l.id, info).catch(() => undefined);
  return { listing: l, info };
}

/** Var olan ilana başka bir portalın linkini ekler; boş alanları linkten tamamlar */
export async function attachListingLink(u: SessionUser, fd: FormData, fetcher: (url: string) => Promise<LinkInfo> = fetchListingLink) {
  const id = text(fd.get("listing_id"), 60) ?? fail("İlan bulunamadı");
  const l = await editable(u, id!);
  const info = await fetcher(String(fd.get("url") ?? ""));
  const patch: Partial<Listing> = {};
  if (!l.price && info.price) patch.price = info.price;
  if (!l.district && info.district) patch.district = info.district;
  if (!l.portfolio_no && info.portfolio_no) patch.portfolio_no = info.portfolio_no;
  if (Object.keys(patch).length) await getStore().update("listings", l.id, { ...patch, updated_at: now() });
  await recordLinkRef(u, l.id, info);
  return { info, filled: Object.keys(patch) };
}
