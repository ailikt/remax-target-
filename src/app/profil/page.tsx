import { redirect } from "next/navigation";
import { AppHeader } from "@/components/AppHeader";
import { ProfileForm } from "@/components/ProfileForm";
import { requireUser } from "@/lib/auth/session";
import { getStore } from "@/lib/data";
import { currentCompetition } from "@/lib/services/competition";
import { missingProfileFields } from "@/lib/profile";
import { skipProfileAction } from "./actions";

export const dynamic = "force-dynamic";

export default async function ProfilePage() {
  const user = await requireUser();
  if (user.role !== "consultant" || !user.consultant_id) redirect("/admin");
  const c = await getStore().get("consultants", user.consultant_id);
  if (!c) redirect("/panel");
  const comp = await currentCompetition();
  const missing = missingProfileFields(c);
  const first = missing.length > 0;
  return (
    <>
      <AppHeader user={user} competitionName={comp?.name} />
      <main className="mx-auto max-w-lg px-4 py-8">
        <div className="card-gold p-6">
          <div className="mb-6 text-center">
            <div className="text-sm font-semibold uppercase tracking-widest text-gold-300">Profilim</div>
            <h1 className="h-display mt-1 text-3xl font-bold">{first ? `Hoş geldiniz, ${c.full_name.split(" ")[0]}!` : c.full_name}</h1>
            <p className="mt-2 text-sm text-white/60">
              {first ? <>Lütfen profilinizi tamamlayın. Eksik: <b className="text-gold-300">{missing.join(", ")}</b></> : "Bilgilerinizi istediğiniz zaman buradan güncelleyebilirsiniz."}
            </p>
          </div>
          <ProfileForm name={c.full_name} photoUrl={c.photo_url} birthDate={c.birth_date ?? null} email={c.email} phone={c.phone} licenseNo={c.license_no ?? null} first={first} />
        </div>
        {first && (
          <form action={skipProfileAction} className="mt-4 text-center">
            <button className="text-sm text-white/40 underline hover:text-white/70">Daha sonra tamamlayacağım</button>
          </form>
        )}
      </main>
    </>
  );
}
