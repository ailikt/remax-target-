"use server";
import { redirect } from "next/navigation";
import bcrypt from "bcryptjs";
import { getSessionUser } from "@/lib/auth/session";
import { dataMode } from "@/lib/config";
import { getStore } from "@/lib/data";
import { audit } from "@/lib/services/audit";
import { supabaseAuthClient } from "@/lib/supabase/server";

export async function changePasswordAction(_: unknown, fd: FormData): Promise<{ ok?: string; error?: string }> {
  const u = await getSessionUser();
  if (!u) return { error: "Oturum bulunamadı, tekrar giriş yapın." };
  const current = String(fd.get("current") ?? "");
  const next = String(fd.get("next") ?? "");
  if (next.length < 6) return { error: "Yeni şifre en az 6 karakter olmalı." };
  if (next !== String(fd.get("confirm") ?? "")) return { error: "Yeni şifreler birbiriyle aynı değil." };
  if (next === current) return { error: "Yeni şifre eskisinden farklı olmalı." };
  if (dataMode() === "supabase") {
    const sb = await supabaseAuthClient();
    const { error: e1 } = await sb.auth.signInWithPassword({ email: u.email, password: current });
    if (e1) return { error: "Mevcut şifre hatalı." };
    const { error } = await sb.auth.updateUser({ password: next, data: { must_change: false } });
    if (error) return { error: error.message };
  } else {
    const p = await getStore().get("profiles", u.id);
    if (!p?.password_hash || !(await bcrypt.compare(current, p.password_hash))) return { error: "Mevcut şifre hatalı." };
    await getStore().update("profiles", u.id, { password_hash: await bcrypt.hash(next, 10), must_change: false });
  }
  await audit(u, "account.password_change", "profile", u.id, null, null, null);
  if (u.mustChange) redirect(u.role !== "consultant" ? "/admin" : "/panel");
  return { ok: "Şifreniz değiştirildi." };
}
