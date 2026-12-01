import "server-only";
import { headers } from "next/headers";
import { getStore } from "../data";
import type { SessionUser } from "../auth/session";

const recent = new Map<string, number>();
const THROTTLE_MS = 10 * 60 * 1000; // aynı kişi + aynı ekran 10 dakikada bir kez kaydedilir

/** Giriş ve ekran görüntüleme kaydı. Hata olsa bile sayfayı asla bozmaz. */
export async function logAccess(user: SessionUser | null, event: "login" | "view", path?: string | null) {
  if (!user) return;
  try {
    const p = path ?? (await headers()).get("x-pathname") ?? null;
    if (event === "view") {
      if (user.role === "admin") return; // yöneticinin kendi gezintisi kaydedilmez
      const key = `${user.id}:${p}`;
      const last = recent.get(key) ?? 0;
      if (Date.now() - last < THROTTLE_MS) return;
      recent.set(key, Date.now());
    }
    await getStore().insert("access_log", [{
      id: crypto.randomUUID(), user_id: user.id, user_name: user.display_name, role: user.role, event, path: p, at: new Date().toISOString(),
    }]);
  } catch {
    /* kayıt tutulamazsa (ör. tablo henüz yok) sessizce geç */
  }
}
