"use server";
import { headers } from "next/headers";
import { getStore } from "@/lib/data";
import { loginEmail } from "@/lib/format";

const recent = new Map<string, number[]>();

/**
 * Şifre sıfırlama talebi. Kullanıcı adının var olup olmadığı DIŞARIYA SÖYLENMEZ (her durumda aynı yanıt).
 * Basit kötüye kullanım koruması: IP başına saatte 5 talep; aynı hesap için bekleyen talep tekrarlanmaz.
 */
export async function requestResetAction(_: unknown, fd: FormData): Promise<{ ok?: string; error?: string }> {
  const id = String(fd.get("login") ?? "").trim();
  if (id.length < 3) return { error: "Kullanıcı adınızı veya e-postanızı yazın." };
  const ip = (await headers()).get("x-forwarded-for")?.split(",")[0]?.trim() || "?";
  const now = Date.now();
  const hits = (recent.get(ip) ?? []).filter((t) => now - t < 3600_000);
  if (hits.length >= 5) return { error: "Çok fazla deneme yapıldı. Lütfen daha sonra tekrar deneyin veya yönetime doğrudan yazın." };
  recent.set(ip, [...hits, now]);
  const done = { ok: "Talebiniz yönetime iletildi. Yönetim size kısa süre içinde geçici bir şifre iletecek; onunla giriş yapıp kendi şifrenizi belirleyeceksiniz." };
  try {
    const s = getStore();
    const [p] = await s.list("profiles", { email: loginEmail(id) });
    if (!p) return done;
    const pending = (await s.list("reset_requests", { profile_id: p.id })).some((r) => r.status === "pending");
    if (!pending) {
      await s.insert("reset_requests", [{
        id: crypto.randomUUID(), profile_id: p.id, login: id.toLowerCase(), display_name: p.display_name, status: "pending",
        created_at: new Date().toISOString(), handled_by: null, handled_at: null,
      }]);
    }
  } catch {
    /* tablo yoksa da aynı yanıt */
  }
  return done;
}
