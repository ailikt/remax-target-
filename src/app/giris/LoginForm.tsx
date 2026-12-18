"use client";
import { useActionState } from "react";
import { loginAction } from "./actions";

export function LoginForm({ demo }: { demo: { admin: string; consultant: string; password: string } | null }) {
  const [state, action, pending] = useActionState(loginAction, null);
  return (
    <form action={action} className="space-y-4">
      <div>
        <label className="label" htmlFor="email">Kullanıcı adı veya e-posta</label>
        <input id="email" name="email" type="text" required autoComplete="username" autoCapitalize="none" autoCorrect="off" spellCheck={false} placeholder="ör. alifaruk" className="input" defaultValue={demo?.admin ?? ""} />
      </div>
      <div>
        <label className="label" htmlFor="password">Şifre</label>
        <input id="password" name="password" type="password" required autoComplete="current-password" className="input" defaultValue={demo?.password ?? ""} />
      </div>
      {state?.error && <p role="alert" className="text-sm text-crimson-400">{state.error}</p>}
      <button className="btn-gold w-full py-3 text-base" disabled={pending}>{pending ? "Giriş yapılıyor…" : "Giriş Yap"}</button>
      <p className="text-center text-sm"><a href="/sifremi-unuttum" className="text-gold-300 underline">Şifremi unuttum</a></p>
      {demo && (
        <div className="rounded-lg border border-gold-500/30 bg-gold-500/5 p-3 text-xs text-white/70">
          <div className="mb-1 font-semibold text-gold-300">DEMO MODU — kurgusal veriler</div>
          <div>Yönetici: <code>{demo.admin}</code></div>
          <div>Danışman: <code>{demo.consultant}</code> (tl001 … tl028)</div>
          <div>Şifre (tümü): <code>{demo.password}</code></div>
        </div>
      )}
    </form>
  );
}
