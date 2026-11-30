import { AppHeader } from "@/components/AppHeader";
import { requireUser } from "@/lib/auth/session";
import { PasswordForm } from "./PasswordForm";

export const dynamic = "force-dynamic";
export default async function PasswordPage() {
  const user = await requireUser();
  return (
    <>
      <AppHeader user={user} />
      <main className="mx-auto max-w-md px-4 py-10">
        <div className="card-gold p-6">
          <h1 className="h-display mb-1 text-2xl font-bold">Şifre değiştir</h1>
          <p className="mb-5 text-sm text-white/60">{user.email}</p>
          <PasswordForm />
        </div>
      </main>
    </>
  );
}
