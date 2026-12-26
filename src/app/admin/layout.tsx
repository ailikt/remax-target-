import Link from "next/link";
import { AppHeader } from "@/components/AppHeader";
import { OBSERVER_ADMIN_PATHS, requireAdmin } from "@/lib/auth/session";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { currentCompetition, listCompetitions } from "@/lib/services/competition";
import { switchCompetitionAction } from "./actions";
import { ReadOnlyProvider } from "@/components/ReadOnly";

export const dynamic = "force-dynamic";

const NAV = [
  ["/admin", "Genel Bakış", "📊"],
  ["/admin/danismanlar", "Danışmanlar", "👤"],
  ["/admin/takimlar", "Takımlar", "🛡️"],
  ["/admin/ekip", "Ofis Ekibi", "🏢"],
  ["/admin/islemler", "İşlemler", "🧾"],
  ["/ilanlar", "İlan Raporları", "🏠"],
  ["/performans", "Yıllık Performans", "📊"],
  ["/admin/ciro", "Toplam Ciro", "💰"],
  ["/admin/aktarim", "Excel / CSV Aktarım", "📥"],
  ["/admin/referanslar", "Referanslar", "🤝"],
  ["/admin/kararlar", "Yönetim Kararları", "⚖️"],
  ["/admin/yayin", "Haftalık Yayın", "📣"],
  ["/admin/yarisma", "Yarışma & Kurallar", "🏆"],
  ["/admin/raporlar", "Raporlar", "📄"],
  ["/admin/kayitlar", "Değişiklik Kayıtları", "🕘"],
  ["/admin/girisler", "Giriş Kayıtları", "🔐"],
];

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const user = await requireAdmin();
  const observer = user.role === "observer";
  if (observer) {
    const path = (await headers()).get("x-pathname") ?? "/admin";
    if (!OBSERVER_ADMIN_PATHS.includes(path.replace(/\/$/, ""))) redirect("/admin");
  }
  const nav = observer ? NAV.filter(([href]) => OBSERVER_ADMIN_PATHS.includes(href)) : user.role === "admin" ? NAV : NAV.filter(([href]) => href !== "/admin/girisler");
  const comp = await currentCompetition();
  const all = await listCompetitions();
  return (
    <>
      <AppHeader user={user} competitionName={comp?.name} />
      <div className="mx-auto grid max-w-7xl grid-cols-1 gap-6 px-4 py-6 lg:grid-cols-[230px_1fr]">
        <aside className="no-print min-w-0 space-y-3">
          <form action={switchCompetitionAction} className="card p-3">
            <label className="label">Yarışma</label>
            <select name="id" defaultValue={comp?.id} className="input">
              {all.map((c) => <option key={c.id} value={c.id}>{c.name}{c.status === "draft" ? " (taslak)" : c.status === "finalized" ? " (kesin)" : ""}</option>)}
            </select>
            <button className="btn-ghost btn-sm mt-2 w-full">Değiştir</button>
          </form>
          <nav className="card flex min-w-0 max-w-full gap-1 overflow-x-auto p-2 lg:flex-col">
            {nav.map(([href, label, icon]) => (
              <Link key={href} href={href} className="flex shrink-0 items-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold text-white/80 hover:bg-white/10 hover:text-white">
                <span>{icon}</span>{label}
              </Link>
            ))}
          </nav>
        </aside>
        <main className="min-w-0 space-y-6">
          {observer && (
            <div className="rounded-xl border border-white/15 bg-white/5 px-4 py-3 text-sm text-white/70">👁 <b>İzleyici görünümü.</b> Ana ekranları görebilirsiniz; değişiklik yapılamaz, veri indirilemez. Bu ekrandaki bilgiler gizlidir.</div>
          )}
          {user.role === "viewer" && (
            <div className="rounded-xl border border-royal-500/40 bg-royal-500/10 px-4 py-3 text-sm text-royal-400">👁 <b>Salt okunur görünüm (Broker).</b> Tüm verileri ve raporları görebilirsiniz; değişiklik yapılamaz.</div>
          )}
          <ReadOnlyProvider readOnly={user.role !== "admin"}>{children}</ReadOnlyProvider>
        </main>
      </div>
    </>
  );
}
