"use server";
import { redirect } from "next/navigation";
import { getSessionUser, signIn, signOut } from "@/lib/auth/session";

export async function loginAction(_: unknown, fd: FormData) {
  const err = await signIn(String(fd.get("email") ?? ""), String(fd.get("password") ?? ""));
  if (err) return { error: err };
  const u = await getSessionUser();
  redirect(u && u.role !== "consultant" ? "/admin" : "/panel");
}

export async function logoutAction() {
  await signOut();
  redirect("/giris");
}
