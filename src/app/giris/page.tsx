import { ThemeToggle } from "@/components/ThemeToggle";
import { redirect } from "next/navigation";
import { Crest } from "@/components/Brand";
import { getSessionUser } from "@/lib/auth/session";
import { isDemo } from "@/lib/config";
import { DEMO_ADMIN_EMAIL, DEMO_PASSWORD } from "@/lib/data/demo-seed";
import { LoginForm } from "./LoginForm";

export const dynamic = "force-dynamic";
export default async function LoginPage() {
  const u = await getSessionUser();
  if (u) redirect(u.role !== "consultant" ? "/admin" : "/panel");
  return (
    <main className="relative flex min-h-screen items-center justify-center p-4">
      <ThemeToggle className="absolute right-4 top-4" />
      <div className="w-full max-w-md">
        <div className="mb-8 text-center">
          <Crest className="mx-auto h-20 w-20" />
          <h1 className="h-display mt-4 text-4xl font-bold"><span className="gold-text">TARGET</span> LEAGUE</h1>
          <p className="mt-2 text-xs font-semibold uppercase tracking-[.3em] text-white/50">RE/MAX Target İzmir · Şampiyonlar Sezonu</p>
        </div>
        <div className="card-gold p-6">
          <LoginForm demo={isDemo() ? { admin: DEMO_ADMIN_EMAIL, consultant: "tl001@demo.targetleague", password: DEMO_PASSWORD } : null} />
        </div>
      </div>
    </main>
  );
}
