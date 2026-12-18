"use client";
import { useActionState } from "react";
import { Flash } from "@/components/ui";
import { requestResetAction } from "./actions";

export function ResetForm() {
  const [state, action, pending] = useActionState(requestResetAction, null);
  if (state?.ok) return <Flash msg={state} />;
  return (
    <form action={action} className="space-y-4">
      <div>
        <label className="label" htmlFor="login">Kullanıcı adı veya e-posta</label>
        <input id="login" name="login" required autoCapitalize="none" autoCorrect="off" spellCheck={false} placeholder="ör. alifaruk" className="input" />
        <p className="mt-1 text-xs text-white/40">Kullanıcı adınız: adınız + soyadınız, bitişik, küçük harf, Türkçe karakter olmadan.</p>
      </div>
      <button className="btn-gold w-full py-3" disabled={pending}>{pending ? "Gönderiliyor…" : "Şifre sıfırlama talebi gönder"}</button>
      <Flash msg={state} />
    </form>
  );
}
