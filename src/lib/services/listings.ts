import { randomBytes } from "node:crypto";
import { getStore } from "../data";
import { todayIso } from "../config";
import type { SessionUser } from "../auth/session";
import type { Listing, ListingActivity, ListingReport } from "../types";
import { ACTIVITY_KINDS, addDays } from "../listings";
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
  const [acts, reports] = await Promise.all([s.list("listing_activities", { listing_id: id }), s.list("listing_reports", { listing_id: id })]);
  acts.sort((a, b) => (a.activity_date === b.activity_date ? (a.created_at < b.created_at ? 1 : -1) : a.activity_date < b.activity_date ? 1 : -1));
  reports.sort((a, b) => (a.created_at < b.created_at ? 1 : -1));
  return { listing: l, activities: acts, reports };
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
  const row: ListingReport = {
    id: crypto.randomUUID(), listing_id: listingId!, token: randomBytes(18).toString("base64url"),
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

/** Mal sahibinin açtığı rapor (giriş gerektirmez; yalnızca geçerli bağlantı anahtarıyla) */
export async function publicReport(token: string, opts?: { countView?: boolean }) {
  if (!/^[A-Za-z0-9_-]{20,40}$/.test(token)) return null;
  const s = getStore();
  const [r] = await s.list("listing_reports", { token });
  if (!r || r.expires_at < now()) return null;
  const l = await s.get("listings", r.listing_id);
  if (!l) return null;
  const c = await s.get("consultants", l.consultant_id);
  const all = await s.list("listing_activities", { listing_id: l.id });
  const inPeriod = all.filter((a) => a.activity_date >= r.period_start && a.activity_date <= r.period_end)
    .sort((a, b) => (a.activity_date === b.activity_date ? (a.created_at < b.created_at ? -1 : 1) : a.activity_date < b.activity_date ? -1 : 1));
  const sinceStart = all.filter((a) => a.activity_date <= r.period_end);
  if (opts?.countView) await s.update("listing_reports", r.id, { view_count: (r.view_count ?? 0) + 1, last_viewed_at: now() }).catch(() => undefined);
  return { report: r, listing: l, consultant: c, activities: inPeriod, sinceStart };
}
