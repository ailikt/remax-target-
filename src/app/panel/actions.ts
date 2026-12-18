"use server";
import { getSessionUser } from "@/lib/auth/session";
import { getStore } from "@/lib/data";
import { audit } from "@/lib/services/audit";

export type BirthdayState = { ok?: string; error?: string; at?: number } | null;

/**
 * Danışman yalnızca KENDİ doğum gününü (gün + ay) girebilir. Yıl sorulmaz;
 * 2000 (artık yıl, 29 Şubat için) yer tutucu olarak saklanır ve hiçbir yerde gösterilmez.
 */
export async function saveOwnBirthdayAction(_: BirthdayState, fd: FormData): Promise<BirthdayState> {
  const u = await getSessionUser();
  if (!u || u.role !== "consultant" || !u.consultant_id) return { error: "Bu işlem yalnızca danışman hesabıyla yapılabilir.", at: Date.now() };
  const day = Number(fd.get("day"));
  const month = Number(fd.get("month"));
  const valid = Number.isInteger(day) && Number.isInteger(month) && month >= 1 && month <= 12 && day >= 1 && day <= new Date(Date.UTC(2000, month, 0)).getUTCDate();
  if (!valid) return { error: "Geçerli bir gün ve ay seçin.", at: Date.now() };
  const value = `2000-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
  const s = getStore();
  const before = await s.get("consultants", u.consultant_id);
  await s.update("consultants", u.consultant_id, { birth_date: value });
  await audit(u, "consultant.birthday_self", "consultant", u.consultant_id, { birth_date: before?.birth_date ?? null }, { birth_date: value }, null);
  // Sayfa yenilenmez: teşekkür mesajı ekranda kalsın; bir sonraki açılışta kutu görünmez
  return { ok: "Teşekkürler! Doğum gününüzde sizi kutlayacağız. 🎂", at: Date.now() };
}
