import Link from "next/link";
import { Wordmark } from "./Brand";
import { Watermark } from "./Watermark";
import { TodayBanner } from "./TodayBanner";
import { ThemeToggle } from "./ThemeToggle";
import { ReportReminderBanner } from "./ReportReminderBanner";
import { logAccess } from "@/lib/services/access";
import { logoutAction } from "@/app/giris/actions";
import type { SessionUser } from "@/lib/auth/session";
import { isDemo } from "@/lib/config";

export async function AppHeader({ user, competitionName }: { user: SessionUser; competitionName?: string }) {
  await logAccess(user, "view");
  const links = user.role !== "consultant"
    ? [["/admin", "Yönetim"], ["/siralama", "🏆 Yarışma"], ["/performans", "📊 Performans"], ...(user.role === "observer" ? [] : [["/ilanlar", "🏠 İlanlar"]]), ["/panel", "Danışman Görünümü"], ["/tv", "TV Modu"]]
    : [["/panel", "Panelim"], ["/siralama", "🏆 Yarışma"], ["/performans", "📊 Performans"], ["/ilanlar", "🏠 İlanlarım"], ["/profil", "Profilim"], ["/tv", "TV Modu"]];
  return (
    <>
    {user.role === "observer" && <Watermark text={`GİZLİ · ${user.display_name} · ${new Date().toLocaleDateString("tr-TR", { timeZone: "Europe/Istanbul" })}`} />}
    <header className="no-print sticky top-0 z-30 border-b border-white/10 bg-navy-950/85 backdrop-blur">
      {isDemo() && <div className="bg-gradient-to-r from-crimson-600 via-crimson-500 to-crimson-600 py-1 text-center text-[11px] font-bold uppercase tracking-widest">Demo modu · Kurgusal veriler · Gerçek verilerden ayrıdır</div>}
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3">
        <Link href="/" className="flex items-center gap-4">
          <Wordmark />
          {competitionName && <span className="hidden border-l border-white/15 pl-4 text-sm font-semibold text-gold-300 md:block">{competitionName}</span>}
        </Link>
        <nav className="flex flex-wrap items-center gap-1 text-sm">
          {links.map(([href, label]) => (
            <Link key={href} href={href} className="rounded-lg px-3 py-1.5 font-semibold text-white/80 hover:bg-white/10 hover:text-white">{label}</Link>
          ))}
          {user.role === "viewer" && <span className="badge mx-1 bg-royal-500/20 text-royal-400">Broker · salt okunur</span>}
          {user.role === "observer" && <span className="badge mx-1 bg-white/10 text-white/70">İzleyici</span>}
          <Link href="/sifre" title="Şifre değiştir" className="mx-2 text-xs text-white/50 hover:text-gold-300"><span className="hidden sm:inline">{user.display_name} · </span>Şifre</Link>
          <ThemeToggle className="mx-1" />
          <form action={logoutAction}><button className="btn-ghost btn-sm">Çıkış</button></form>
        </nav>
      </div>
      <ReportReminderBanner user={user} />
      <TodayBanner selfId={user.consultant_id} />
    </header>
    </>
  );
}
