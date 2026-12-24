import Link from "next/link";
import { redirect } from "next/navigation";
import { AppHeader } from "@/components/AppHeader";
import { ActionForm } from "@/components/ActionForm";
import { ListingFields } from "@/components/ListingForm";
import { ReadOnlyProvider } from "@/components/ReadOnly";
import { SectionTitle } from "@/components/ui";
import { requireUser } from "@/lib/auth/session";
import { getStore } from "@/lib/data";
import { dateTr, tl } from "@/lib/format";
import { currentCompetition } from "@/lib/services/competition";
import { listListings } from "@/lib/services/listings";
import { addDays } from "@/lib/listings";
import { todayIso } from "@/lib/config";
import { saveListingAction } from "./actions";

export const dynamic = "force-dynamic";
const STATUS: Record<string, [string, string]> = { active: ["Aktif", "bg-emerald-500/15 text-emerald-300"], closed: ["Satıldı / kiralandı", "bg-gold-500/20 text-gold-200"], passive: ["Pasif", "bg-white/10 text-white/60"] };

export default async function ListingsPage({ searchParams }: { searchParams: Promise<{ danisman?: string; durum?: string }> }) {
  const user = await requireUser();
  if (user.role === "observer") redirect("/admin");
  const sp = await searchParams;
  const comp = await currentCompetition();
  const s = getStore();
  const staff = user.role !== "consultant";
  const [all, consultants, reports] = await Promise.all([listListings(user), s.list("consultants"), s.list("listing_reports")]);
  const cname = (id: string) => consultants.find((c) => c.id === id)?.full_name ?? "?";
  const weekAgo = addDays(todayIso(), -7);
  const lastReport = (id: string) => reports.filter((r) => r.listing_id === id).sort((a, b) => (a.created_at < b.created_at ? 1 : -1))[0];
  const rows = all
    .filter((l) => (!sp.danisman || l.consultant_id === sp.danisman) && (sp.durum ? l.status === sp.durum : l.status !== "passive"))
    .sort((a, b) => (a.status === b.status ? (a.updated_at < b.updated_at ? 1 : -1) : a.status === "active" ? -1 : 1));
  const dueCount = rows.filter((l) => l.status === "active" && (!lastReport(l.id) || lastReport(l.id).created_at.slice(0, 10) < weekAgo)).length;

  return (
    <>
      <AppHeader user={user} competitionName={comp?.name} />
      <ReadOnlyProvider readOnly={user.role === "viewer"}>
        <main className="mx-auto max-w-6xl space-y-6 px-4 py-6">
          <section className="card-gold p-5">
            <SectionTitle kicker="Mal sahibine haftalık rapor" title={staff ? "İlanlar" : "İlanlarım"} />
            <p className="text-sm text-white/70">İlanınız için yaptığınız her işi (çekim, paylaşım, yer gösterme, arama, teklif…) kaydedin; haftalık raporu tek dokunuşla oluşturup mal sahibine WhatsApp ile gönderin.</p>
            {dueCount > 0 && <div className="mt-3 rounded-lg border border-gold-500/40 bg-gold-500/10 px-3 py-2 text-sm text-gold-200">📋 {dueCount} aktif ilanın bu hafta raporu henüz gönderilmedi.</div>}
          </section>

          {staff && (
            <form className="card flex flex-wrap items-end gap-2 p-3 text-sm">
              <div><label className="label">Danışman</label><select name="danisman" defaultValue={sp.danisman ?? ""} className="input max-w-xs"><option value="">Tümü</option>{[...consultants].sort((a, b) => a.full_name.localeCompare(b.full_name, "tr")).map((c) => <option key={c.id} value={c.id}>{c.full_name}</option>)}</select></div>
              <div><label className="label">Durum</label><select name="durum" defaultValue={sp.durum ?? ""} className="input"><option value="">Aktif + satılan</option><option value="active">Aktif</option><option value="closed">Satıldı / kiralandı</option><option value="passive">Pasif</option></select></div>
              <button className="btn-ghost btn-sm">Filtrele</button>
            </form>
          )}

          <section className="grid gap-3 md:grid-cols-2">
            {rows.map((l) => {
              const lr = lastReport(l.id);
              const due = l.status === "active" && (!lr || lr.created_at.slice(0, 10) < weekAgo);
              return (
                <Link key={l.id} href={`/ilanlar/${l.id}`} className="card block p-4 transition hover:border-gold-500/50">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="truncate text-lg font-bold">{l.title}</div>
                      <div className="text-xs text-white/50">{l.kind === "rent" ? "Kiralık" : "Satılık"}{l.district ? ` · ${l.district}` : ""}{l.portfolio_no ? ` · ${l.portfolio_no}` : ""}</div>
                      {staff && <div className="mt-0.5 text-xs text-gold-300">{cname(l.consultant_id)}</div>}
                    </div>
                    <span className={`badge shrink-0 ${STATUS[l.status][1]}`}>{STATUS[l.status][0]}</span>
                  </div>
                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-sm">
                    <span className="font-semibold text-gold-200">{l.price ? tl(l.price) : "Fiyat girilmedi"}</span>
                    <span className={due ? "text-crimson-400" : "text-white/50"}>{lr ? `Son rapor: ${dateTr(lr.created_at.slice(0, 10))}` : "Henüz rapor yok"}{due ? " · rapor zamanı" : ""}</span>
                  </div>
                </Link>
              );
            })}
            {rows.length === 0 && <div className="card p-6 text-center text-white/50 md:col-span-2">Henüz ilan yok. Aşağıdan ilk ilanınızı ekleyin.</div>}
          </section>

          {user.role !== "viewer" && (
            <section className="card p-5">
              <SectionTitle kicker="Yeni" title="İlan ekle" />
              <ActionForm action={saveListingAction} className="space-y-3">
                <ListingFields consultants={user.role === "admin" ? [...consultants].sort((a, b) => a.full_name.localeCompare(b.full_name, "tr")).map((c) => ({ id: c.id, name: c.full_name })) : undefined} />
                <button className="btn-gold">İlanı ekle</button>
              </ActionForm>
            </section>
          )}
        </main>
      </ReadOnlyProvider>
    </>
  );
}
