import bcrypt from "bcryptjs";
import { getStore } from "../data";
import { dataMode, todayIso } from "../config";
import { computeStandings } from "../engine/engine";
import type { SupabaseStore } from "../data/supabase-store";
import { USERNAME_DOMAIN, displayLogin, loginEmail, slugUsername } from "../format";
import type { Competition, CompetitionRules, Consultant, League, Participation, Referral, Team, Transaction } from "../types";
import { audit, type Actor } from "./audit";
import { loadDataset } from "./competition";

const now = () => new Date().toISOString();
const uid = () => crypto.randomUUID();

function fail(msg: string): never {
  throw new Error(msg);
}

// ------------------------------------------------------------ DANIŞMAN
export interface ConsultantInput {
  id?: string;
  code: string;
  full_name: string;
  email?: string | null;
  phone?: string | null;
  league_id: string | null;
  team_id: string | null;
  active_status: "active" | "passive";
  prize_eligible: boolean;
  ineligible_reason?: string | null;
  league_correction_reason?: string | null;
  /** undefined = değiştirme; null = temizle */
  birth_date?: string | null;
  join_date?: string | null;
}

export async function saveConsultant(actor: Actor, competitionId: string, input: ConsultantInput) {
  const s = getStore();
  const comp = (await s.get("competitions", competitionId)) ?? fail("Yarışma bulunamadı");
  const code = input.code.trim().toUpperCase();
  if (!code || !input.full_name.trim()) fail("Danışman kodu ve ad soyad zorunludur");
  const all = await s.list("consultants");
  if (all.some((c) => c.code.toUpperCase() === code && c.id !== input.id)) fail(`Danışman kodu ${code} zaten kullanılıyor`);
  if (input.league_id) {
    const l = await s.get("leagues", input.league_id);
    if (!l || l.competition_id !== competitionId) fail("Geçersiz lig");
  }
  if (input.team_id) {
    const t = await s.get("teams", input.team_id);
    if (!t || t.competition_id !== competitionId) fail("Geçersiz takım");
  }
  const started = todayIso() >= comp.start_date;

  if (!input.id) {
    const c: Consultant = {
      id: uid(), code, full_name: input.full_name.trim(), email: input.email?.trim().toLowerCase() || null, phone: input.phone || null, photo_url: null, created_at: now(),
      ...(input.birth_date !== undefined ? { birth_date: input.birth_date } : {}), ...(input.join_date !== undefined ? { join_date: input.join_date } : {}),
    };
    await s.insert("consultants", [c]);
    const p: Participation = {
      id: uid(), competition_id: competitionId, consultant_id: c.id, league_id: input.league_id, team_id: input.team_id, active_status: input.active_status,
      active_verified: false, active_document_url: null, active_verified_by: null, active_verified_at: null, prize_eligible: input.prize_eligible, ineligible_reason: input.ineligible_reason || null,
    };
    await s.insert("participations", [p]);
    await audit(actor, "consultant.create", "consultant", c.id, null, { ...c, participation: p }, competitionId);
    return c;
  }

  const before = (await s.get("consultants", input.id)) ?? fail("Danışman bulunamadı");
  const after = await s.update("consultants", input.id, {
    code, full_name: input.full_name.trim(), email: input.email?.trim().toLowerCase() || null, phone: input.phone || null,
    ...(input.birth_date !== undefined ? { birth_date: input.birth_date } : {}), ...(input.join_date !== undefined ? { join_date: input.join_date } : {}),
  });
  let [part] = await s.list("participations", { competition_id: competitionId, consultant_id: input.id });
  const partBefore = part ? { ...part } : null;
  if (!part) {
    part = {
      id: uid(), competition_id: competitionId, consultant_id: input.id, league_id: input.league_id, team_id: input.team_id, active_status: input.active_status,
      active_verified: false, active_document_url: null, active_verified_by: null, active_verified_at: null, prize_eligible: input.prize_eligible, ineligible_reason: input.ineligible_reason || null,
    };
    await s.insert("participations", [part]);
  } else {
    if (part.league_id !== input.league_id && started && part.league_id) {
      // Lig, yarışma başlangıcı itibarıyla sabittir; yalnızca kayıt hatası düzeltmesi yapılabilir
      if (!input.league_correction_reason?.trim())
        fail(`Resmi lig ${comp.start_date} itibarıyla sabittir. Yalnızca hatalı kaydın düzeltilmesi için gerekçe girerek değiştirilebilir.`);
    }
    const statusChanged = part.active_status !== input.active_status;
    part = await s.update("participations", part.id, {
      league_id: input.league_id, team_id: input.team_id, active_status: input.active_status, prize_eligible: input.prize_eligible,
      ineligible_reason: input.prize_eligible ? null : input.ineligible_reason || "Yönetim kararı",
      ...(statusChanged ? { active_verified: false, active_verified_by: null, active_verified_at: null } : {}),
      ...(part.team_id !== input.team_id && part.co_leader ? { co_leader: false } : {}),
    });
  }
  await audit(actor, partBefore && partBefore.league_id !== input.league_id && started ? "consultant.league_correction" : "consultant.update", "consultant", input.id,
    { ...before, participation: partBefore }, { ...after, participation: part, reason: input.league_correction_reason ?? null }, competitionId);
  return after;
}

export async function setConsultantPhoto(actor: Actor, consultantId: string, file: File) {
  if (!file.type.startsWith("image/")) fail("Yalnızca görsel dosyaları yüklenebilir");
  if (file.size > 3 * 1024 * 1024) fail("Fotoğraf en fazla 3 MB olabilir");
  const ext = file.type.split("/")[1].replace("jpeg", "jpg");
  const url = await getStore().saveFile("avatars", `${consultantId}-${Date.now()}.${ext}`, Buffer.from(await file.arrayBuffer()), file.type);
  const before = await getStore().get("consultants", consultantId);
  await getStore().update("consultants", consultantId, { photo_url: url });
  await audit(actor, "consultant.photo", "consultant", consultantId, { photo_url: before?.photo_url }, { photo_url: url }, null);
  return url;
}

export async function verifyActivity(actor: Actor, participationId: string, verified: boolean, document: File | null) {
  const s = getStore();
  const p = (await s.get("participations", participationId)) ?? fail("Kayıt bulunamadı");
  let docUrl = p.active_document_url;
  if (document && document.size > 0) {
    if (document.size > 8 * 1024 * 1024) fail("Belge en fazla 8 MB olabilir");
    const ext = (document.name.split(".").pop() || "pdf").toLowerCase();
    docUrl = await s.saveFile("documents", `aktiflik-${participationId}-${Date.now()}.${ext}`, Buffer.from(await document.arrayBuffer()), document.type || "application/octet-stream");
  }
  if (verified && !docUrl) fail("Aktiflik doğrulaması için belge yüklenmelidir");
  const after = await s.update("participations", participationId, {
    active_verified: verified, active_document_url: docUrl, active_verified_by: verified ? actor.id : null, active_verified_at: verified ? now() : null,
  });
  await audit(actor, verified ? "activity.verify" : "activity.unverify", "participation", participationId, p, after, p.competition_id);
}

/**
 * Danışman hesabı: e-posta VEYA kullanıcı adı (ör. "alifaruk") ile.
 * mustChange: ilk girişte danışman kendi şifresini belirlemek zorunda.
 */
/** Portföy durumu: aktif ilan + dönem içi toplam yeni portföy (toplam yazılır, artış değil) */
export async function savePortfolio(actor: Actor, competitionId: string, input: { consultant_id: string; active_listings: number; new_listings: number; as_of_date: string }) {
  if (!Number.isInteger(input.active_listings) || input.active_listings < 0) fail("Aktif ilan sayısı tam sayı olmalı");
  if (!Number.isInteger(input.new_listings) || input.new_listings < 0) fail("Yeni portföy sayısı tam sayı olmalı");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.as_of_date)) fail("Geçerli bir tarih girin");
  const row = { id: uid(), competition_id: competitionId, ...input, source: "manual" as const, created_by: actor.id, created_at: now() };
  await getStore().insert("portfolio_counts", [row]);
  await audit(actor, "portfolio.manual", "portfolio", row.id, null, row, competitionId);
}

/** Yönetim kullanıcısı: "admin" (tam yetki) veya "viewer" (broker, salt okunur) */
export async function saveStaffAccount(actor: Actor, input: { name: string; identifier: string; password: string; role: "admin" | "viewer" | "observer" }) {
  const s = getStore();
  if (!input.name.trim()) fail("Ad soyad zorunlu");
  if (!["admin", "viewer", "observer"].includes(input.role)) fail("Geçersiz rol");
  if (input.password.length < 8) fail("Yönetim hesabı şifresi en az 8 karakter olmalı");
  const email = loginEmail(input.identifier || input.name);
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email) || email.startsWith("@")) fail("Geçerli bir kullanıcı adı veya e-posta girin");
  const [existing] = await s.list("profiles", { email });
  if (existing && existing.role === "consultant") fail("Bu kullanıcı adı bir danışmana ait");
  if (existing && existing.id === actor.id && input.role !== "admin") fail("Kendi yönetici yetkinizi kaldıramazsınız");
  if (dataMode() === "supabase") {
    const adm = (s as SupabaseStore).admin();
    if (existing) {
      const { error } = await adm.updateUserById(existing.id, { password: input.password, user_metadata: { must_change: true } });
      if (error) fail(error.message);
      await s.update("profiles", existing.id, { role: input.role, display_name: input.name.trim() });
    } else {
      const { data, error } = await adm.createUser({ email, password: input.password, email_confirm: true, user_metadata: { must_change: true } });
      if (error || !data.user) fail(error?.message ?? "Hesap oluşturulamadı");
      await s.insert("profiles", [{ id: data.user.id, email, role: input.role, consultant_id: null, display_name: input.name.trim() }]);
    }
  } else {
    const hash = await bcrypt.hash(input.password, 10);
    if (existing) await s.update("profiles", existing.id, { role: input.role, display_name: input.name.trim(), password_hash: hash, must_change: true });
    else await s.insert("profiles", [{ id: uid(), email, role: input.role, consultant_id: null, display_name: input.name.trim(), password_hash: hash, must_change: true }]);
  }
  await audit(actor, "staff.upsert", "profile", null, null, { login: displayLogin(email), role: input.role, name: input.name }, null);
  return displayLogin(email);
}

/** Toplu aktiflik onayı: tek belge yüklenir, seçilen aktif danışmanların hepsi bu belgeyle onaylanır */
export async function verifyActivityBulk(actor: Actor, competitionId: string, participationIds: string[], document: File | null) {
  const s = getStore();
  if (!participationIds.length) fail("En az bir danışman seçin");
  if (!document || document.size === 0) fail("Aktiflik doğrulaması için belge yüklenmelidir");
  if (document.size > 8 * 1024 * 1024) fail("Belge en fazla 8 MB olabilir");
  const ext = (document.name.split(".").pop() || "pdf").toLowerCase().replace(/[^a-z0-9]/g, "") || "pdf";
  const docUrl = await s.saveFile("documents", `aktiflik-toplu-${Date.now()}.${ext}`, Buffer.from(await document.arrayBuffer()), document.type || "application/octet-stream");
  const t = now();
  let done = 0;
  const skipped: string[] = [];
  for (const id of new Set(participationIds)) {
    const p = await s.get("participations", id);
    if (!p || p.competition_id !== competitionId) continue;
    if (p.active_status !== "active") { skipped.push(id); continue; }
    await s.update("participations", id, { active_verified: true, active_document_url: docUrl, active_verified_by: actor.id, active_verified_at: t });
    done++;
  }
  await audit(actor, "activity.verify_bulk", "participation", null, null, { count: done, document: docUrl, ids: participationIds }, competitionId);
  return { done, skipped: skipped.length };
}

export async function createAccount(actor: Actor, consultantId: string, identifier: string, password: string, mustChange = false) {
  const s = getStore();
  const email = loginEmail(identifier);
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email) || email.startsWith("@")) fail("Geçerli bir e-posta veya kullanıcı adı girin");
  if (password.length < 6) fail("Şifre en az 6 karakter olmalı");
  const c = (await s.get("consultants", consultantId)) ?? fail("Danışman bulunamadı");
  const existing = await s.list("profiles", { consultant_id: consultantId });
  if ((await s.list("profiles", { email })).some((p) => p.consultant_id !== consultantId)) fail(`Bu ${email.endsWith(USERNAME_DOMAIN) ? "kullanıcı adı" : "e-posta"} başka bir hesapta kullanılıyor`);
  if (dataMode() === "supabase") {
    const adm = (s as SupabaseStore).admin();
    if (existing[0]) {
      const { error } = await adm.updateUserById(existing[0].id, { email, password, email_confirm: true, user_metadata: { must_change: mustChange } });
      if (error) fail(error.message);
      await s.update("profiles", existing[0].id, { email });
    } else {
      const { data, error } = await adm.createUser({ email, password, email_confirm: true, user_metadata: { must_change: mustChange } });
      if (error || !data.user) fail(error?.message ?? "Hesap oluşturulamadı");
      await s.insert("profiles", [{ id: data.user.id, email, role: "consultant", consultant_id: consultantId, display_name: c.full_name }]);
    }
  } else {
    const hash = await bcrypt.hash(password, 10);
    if (existing[0]) await s.update("profiles", existing[0].id, { email, password_hash: hash, must_change: mustChange });
    else await s.insert("profiles", [{ id: uid(), email, role: "consultant", consultant_id: consultantId, display_name: c.full_name, password_hash: hash, must_change: mustChange }]);
  }
  if (!email.endsWith(USERNAME_DOMAIN)) await s.update("consultants", consultantId, { email });
  await audit(actor, "account.upsert", "profile", consultantId, null, { login: displayLogin(email) }, null);
  return displayLogin(email);
}

/** Hesabı olmayan tüm katılımcılara ortak başlangıç şifresiyle hesap açar: e-postası varsa e-posta, yoksa kullanıcı adı (ad+soyad) */
export async function createAccountsBulk(actor: Actor, competitionId: string, password: string, useUsernames = true, mustChange = true) {
  if (password.length < 6) fail("Başlangıç şifresi en az 6 karakter olmalı");
  const s = getStore();
  const parts = await s.list("participations", { competition_id: competitionId });
  const profiles = await s.list("profiles");
  const taken = new Set(profiles.map((p) => p.email));
  let created = 0;
  const noEmail: string[] = [];
  const errors: string[] = [];
  const logins: { name: string; login: string }[] = [];
  for (const p of parts) {
    if (profiles.some((x) => x.consultant_id === p.consultant_id)) continue;
    const c = await s.get("consultants", p.consultant_id);
    if (!c) continue;
    let ident = c.email;
    if (!ident || useUsernames) {
      if (!useUsernames) { noEmail.push(c.full_name); continue; }
      const base = slugUsername(c.full_name) || c.code.toLowerCase();
      let u = base, n = 2;
      while (taken.has(loginEmail(u))) u = `${base}${n++}`;
      ident = u;
    }
    taken.add(loginEmail(ident));
    try { logins.push({ name: c.full_name, login: await createAccount(actor, c.id, ident, password, mustChange) }); created++; }
    catch (e) { errors.push(`${c.full_name}: ${e instanceof Error ? e.message : "hata"}`); }
  }
  await audit(actor, "account.bulk_create", "profile", null, null, { created, noEmail, errors }, competitionId);
  return { created, noEmail, errors, logins };
}

/** Ofis ekibi üyesi (yarışma dışı; yalnızca kutlamalar). Doğum günü gün+ay olarak tutulur (yıl 2000). */
export async function saveOfficeMember(actor: Actor, input: { id?: string; full_name: string; title: string | null; birth_day: number | null; birth_month: number | null; join_date: string | null; photo?: File | null }) {
  const s = getStore();
  const name = input.full_name.trim().replace(/\s+/g, " ");
  if (!name) fail("Ad soyad zorunlu");
  let birth: string | null = null;
  if (input.birth_day || input.birth_month) {
    const d = Number(input.birth_day), m = Number(input.birth_month);
    if (!(m >= 1 && m <= 12 && d >= 1 && d <= new Date(Date.UTC(2000, m, 0)).getUTCDate())) fail("Geçerli bir doğum günü seçin");
    birth = `2000-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
  }
  if (input.join_date && !/^\d{4}-\d{2}-\d{2}$/.test(input.join_date)) fail("Geçerli bir ofise giriş tarihi girin");
  let photo_url: string | undefined;
  if (input.photo && input.photo.size > 0) {
    if (!input.photo.type.startsWith("image/")) fail("Yalnızca görsel yüklenebilir");
    if (input.photo.size > 3 * 1024 * 1024) fail("Fotoğraf en fazla 3 MB olabilir");
    const ext = input.photo.type.split("/")[1].replace("jpeg", "jpg");
    photo_url = await s.saveFile("avatars", `ekip-${uid()}.${ext}`, Buffer.from(await input.photo.arrayBuffer()), input.photo.type);
  }
  const data = { full_name: name, title: input.title?.trim() || null, birth_date: birth, join_date: input.join_date || null, ...(photo_url ? { photo_url } : {}) };
  if (input.id) {
    const before = await s.get("office_members", input.id);
    const after = await s.update("office_members", input.id, data);
    await audit(actor, "office.update", "office_member", input.id, before, after, null);
    return after;
  }
  const row = { id: uid(), photo_url: null, ...data, created_by: actor.id, created_at: now() };
  await s.insert("office_members", [row]);
  await audit(actor, "office.create", "office_member", row.id, null, row, null);
  return row;
}

export async function deleteOfficeMember(actor: Actor, id: string) {
  const s = getStore();
  const m = (await s.get("office_members", id)) ?? fail("Kayıt bulunamadı");
  await s.remove("office_members", id);
  await audit(actor, "office.delete", "office_member", id, m, null, null);
}

/**
 * Tüm DANIŞMAN hesaplarına aynı şifreyi verir (yönetim/broker/izleyici hesaplarına dokunmaz).
 * İlk girişte şifre değiştirme zorunlu değildir. Hesabı olmayan danışmanlara kullanıcı adıyla hesap da açar.
 */
export async function setCommonPassword(actor: Actor, competitionId: string, password: string) {
  if (password.length < 6) fail("Şifre en az 6 karakter olmalı (Supabase kuralı), ör. 123456");
  const s = getStore();
  const consultantsProfiles = (await s.list("profiles")).filter((p) => p.role === "consultant");
  let updated = 0;
  const errors: string[] = [];
  for (const p of consultantsProfiles) {
    try {
      if (dataMode() === "supabase") {
        const { error } = await (s as SupabaseStore).admin().updateUserById(p.id, { password, user_metadata: { must_change: false } });
        if (error) throw new Error(error.message);
      } else {
        await s.update("profiles", p.id, { password_hash: await bcrypt.hash(password, 8), must_change: false });
      }
      updated++;
    } catch (e) { errors.push(`${p.display_name}: ${e instanceof Error ? e.message : "hata"}`); }
  }
  // Hesabı olmayanlara da aç (kullanıcı adıyla, değiştirme zorunlu değil)
  const created = await createAccountsBulk(actor, competitionId, password, true, false);
  await audit(actor, "account.common_password", "profile", null, null, { updated, created: created.created, errors }, competitionId);
  return { updated, created: created.created, errors: [...errors, ...created.errors] };
}

/** Okunması kolay geçici şifre (karışan harfler yok): ör. TL-7K4M9P */
export function tempPassword() {
  const abc = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
  const bytes = crypto.getRandomValues(new Uint8Array(6));
  return "TL-" + Array.from(bytes, (b) => abc[b % abc.length]).join("");
}

/** Geçici şifre üretir; kullanıcı ilk girişte kendi şifresini belirlemek zorundadır. Bekleyen talepleri kapatır. */
export async function issueTempPassword(actor: Actor, profileId: string) {
  const s = getStore();
  const p = (await s.get("profiles", profileId)) ?? fail("Hesap bulunamadı");
  if (p.id === actor.id) fail("Kendi şifrenizi buradan sıfırlayamazsınız; Şifre sayfasını kullanın.");
  const pw = tempPassword();
  if (dataMode() === "supabase") {
    const { error } = await (s as SupabaseStore).admin().updateUserById(p.id, { password: pw, user_metadata: { must_change: true } });
    if (error) fail(error.message);
  } else {
    await s.update("profiles", p.id, { password_hash: await bcrypt.hash(pw, 10), must_change: true });
  }
  for (const r of await s.list("reset_requests", { profile_id: p.id }).catch(() => [])) {
    if (r.status === "pending") await s.update("reset_requests", r.id, { status: "done", handled_by: actor.display_name, handled_at: now() });
  }
  await audit(actor, "account.temp_password", "profile", p.id, null, { login: displayLogin(p.email) }, null);
  return { name: p.display_name, login: displayLogin(p.email), password: pw };
}

/**
 * Danışmanı TAMAMEN siler (ofisten ayrılan danışman): giriş hesabı, tüm yarışmalardaki katılımı,
 * takım liderliği, işlem / toplam ciro / portföy / referans kayıtları, giriş kayıtları, fotoğrafı
 * ve yayınlanmış haftalık sıralamalardaki satırı. Geri alınamaz.
 * Değişiklik kayıtları (denetim) yasal kayıt olduğu için silinmez; silme işleminin kendisi de oraya yazılır.
 */
export async function deleteConsultantCompletely(actor: Actor, consultantId: string, confirmName: string) {
  const s = getStore();
  const c = (await s.get("consultants", consultantId)) ?? fail("Danışman bulunamadı");
  const norm = (x: string) => x.trim().toLocaleLowerCase("tr").replace(/\s+/g, " ");
  if (norm(confirmName) !== norm(c.full_name)) fail(`Onay için ad soyadı tam olarak yazın: ${c.full_name}`);
  const counts: Record<string, number> = {};
  const del = async <K extends "transactions" | "revenue_totals" | "portfolio_counts" | "participations" | "profiles" | "access_log">(table: K, rows: { id: string }[]) => {
    for (const r of rows) await s.remove(table, r.id);
    counts[table] = rows.length;
  };
  // Giriş hesabı
  const profiles = await s.list("profiles", { consultant_id: consultantId });
  if (dataMode() === "supabase") {
    const adm = (s as SupabaseStore).admin();
    for (const p of profiles) {
      const { error } = await adm.deleteUser(p.id);
      if (error && !/not.?found/i.test(error.message)) fail(`Giriş hesabı silinemedi: ${error.message}`);
    }
  }
  const logs = (await s.list("access_log").catch(() => [])).filter((l) => profiles.some((p) => p.id === l.user_id));
  await del("access_log", logs);
  await del("profiles", profiles);
  // Yarışma kayıtları
  await del("transactions", await s.list("transactions", { consultant_id: consultantId }));
  await del("revenue_totals", await s.list("revenue_totals", { consultant_id: consultantId }));
  await del("portfolio_counts", await s.list("portfolio_counts", { consultant_id: consultantId }).catch(() => []));
  const refs = await s.list("referrals", { referrer_consultant_id: consultantId });
  for (const r of refs) await s.remove("referrals", r.id);
  counts.referrals = refs.length;
  for (const t of await s.list("teams")) if (t.leader_consultant_id === consultantId) await s.update("teams", t.id, { leader_consultant_id: null });
  for (const d of await s.list("decisions")) if (!d.revoked && d.winner_id === consultantId) await s.update("decisions", d.id, { revoked: true });
  await del("participations", await s.list("participations", { consultant_id: consultantId }));
  // Yayınlanmış haftalık sıralamalardan satırı çıkar
  let snaps = 0;
  for (const snap of await s.list("ranking_snapshots")) {
    const d = snap.data;
    if (!d?.consultants?.some((x) => x.consultantId === consultantId)) continue;
    await s.update("ranking_snapshots", snap.id, {
      data: {
        ...d,
        consultants: d.consultants.filter((x) => x.consultantId !== consultantId),
        referrals: (d.referrals ?? []).filter((x) => x.consultantId !== consultantId),
        teams: (d.teams ?? []).map((t) => ({ ...t, members: t.members.filter((m) => m.consultantId !== consultantId), rewardMemberIds: t.rewardMemberIds.filter((id) => id !== consultantId), leaderName: t.leaderId === consultantId ? null : t.leaderName, leaderId: t.leaderId === consultantId ? null : t.leaderId })),
      },
    });
    snaps++;
  }
  counts.ranking_snapshots = snaps;
  // Fotoğraf dosyası kayıtla birlikte erişilemez hale gelir; danışman kaydını sil
  await s.remove("consultants", consultantId);
  await audit(actor, "consultant.delete_completely", "consultant", consultantId, { code: c.code, full_name: c.full_name }, { deleted: counts }, null);
  return { name: c.full_name, counts };
}

export async function removeParticipation(actor: Actor, participationId: string) {
  const s = getStore();
  const p = (await s.get("participations", participationId)) ?? fail("Kayıt bulunamadı");
  const tx = await s.list("transactions", { competition_id: p.competition_id, consultant_id: p.consultant_id });
  if (tx.some((t) => !t.voided)) fail("Bu danışmanın işlem kayıtları var. Önce işlemleri iptal edin veya danışmanı pasif yapın.");
  await s.remove("participations", participationId);
  for (const t of await s.list("teams", { competition_id: p.competition_id }))
    if (t.leader_consultant_id === p.consultant_id) await s.update("teams", t.id, { leader_consultant_id: null });
  await audit(actor, "participation.remove", "participation", participationId, p, null, p.competition_id);
}

// ------------------------------------------------------------ TAKIM
export async function saveTeam(actor: Actor, competitionId: string, input: { id?: string; name: string; leader_consultant_id: string | null; co_leader_ids?: string[] }) {
  const s = getStore();
  if (!input.name.trim()) fail("Takım adı zorunlu");
  const teams = await s.list("teams", { competition_id: competitionId });
  if (teams.some((t) => t.name.trim().toLowerCase() === input.name.trim().toLowerCase() && t.id !== input.id)) fail("Bu takım adı zaten var");
  let team: Team;
  let before: Team | null = null;
  if (input.id) {
    before = await s.get("teams", input.id);
    team = await s.update("teams", input.id, { name: input.name.trim(), leader_consultant_id: input.leader_consultant_id });
  } else {
    team = { id: uid(), competition_id: competitionId, name: input.name.trim(), leader_consultant_id: input.leader_consultant_id };
    await s.insert("teams", [team]);
  }
  if (input.leader_consultant_id) {
    // Lider başka bir takımın lideri olamaz; lider takıma üye olarak atanır
    for (const t of teams) if (t.id !== team.id && t.leader_consultant_id === input.leader_consultant_id) fail("Bu danışman başka bir takımın lideri");
    const [p] = await s.list("participations", { competition_id: competitionId, consultant_id: input.leader_consultant_id });
    if (!p) fail("Lider bu yarışmaya kayıtlı değil");
    if (p.team_id !== team.id) await s.update("participations", p.id, { team_id: team.id });
  }
  if (input.co_leader_ids) {
    // Ortak liderler: takıma üye yapılır ve işaretlenir; listede olmayanların işareti kaldırılır
    const want = new Set(input.co_leader_ids.filter((id) => id && id !== input.leader_consultant_id));
    for (const p of await s.list("participations", { competition_id: competitionId })) {
      if (want.has(p.consultant_id)) {
        if (p.team_id !== team.id || !p.co_leader) await s.update("participations", p.id, { team_id: team.id, co_leader: true });
      } else if (p.team_id === team.id && p.co_leader) await s.update("participations", p.id, { co_leader: false });
    }
  }
  await audit(actor, input.id ? "team.update" : "team.create", "team", team.id, before, team, competitionId);
  return team;
}

export async function deleteTeam(actor: Actor, teamId: string) {
  const s = getStore();
  const t = (await s.get("teams", teamId)) ?? fail("Takım bulunamadı");
  for (const p of await s.list("participations", { team_id: teamId })) await s.update("participations", p.id, { team_id: null });
  await s.remove("teams", teamId);
  await audit(actor, "team.delete", "team", teamId, t, null, t.competition_id);
}

// ------------------------------------------------------------ İŞLEMLER
export interface TxInput {
  id?: string;
  consultant_id: string;
  external_ref: string;
  transaction_date: string;
  amount: number;
  description: string | null;
  status: Transaction["status"];
  title_deed_transferred: boolean;
  office_share_collected: boolean;
  documents_verified: boolean;
}

export async function saveTransaction(actor: Actor, competitionId: string, input: TxInput) {
  const s = getStore();
  const ref = input.external_ref.trim().toUpperCase();
  if (!ref) fail("İşlem numarası zorunlu");
  if (!(input.amount > 0)) fail("Tutar sıfırdan büyük olmalı");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.transaction_date)) fail("Geçerli bir işlem tarihi girin");
  const [part] = await s.list("participations", { competition_id: competitionId, consultant_id: input.consultant_id });
  if (!part) fail("Danışman bu yarışmaya kayıtlı değil");
  const all = await s.list("transactions", { competition_id: competitionId });
  if (all.some((t) => t.external_ref.toUpperCase() === ref && t.id !== input.id)) fail(`İşlem no ${ref} zaten kayıtlı. Aynı işlem ikinci kez eklenemez.`);
  const t = now();
  if (input.id) {
    const before = (await s.get("transactions", input.id)) ?? fail("İşlem bulunamadı");
    const verifiedNow = input.documents_verified && !before.documents_verified;
    const after = await s.update("transactions", input.id, {
      ...input, external_ref: ref, updated_at: t,
      verified_by: input.documents_verified ? (verifiedNow ? actor.id : before.verified_by) : null,
      verified_at: input.documents_verified ? (verifiedNow ? t : before.verified_at) : null,
    });
    await audit(actor, "transaction.update", "transaction", input.id, before, after, competitionId);
    return after;
  }
  const tx: Transaction = {
    ...input, id: uid(), competition_id: competitionId, external_ref: ref, verified_by: input.documents_verified ? actor.id : null,
    verified_at: input.documents_verified ? t : null, voided: false, void_reason: null, source: "manual", import_batch_id: null,
    created_by: actor.id, created_at: t, updated_at: t,
  };
  await s.insert("transactions", [tx]);
  await audit(actor, "transaction.create", "transaction", tx.id, null, tx, competitionId);
  return tx;
}

export async function voidTransaction(actor: Actor, id: string, reason: string, restore = false) {
  const s = getStore();
  const before = (await s.get("transactions", id)) ?? fail("İşlem bulunamadı");
  if (!restore && !reason.trim()) fail("İptal gerekçesi zorunlu");
  const after = await s.update("transactions", id, { voided: !restore, void_reason: restore ? null : reason.trim(), updated_at: now() });
  await audit(actor, restore ? "transaction.restore" : "transaction.void", "transaction", id, before, after, before.competition_id);
}

// ------------------------------------------------------------ MANUEL TOPLAM CİRO
export async function addManualTotal(actor: Actor, competitionId: string, input: { consultant_id: string; verified_total: number; completed_count: number; approved_referrals: number | null; as_of_date: string; confirmed: boolean; note: string | null }) {
  if (!input.confirmed) fail("Girilen toplamın doğrulanmış yarışma cirosu olduğunu onaylamanız zorunludur.");
  if (!(input.verified_total >= 0)) fail("Geçersiz ciro");
  if (!(input.completed_count >= 0)) fail("İşlem sayısı geçersiz");
  const s = getStore();
  const comp = (await s.get("competitions", competitionId)) ?? fail("Yarışma bulunamadı");
  if (input.as_of_date < comp.start_date || input.as_of_date > comp.end_date) fail("Geçerlilik tarihi yarışma dönemi içinde olmalı");
  const prev = (await s.list("revenue_totals", { competition_id: competitionId, consultant_id: input.consultant_id })).filter((t) => !t.superseded);
  if (prev.some((p) => p.as_of_date > input.as_of_date)) fail("Daha yeni tarihli bir toplam kaydı mevcut");
  for (const p of prev) await s.update("revenue_totals", p.id, { superseded: true });
  const row = {
    id: uid(), competition_id: competitionId, consultant_id: input.consultant_id, verified_total: input.verified_total, completed_count: input.completed_count,
    approved_referrals: input.approved_referrals, as_of_date: input.as_of_date, verified_confirmation: true, source: "manual" as const, import_batch_id: null,
    note: input.note, created_by: actor.id, created_at: now(), superseded: false,
  };
  await s.insert("revenue_totals", [row]);
  await audit(actor, "total.manual", "revenue_total", row.id, prev[0] ?? null, row, competitionId);
}

export async function revokeTotal(actor: Actor, id: string) {
  const s = getStore();
  const t = (await s.get("revenue_totals", id)) ?? fail("Kayıt bulunamadı");
  await s.update("revenue_totals", id, { superseded: true });
  await audit(actor, "total.revoke", "revenue_total", id, t, { superseded: true }, t.competition_id);
}

// ------------------------------------------------------------ REFERANS
export async function addReferral(actor: Actor, competitionId: string, input: { referrer_consultant_id: string; recruit_name: string; recruit_join_date: string; note: string | null }) {
  const s = getStore();
  if (!input.recruit_name.trim()) fail("Yeni danışmanın adı zorunlu");
  const comp = (await s.get("competitions", competitionId)) ?? fail("Yarışma bulunamadı");
  if (input.recruit_join_date < comp.start_date || input.recruit_join_date > comp.end_date) fail("Katılım tarihi yarışma dönemi içinde olmalı");
  const dupe = (await s.list("referrals", { competition_id: competitionId })).find((r) => r.status !== "rejected" && r.recruit_name.trim().toLowerCase() === input.recruit_name.trim().toLowerCase());
  if (dupe) fail("Bu yeni danışman zaten bir referans kaydında yer alıyor");
  const r: Referral = { id: uid(), competition_id: competitionId, ...input, recruit_name: input.recruit_name.trim(), status: "pending", reviewed_by: null, reviewed_at: null, created_by: actor.id, created_at: now() };
  await s.insert("referrals", [r]);
  await audit(actor, "referral.create", "referral", r.id, null, r, competitionId);
}

export async function reviewReferral(actor: Actor, id: string, status: Referral["status"]) {
  if (!["pending", "approved", "rejected"].includes(status)) fail("Geçersiz referans durumu");
  const s = getStore();
  const before = (await s.get("referrals", id)) ?? fail("Kayıt bulunamadı");
  const after = await s.update("referrals", id, { status, reviewed_by: status === "pending" ? null : actor.id, reviewed_at: status === "pending" ? null : now() });
  await audit(actor, `referral.${status}`, "referral", id, before, after, before.competition_id);
}

// ------------------------------------------------------------ YÖNETİM KARARI (eşitlik)
export async function addDecision(actor: Actor, competitionId: string, input: { category: string; winner_id: string; candidate_ids: string[]; note: string }) {
  if (!input.note.trim()) fail("Karar gerekçesi zorunlu");
  if (!input.candidate_ids.includes(input.winner_id)) fail("Kazanan, eşit adaylar arasından seçilmeli");
  const s = getStore();
  for (const d of await s.list("decisions", { competition_id: competitionId, category: input.category })) if (!d.revoked) await s.update("decisions", d.id, { revoked: true });
  const d = { id: uid(), competition_id: competitionId, ...input, note: input.note.trim(), decided_by: actor.display_name, decided_at: now(), revoked: false };
  await s.insert("decisions", [d]);
  await audit(actor, "decision.create", "decision", d.id, null, d, competitionId);
}

export async function revokeDecision(actor: Actor, id: string) {
  const s = getStore();
  const d = (await s.get("decisions", id)) ?? fail("Karar bulunamadı");
  await s.update("decisions", id, { revoked: true });
  await audit(actor, "decision.revoke", "decision", id, d, { revoked: true }, d.competition_id);
}

// ------------------------------------------------------------ HAFTALIK SIRALAMA
export async function publishSnapshot(actor: Actor, competitionId: string, label: string) {
  if (!label.trim()) fail("Hafta etiketi zorunlu");
  const ds = await loadDataset(competitionId);
  const today = todayIso();
  const data = computeStandings(ds, today);
  const d = new Date(today + "T00:00:00Z");
  d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7));
  const snap = { id: uid(), competition_id: competitionId, label: label.trim(), week_start: d.toISOString().slice(0, 10), published_at: now(), published_by: actor.display_name, archived: false, data };
  const s = getStore();
  // Önceki yayınlar otomatik arşivlenir — en son yayın "güncel resmi haftalık sıralama"dır
  for (const old of await s.list("ranking_snapshots", { competition_id: competitionId })) if (!old.archived) await s.update("ranking_snapshots", old.id, { archived: true });
  await s.insert("ranking_snapshots", [snap]);
  await audit(actor, "ranking.publish", "ranking_snapshot", snap.id, null, { label: snap.label }, competitionId);
}

export async function deleteSnapshot(actor: Actor, id: string) {
  const s = getStore();
  const snap = (await s.get("ranking_snapshots", id)) ?? fail("Yayın bulunamadı");
  await s.remove("ranking_snapshots", id);
  await audit(actor, "ranking.delete", "ranking_snapshot", id, { label: snap.label }, null, snap.competition_id);
}

// ------------------------------------------------------------ YARIŞMA & KURALLAR
export async function updateCompetition(actor: Actor, id: string, input: { name: string; start_date: string; end_date: string; status: Competition["status"]; rules: CompetitionRules; leagues: Pick<League, "id" | "name" | "min_revenue" | "prize" | "color" | "sort_order" | "code">[] }) {
  const s = getStore();
  const before = (await s.get("competitions", id)) ?? fail("Yarışma bulunamadı");
  if (input.end_date < input.start_date) fail("Bitiş tarihi başlangıçtan önce olamaz");
  const r = input.rules;
  if (r.team.minTransactingRatio <= 0 || r.team.minTransactingRatio > 1) fail("İşlem oranı 0–100% arasında olmalı");
  if (input.status === "finalized" && todayIso() <= input.end_date) fail("Yarışma bitmeden sonuçlar kesinleştirilemez");
  const after = await s.update("competitions", id, {
    name: input.name, start_date: input.start_date, end_date: input.end_date, status: input.status, rules: r,
    finalized_at: input.status === "finalized" ? before.finalized_at ?? now() : null,
  });
  const existing = await s.list("leagues", { competition_id: id });
  for (const l of input.leagues) {
    if (!l.name.trim()) continue;
    if (l.id && existing.some((e) => e.id === l.id)) await s.update("leagues", l.id, { name: l.name, min_revenue: l.min_revenue, prize: l.prize, color: l.color, sort_order: l.sort_order, code: l.code });
    else await s.insert("leagues", [{ ...l, id: uid(), competition_id: id }]);
  }
  await audit(actor, "competition.update", "competition", id, { ...before, leagues: existing }, { ...after, leagues: input.leagues }, id);
}

export async function deleteLeague(actor: Actor, id: string) {
  const s = getStore();
  const l = (await s.get("leagues", id)) ?? fail("Lig bulunamadı");
  if ((await s.list("participations", { league_id: id })).length) fail("Bu ligde danışman var; önce danışmanları başka lige atayın");
  await s.remove("leagues", id);
  await audit(actor, "league.delete", "league", id, l, null, l.competition_id);
}
