"use client";
import { useActionState } from "react";
import { Flash } from "@/components/ui";
import { changePasswordAction } from "./actions";

export function PasswordForm() {
  const [state, action, pending] = useActionState(changePasswordAction, null);
  return (
    <form action={action} className="space-y-3">
      <div><label className="label" htmlFor="current">Mevcut şifre</label><input id="current" name="current" type="password" required autoComplete="current-password" className="input" /></div>
      <div><label className="label" htmlFor="next">Yeni şifre (en az 6 karakter)</label><input id="next" name="next" type="password" required minLength={6} autoComplete="new-password" className="input" /></div>
      <div><label className="label" htmlFor="confirm">Yeni şifre (tekrar)</label><input id="confirm" name="confirm" type="password" required minLength={6} autoComplete="new-password" className="input" /></div>
      <button className="btn-gold w-full" disabled={pending}>{pending ? "Kaydediliyor…" : "Şifreyi değiştir"}</button>
      <Flash msg={state} />
    </form>
  );
}
