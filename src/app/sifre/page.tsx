import { AppHeader } from "@/components/AppHeader";
import { requireUser } from "@/lib/auth/session";
import { PasswordForm } from "./PasswordForm";
import { displayLogin } from "@/lib/format";

export const dynamic = "force-dynamic";
export default async function PasswordPage({ searchParams }: { searchParams: Promise<{ ilk?: string }> }) {
  const user = await requireUser({ allowMustChange: true });
  const first = user.mustChange || (await searchParams).ilk === "1";
  return (
    <>
      <AppHeader user={user} />
      <main className="mx-auto max-w-md px-4 py-10">
        <div className="card-gold p-6">
          <h1 className="h-display mb-1 text-2xl font-bold">Şifre değiştir</h1>
          <p className="mb-3 text-sm text-white/60">Kullanıcı: <b>{displayLogin(user.email)}</b></p>
          {first && <p className="mb-5 rounded-lg border border-gold-500/40 bg-gold-500/10 p-3 text-sm text-gold-200">Hoş geldiniz! Devam etmeden önce yönetimin verdiği başlangıç şifresini kendi şifrenizle değiştirin.</p>}
          <PasswordForm />
        </div>
      </main>
    </>
  );
}
