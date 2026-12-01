import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { SignJWT, jwtVerify } from "jose";
import bcrypt from "bcryptjs";
import { dataMode } from "../config";
import { getStore } from "../data";
import type { Profile } from "../types";
import { loginEmail } from "../format";
import { supabaseAuthClient } from "../supabase/server";

const COOKIE = "tl_session";

function secret() {
  const s = process.env.SESSION_SECRET || (dataMode() === "demo" ? "target-league-demo-secret-change-me-please" : "");
  if (s.length < 32) throw new Error("SESSION_SECRET en az 32 karakter olmalı");
  return new TextEncoder().encode(s);
}

export type SessionUser = Pick<Profile, "id" | "email" | "role" | "consultant_id" | "display_name"> & { mustChange?: boolean };

export async function getSessionUser(): Promise<SessionUser | null> {
  const store = getStore();
  if (dataMode() === "supabase") {
    const sb = await supabaseAuthClient();
    const { data } = await sb.auth.getUser();
    if (!data.user) return null;
    const p = await store.get("profiles", data.user.id);
    return p ? { id: p.id, email: p.email, role: p.role, consultant_id: p.consultant_id, display_name: p.display_name, mustChange: !!data.user.user_metadata?.must_change } : null;
  }
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, secret());
    const p = await store.get("profiles", String(payload.sub));
    return p ? { id: p.id, email: p.email, role: p.role, consultant_id: p.consultant_id, display_name: p.display_name, mustChange: !!p.must_change } : null;
  } catch {
    return null;
  }
}

export async function signIn(email: string, password: string): Promise<string | null> {
  email = loginEmail(email);
  if (dataMode() === "supabase") {
    const sb = await supabaseAuthClient();
    const { error } = await sb.auth.signInWithPassword({ email, password });
    return error ? "Kullanıcı adı / e-posta veya şifre hatalı." : null;
  }
  const [p] = await getStore().list("profiles", { email });
  if (!p?.password_hash || !(await bcrypt.compare(password, p.password_hash))) return "Kullanıcı adı / e-posta veya şifre hatalı.";
  const token = await new SignJWT({ role: p.role }).setProtectedHeader({ alg: "HS256" }).setSubject(p.id).setIssuedAt().setExpirationTime("12h").sign(secret());
  (await cookies()).set(COOKIE, token, { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge: 60 * 60 * 12 });
  return null;
}

export async function signOut() {
  if (dataMode() === "supabase") await (await supabaseAuthClient()).auth.signOut();
  (await cookies()).delete(COOKIE);
}

export async function requireUser(opts?: { allowMustChange?: boolean }): Promise<SessionUser> {
  const u = await getSessionUser();
  if (!u) redirect("/giris");
  // İlk girişte ortak başlangıç şifresi değiştirilmeden panele geçilemez
  if (u.mustChange && !opts?.allowMustChange) redirect("/sifre?ilk=1");
  return u;
}

/** Tüm yönetim verisini görebilen ve rapor/belge indirebilenler */
export const isStaff = (u: Pick<SessionUser, "role"> | null | undefined) => u?.role === "admin" || u?.role === "viewer";
/** Yönetim paneline girebilenler (izleyici dahil; izleyici yalnızca ana ekranları görür) */
export const canViewAdmin = (u: Pick<SessionUser, "role"> | null | undefined) => isStaff(u) || u?.role === "observer";
/** İzleyicinin girebileceği yönetim sayfaları */
export const OBSERVER_ADMIN_PATHS = ["/admin", "/admin/takimlar"];

/** Yönetim paneline giriş: yönetici veya broker (salt okunur) */
export async function requireAdmin(): Promise<SessionUser> {
  const u = await requireUser();
  if (!canViewAdmin(u)) redirect("/panel");
  return u;
}

/** Server action/API içinde: yetkisizse hata fırlatır */
export async function assertAdmin(): Promise<SessionUser> {
  const u = await getSessionUser();
  if (!u || u.role !== "admin") throw new Error("Bu işlem için yönetici yetkisi gerekli.");
  return u;
}
