"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getSessionUser, type SessionUser } from "@/lib/auth/session";
import * as L from "@/lib/services/listings";

export type ListingState = { ok?: string; error?: string; at?: number } | null;

async function run(fn: (u: SessionUser) => Promise<string>): Promise<ListingState> {
  try {
    const u = await getSessionUser();
    if (!u) throw new Error("Oturum süresi doldu, yeniden giriş yapın");
    const msg = await fn(u);
    revalidatePath("/ilanlar", "layout");
    return { ok: msg, at: Date.now() };
  } catch (e) {
    if (e && typeof e === "object" && "digest" in e && String((e as { digest: string }).digest).startsWith("NEXT_REDIRECT")) throw e;
    return { error: e instanceof Error ? e.message : "Beklenmeyen hata", at: Date.now() };
  }
}

export async function saveListingAction(_: ListingState, fd: FormData) {
  let created: string | null = null;
  const r = await run(async (u) => {
    const isNew = !fd.get("id");
    const l = await L.saveListing(u, fd);
    if (isNew) created = l.id;
    return "İlan kaydedildi.";
  });
  if (created) redirect(`/ilanlar/${created}`);
  return r;
}
export async function deleteListingAction(_: ListingState, fd: FormData) {
  const r = await run(async (u) => { await L.deleteListing(u, String(fd.get("id"))); return "İlan silindi."; });
  if (r?.ok) redirect("/ilanlar");
  return r;
}
export async function addActivityAction(_: ListingState, fd: FormData) {
  return run(async (u) => { await L.addActivity(u, fd); return "Faaliyet eklendi ✓"; });
}
export async function deleteActivityAction(_: ListingState, fd: FormData) {
  return run(async (u) => { await L.deleteActivity(u, String(fd.get("id"))); return "Faaliyet silindi."; });
}
export async function createReportAction(_: ListingState, fd: FormData) {
  return run(async (u) => { await L.createReport(u, fd); return "Rapor hazır! Aşağıdan mal sahibine gönderebilirsiniz."; });
}
export async function revokeReportAction(_: ListingState, fd: FormData) {
  return run(async (u) => { await L.revokeReport(u, String(fd.get("id"))); return "Rapor bağlantısı kapatıldı."; });
}
export async function saveWeeklyAction(_: ListingState, fd: FormData) {
  return run(async (u) => { const r = await L.saveWeekly(u, fd); return `Haftalık güncelleme kaydedildi ✓ (${r.statCount} platform, ${r.actCount} kayıt)`; });
}
export async function addFromLinkAction(_: ListingState, fd: FormData) {
  let created: string | null = null;
  const r = await run(async (u) => { const { listing } = await L.addListingFromLink(u, fd); created = listing.id; return "İlan linkten eklendi."; });
  if (created) redirect(`/ilanlar/${created}?link=1`);
  return r;
}
export async function attachLinkAction(_: ListingState, fd: FormData) {
  return run(async (u) => {
    const { info, filled } = await L.attachListingLink(u, fd);
    const names: Record<string, string> = { price: "fiyat", district: "bölge", portfolio_no: "portföy no" };
    return `Link eklendi ✓ (${info.platform}${info.ref ? ` · ${info.ref}` : ""})${filled.length ? ` · tamamlanan: ${filled.map((f) => names[f]).join(", ")}` : ""}`;
  });
}
