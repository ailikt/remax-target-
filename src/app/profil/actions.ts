"use server";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { getSessionUser } from "@/lib/auth/session";
import { getStore } from "@/lib/data";
import { audit } from "@/lib/services/audit";
import { normalizePhone, PROFILE_SKIP_COOKIE } from "@/lib/profile";

export type ProfileState = { ok?: string; error?: string; at?: number } | null;

const err = (error: string): ProfileState => ({ error, at: Date.now() });

/** Danışman yalnızca KENDİ profilini (fotoğraf, doğum günü, e-posta, telefon) günceller. */
export async function saveProfileAction(_: ProfileState, fd: FormData): Promise<ProfileState> {
  const u = await getSessionUser();
  if (!u || u.role !== "consultant" || !u.consultant_id) return err("Bu sayfa yalnızca danışman hesabıyla kullanılabilir.");
  const s = getStore();
  const before = await s.get("consultants", u.consultant_id);
  if (!before) return err("Danışman kaydınız bulunamadı. Lütfen yönetimle iletişime geçin.");

  const day = Number(fd.get("day"));
  const month = Number(fd.get("month"));
  if (!(Number.isInteger(day) && Number.isInteger(month) && month >= 1 && month <= 12 && day >= 1 && day <= new Date(Date.UTC(2000, month, 0)).getUTCDate()))
    return err("Doğum gününüz için geçerli bir gün ve ay seçin.");
  const birth_date = `2000-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;

  const email = String(fd.get("email") ?? "").trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email) || email.length > 120) return err("Geçerli bir e-posta adresi yazın (ör. ad.soyad@remax.com.tr).");

  const phone = normalizePhone(String(fd.get("phone") ?? ""));
  if (!phone) return err("Geçerli bir cep telefonu yazın (ör. 0532 123 45 67).");

  let photo_url = before.photo_url;
  const photo = fd.get("photo");
  if (photo instanceof File && photo.size > 0) {
    if (!photo.type.startsWith("image/")) return err("Fotoğraf olarak yalnızca görsel yükleyebilirsiniz.");
    if (photo.size > 6 * 1024 * 1024) return err("Fotoğraf çok büyük (en fazla 6 MB).");
    const ext = (photo.type.split("/")[1] || "jpg").replace("jpeg", "jpg").replace(/[^a-z0-9]/g, "");
    photo_url = await s.saveFile("avatars", `${u.consultant_id}-${Date.now()}.${ext}`, Buffer.from(await photo.arrayBuffer()), photo.type);
  }
  if (!photo_url) return err("Lütfen bir profil fotoğrafı ekleyin.");

  const lic = String(fd.get("license_no") ?? "").trim().slice(0, 40);
  if (lic && !/^[0-9A-Za-z./ -]+$/.test(lic)) return err("Yetki belgesi numarasında yalnızca rakam, harf ve - kullanın.");
  const after = { birth_date, email, phone, photo_url, ...(lic !== (before.license_no ?? "") ? { license_no: lic || null } : {}) };
  await s.update("consultants", u.consultant_id, after);
  await audit(u, "consultant.profile_self", "consultant", u.consultant_id,
    { birth_date: before.birth_date ?? null, email: before.email, phone: before.phone, photo_url: before.photo_url }, after, null);
  revalidatePath("/", "layout");
  return { ok: "Profiliniz kaydedildi. Teşekkürler! ✅", at: Date.now() };
}

/** "Daha sonra" — bir gün boyunca profil sayfası otomatik açılmaz */
export async function skipProfileAction() {
  (await cookies()).set(PROFILE_SKIP_COOKIE, "1", { maxAge: 60 * 60 * 24, path: "/", httpOnly: true, sameSite: "lax" });
  redirect("/panel");
}
