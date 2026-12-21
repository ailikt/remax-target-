"use server";
import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { assertAdmin, canViewAdmin, getSessionUser } from "@/lib/auth/session";
import * as A from "@/lib/services/admin";
import { createCompetition, currentCompetition } from "@/lib/services/competition";
import { applyBatch, cancelBatch, createPreviewBatch, previewConsultants, previewTotals, previewTransactions } from "@/lib/services/imports";
import type { CompetitionRules } from "@/lib/types";
import { todayIso } from "@/lib/config";

export type ActionState = { ok?: string; error?: string; at?: number; data?: unknown } | null;

const str = (fd: FormData, k: string) => String(fd.get(k) ?? "").trim();
const num = (fd: FormData, k: string) => {
  const raw = str(fd, k).replace(/\s/g, "").replace(/\./g, "").replace(",", ".");
  const n = Number(raw);
  if (raw === "" || !Number.isFinite(n)) throw new Error(`Geçersiz sayı: ${k}`);
  return n;
};
const bool = (fd: FormData, k: string) => fd.get(k) === "on" || fd.get(k) === "true";

async function run(fn: (actor: Awaited<ReturnType<typeof assertAdmin>>, compId: string) => Promise<string | { ok: string; data?: unknown }>): Promise<ActionState> {
  try {
    const actor = await assertAdmin();
    const comp = await currentCompetition();
    if (!comp) throw new Error("Yarışma bulunamadı");
    const r = await fn(actor, comp.id);
    revalidatePath("/", "layout");
    return typeof r === "string" ? { ok: r, at: Date.now() } : { ...r, at: Date.now() };
  } catch (e) {
    if (e && typeof e === "object" && "digest" in e && String((e as { digest: string }).digest).startsWith("NEXT_REDIRECT")) throw e;
    return { error: e instanceof Error ? e.message : "Beklenmeyen hata", at: Date.now() };
  }
}

// ---------------- Danışman
export async function saveConsultantAction(_: ActionState, fd: FormData) {
  return run(async (actor, cid) => {
    const id = str(fd, "id") || undefined;
    const c = await A.saveConsultant(actor, cid, {
      id, code: str(fd, "code"), full_name: str(fd, "full_name"), email: str(fd, "email") || null, phone: str(fd, "phone") || null,
      league_id: str(fd, "league_id") || null, team_id: str(fd, "team_id") || null,
      active_status: str(fd, "active_status") === "passive" ? "passive" : "active",
      prize_eligible: str(fd, "prize_eligible") !== "no", ineligible_reason: str(fd, "ineligible_reason") || null,
      league_correction_reason: str(fd, "league_correction_reason") || null,
      birth_date: str(fd, "birth_date") || null, join_date: str(fd, "join_date") || null,
    });
    const photo = fd.get("photo");
    if (photo instanceof File && photo.size > 0) await A.setConsultantPhoto(actor, c.id, photo);
    return { ok: id ? "Danışman güncellendi." : "Danışman eklendi.", data: c.id };
  });
}
export async function photoAction(_: ActionState, fd: FormData) {
  return run(async (actor) => {
    const f = fd.get("photo");
    if (!(f instanceof File) || f.size === 0) throw new Error("Fotoğraf seçin");
    await A.setConsultantPhoto(actor, str(fd, "consultant_id"), f);
    return "Profil fotoğrafı yüklendi.";
  });
}
export async function verifyActivityAction(_: ActionState, fd: FormData) {
  return run(async (actor) => {
    const doc = fd.get("document");
    await A.verifyActivity(actor, str(fd, "participation_id"), str(fd, "verified") === "yes", doc instanceof File ? doc : null);
    return str(fd, "verified") === "yes" ? "Aktiflik belgeyle doğrulandı." : "Aktiflik onayı kaldırıldı.";
  });
}
export async function portfolioAction(_: ActionState, fd: FormData) {
  return run(async (actor, cid) => {
    await A.savePortfolio(actor, cid, { consultant_id: str(fd, "consultant_id"), active_listings: Number(str(fd, "active_listings")), new_listings: Number(str(fd, "new_listings")), as_of_date: str(fd, "as_of_date") || todayIso() });
    return "Portföy durumu kaydedildi.";
  });
}
export async function staffAccountAction(_: ActionState, fd: FormData) {
  return run(async (actor) => {
    const r = str(fd, "role");
    const role = r === "admin" ? "admin" : r === "observer" ? "observer" : "viewer";
    const login = await A.saveStaffAccount(actor, { name: str(fd, "name"), identifier: str(fd, "login"), password: str(fd, "password"), role });
    return `${role === "admin" ? "Yönetici" : role === "observer" ? "İzleyici" : "Broker (salt okunur)"} hesabı hazır. Kullanıcı adı: ${login}. İlk girişte kendi şifresini belirleyecek.`;
  });
}
export async function verifyActivityBulkAction(_: ActionState, fd: FormData) {
  return run(async (actor, cid) => {
    const doc = fd.get("document");
    const r = await A.verifyActivityBulk(actor, cid, fd.getAll("pid").map(String), doc instanceof File ? doc : null);
    return `${r.done} danışmanın aktifliği belgeyle onaylandı.${r.skipped ? ` ${r.skipped} pasif danışman atlandı.` : ""}`;
  });
}
export async function accountAction(_: ActionState, fd: FormData) {
  return run(async (actor) => {
    await A.createAccount(actor, str(fd, "consultant_id"), str(fd, "email"), str(fd, "password"));
    return "Danışman hesabı kaydedildi.";
  });
}
export async function bulkAccountsAction(_: ActionState, fd: FormData) {
  return run(async (actor, cid) => {
    const r = await A.createAccountsBulk(actor, cid, str(fd, "password"), str(fd, "mode") !== "email");
    const extra = [r.noEmail.length ? `E-postası olmayan ${r.noEmail.length} kişi atlandı: ${r.noEmail.join(", ")}` : "", r.errors.length ? `Hatalar: ${r.errors.join("; ")}` : ""].filter(Boolean).join(" · ");
    return `${r.created} danışmana hesap açıldı.${extra ? " " + extra : ""}`;
  });
}
export async function officeMemberAction(_: ActionState, fd: FormData) {
  return run(async (actor) => {
    const photo = fd.get("photo");
    const id = str(fd, "id") || undefined;
    await A.saveOfficeMember(actor, {
      id, full_name: str(fd, "full_name"), title: str(fd, "title") || null,
      birth_day: str(fd, "day") ? Number(str(fd, "day")) : null, birth_month: str(fd, "month") ? Number(str(fd, "month")) : null,
      join_date: str(fd, "join_date") || null, photo: photo instanceof File ? photo : null,
    });
    return id ? "Kaydedildi." : "Ofis ekibine eklendi.";
  });
}
export async function deleteOfficeMemberAction(_: ActionState, fd: FormData) {
  return run(async (actor) => { await A.deleteOfficeMember(actor, str(fd, "id")); return "Silindi."; });
}
export async function commonPasswordAction(_: ActionState, fd: FormData) {
  return run(async (actor, cid) => {
    const r = await A.setCommonPassword(actor, cid, str(fd, "password"));
    return `${r.updated} danışmanın şifresi güncellendi${r.created ? `, ${r.created} danışmana yeni hesap açıldı` : ""}. Herkes kullanıcı adı + bu şifreyle girebilir.${r.errors.length ? " Hatalar: " + r.errors.join("; ") : ""}`;
  });
}
export async function tempPasswordAction(_: ActionState, fd: FormData) {
  return run(async (actor) => {
    const r = await A.issueTempPassword(actor, str(fd, "profile_id"));
    return { ok: `${r.name} için geçici şifre: ${r.password}  ·  Kullanıcı adı: ${r.login}. Bu şifre yalnızca şimdi gösterilir; danışmana iletin. İlk girişte kendi şifresini belirleyecek.`, data: r };
  });
}
export async function deleteConsultantAction(_: ActionState, fd: FormData) {
  const r = await run(async (actor) => {
    const out = await A.deleteConsultantCompletely(actor, str(fd, "consultant_id"), str(fd, "confirm_name"));
    return `${out.name} sistemden tamamen silindi.`;
  });
  if (r?.ok) redirect("/admin/danismanlar?silindi=1");
  return r;
}
export async function removeParticipationAction(_: ActionState, fd: FormData) {
  const r = await run(async (actor) => { await A.removeParticipation(actor, str(fd, "participation_id")); return "Danışman yarışmadan çıkarıldı."; });
  if (r?.ok) redirect("/admin/danismanlar");
  return r;
}

// ---------------- Takım
export async function saveTeamAction(_: ActionState, fd: FormData) {
  return run(async (actor, cid) => {
    const id = str(fd, "id") || undefined;
    await A.saveTeam(actor, cid, { id, name: str(fd, "name"), leader_consultant_id: str(fd, "leader_consultant_id") || null, co_leader_ids: id ? [str(fd, "co_leader_id")].filter(Boolean) : undefined });
    return "Takım kaydedildi.";
  });
}
export async function deleteTeamAction(_: ActionState, fd: FormData) {
  return run(async (actor) => { await A.deleteTeam(actor, str(fd, "id")); return "Takım silindi; üyeler takımsız kaldı."; });
}

// ---------------- İşlem
const txSchema = z.object({
  status: z.enum(["completed", "deposit", "bank_entry", "offer", "pending", "cancelled"]),
  transaction_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Geçerli bir tarih girin"),
});
export async function saveTransactionAction(_: ActionState, fd: FormData) {
  return run(async (actor, cid) => {
    const v = txSchema.parse({ status: str(fd, "status"), transaction_date: str(fd, "transaction_date") });
    await A.saveTransaction(actor, cid, {
      id: str(fd, "id") || undefined, consultant_id: str(fd, "consultant_id"), external_ref: str(fd, "external_ref"), amount: num(fd, "amount"),
      description: str(fd, "description") || null, ...v,
      title_deed_transferred: bool(fd, "title_deed_transferred"), office_share_collected: bool(fd, "office_share_collected"), documents_verified: bool(fd, "documents_verified"),
    });
    return str(fd, "id") ? "İşlem güncellendi." : "İşlem kaydedildi.";
  });
}
export async function voidTransactionAction(_: ActionState, fd: FormData) {
  return run(async (actor) => {
    const restore = str(fd, "restore") === "1";
    await A.voidTransaction(actor, str(fd, "id"), str(fd, "reason"), restore);
    return restore ? "İşlem geri alındı." : "İşlem hatalı kayıt olarak iptal edildi.";
  });
}

// ---------------- Toplam ciro
export async function manualTotalAction(_: ActionState, fd: FormData) {
  return run(async (actor, cid) => {
    await A.addManualTotal(actor, cid, {
      consultant_id: str(fd, "consultant_id"), verified_total: num(fd, "verified_total"), completed_count: Number(str(fd, "completed_count").replace(",", ".")),
      approved_referrals: str(fd, "approved_referrals") ? num(fd, "approved_referrals") : null, as_of_date: str(fd, "as_of_date") || todayIso(),
      confirmed: bool(fd, "confirmed"), note: str(fd, "note") || null,
    });
    return "Doğrulanmış toplam ciro kaydedildi.";
  });
}
export async function revokeTotalAction(_: ActionState, fd: FormData) {
  return run(async (actor) => { await A.revokeTotal(actor, str(fd, "id")); return "Toplam ciro kaydı geri alındı."; });
}

// ---------------- Aktarım
export async function previewImportAction(_: ActionState, fd: FormData) {
  return run(async (actor, cid) => {
    const f = fd.get("file");
    if (!(f instanceof File) || f.size === 0) throw new Error("Dosya seçin");
    if (f.size > 5 * 1024 * 1024) throw new Error("Dosya en fazla 5 MB olabilir");
    const buf = Buffer.from(await f.arrayBuffer());
    const kind = str(fd, "kind");
    const preview = kind === "consultants" ? await previewConsultants(cid, buf, f.name, { asOfDate: str(fd, "as_of_date") || todayIso(), verifiedConfirmation: bool(fd, "confirmed") }) : kind === "totals"
      ? await previewTotals(cid, buf, f.name, { asOfDate: str(fd, "as_of_date") || todayIso(), verifiedConfirmation: bool(fd, "confirmed"), activeVerified: bool(fd, "active_verified") })
      : await previewTransactions(cid, buf, f.name, { vat: str(fd, "vat") === "net" ? "net" : "gross" });
    const batch = await createPreviewBatch(actor, cid, buf, preview);
    redirect(`/admin/aktarim?onizleme=${batch.id}`);
  });
}
export async function applyImportAction(_: ActionState, fd: FormData) {
  return run(async (actor) => { const r = await applyBatch(actor, str(fd, "batch_id")); return `Aktarım uygulandı: ${r.applied} kayıt güncellendi.`; });
}
export async function cancelImportAction(_: ActionState, fd: FormData) {
  return run(async (actor) => { await cancelBatch(actor, str(fd, "batch_id")); return "Aktarım iptal edildi; veritabanı değişmedi."; });
}

// ---------------- Referans
export async function addReferralAction(_: ActionState, fd: FormData) {
  return run(async (actor, cid) => {
    await A.addReferral(actor, cid, { referrer_consultant_id: str(fd, "referrer_consultant_id"), recruit_name: str(fd, "recruit_name"), recruit_join_date: str(fd, "recruit_join_date"), note: str(fd, "note") || null });
    return "Referans kaydı eklendi (onay bekliyor).";
  });
}
export async function reviewReferralAction(_: ActionState, fd: FormData) {
  return run(async (actor) => {
    const s = str(fd, "status") as "approved" | "rejected" | "pending";
    await A.reviewReferral(actor, str(fd, "id"), s);
    return s === "approved" ? "Referans onaylandı." : s === "rejected" ? "Referans reddedildi." : "Referans beklemeye alındı.";
  });
}

// ---------------- Karar
export async function decisionAction(_: ActionState, fd: FormData) {
  return run(async (actor, cid) => {
    await A.addDecision(actor, cid, { category: str(fd, "category"), winner_id: str(fd, "winner_id"), candidate_ids: str(fd, "candidates").split(","), note: str(fd, "note") });
    return "Yönetim kararı kaydedildi.";
  });
}
export async function revokeDecisionAction(_: ActionState, fd: FormData) {
  return run(async (actor) => { await A.revokeDecision(actor, str(fd, "id")); return "Karar geri alındı."; });
}

// ---------------- Yayın
export async function publishAction(_: ActionState, fd: FormData) {
  return run(async (actor, cid) => { await A.publishSnapshot(actor, cid, str(fd, "label")); return "Haftalık sıralama yayınlandı; önceki yayınlar arşivlendi."; });
}
export async function deleteSnapshotAction(_: ActionState, fd: FormData) {
  return run(async (actor) => { await A.deleteSnapshot(actor, str(fd, "id")); return "Yayın silindi."; });
}

// ---------------- Yarışma
export async function saveCompetitionAction(_: ActionState, fd: FormData) {
  return run(async (actor, cid) => {
    const id = str(fd, "id") || cid;
    const rules: CompetitionRules = {
      officeChampion: { minRevenue: num(fd, "office_min"), prize: str(fd, "office_prize") },
      team: { minRevenue: num(fd, "team_min"), minActiveMembers: num(fd, "team_min_active"), minTransactingRatio: num(fd, "team_ratio") / 100, includeLeader: bool(fd, "team_include_leader"), prize: str(fd, "team_prize") },
      referral: { minRecruits: num(fd, "ref_min"), prize: str(fd, "ref_prize") },
      officeChampionExcludedFromLeague: bool(fd, "office_excluded"),
      officialTerms: str(fd, "terms").split("\n").map((s) => s.trim()).filter(Boolean),
    };
    const leagues = fd.getAll("league_id").map((_, i) => ({
      id: String(fd.getAll("league_id")[i]), code: String(fd.getAll("league_code")[i]).toUpperCase(), name: String(fd.getAll("league_name")[i]),
      min_revenue: Number(String(fd.getAll("league_min")[i]).replace(/\./g, "")) || 0, prize: String(fd.getAll("league_prize")[i]),
      color: String(fd.getAll("league_color")[i]), sort_order: i + 1,
    }));
    await A.updateCompetition(actor, id, { name: str(fd, "name"), start_date: str(fd, "start_date"), end_date: str(fd, "end_date"), status: str(fd, "status") as "draft", rules, leagues });
    return "Yarışma kuralları ve ödülleri kaydedildi. Tüm hesaplamalar yeni kurallarla güncellendi.";
  });
}
export async function deleteLeagueAction(_: ActionState, fd: FormData) {
  return run(async (actor) => { await A.deleteLeague(actor, str(fd, "id")); return "Lig silindi."; });
}
export async function createCompetitionAction(_: ActionState, fd: FormData) {
  return run(async (actor) => {
    const c = await createCompetition(actor, { name: str(fd, "name"), start_date: str(fd, "start_date"), end_date: str(fd, "end_date"), copyFrom: str(fd, "copy_from") || null, copyParticipants: bool(fd, "copy_participants") });
    (await cookies()).set("tl_comp", c.id, { path: "/", httpOnly: true, sameSite: "lax" });
    return `Yeni yarışma oluşturuldu: ${c.name}`;
  });
}
export async function switchCompetitionAction(fd: FormData) {
  const u = await getSessionUser();
  if (!canViewAdmin(u)) throw new Error("Yetkisiz");
  (await cookies()).set("tl_comp", str(fd, "id"), { path: "/", httpOnly: true, sameSite: "lax" });
  revalidatePath("/", "layout");
}
