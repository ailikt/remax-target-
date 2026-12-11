import Link from "next/link";
import { redirect } from "next/navigation";
import { SectionTitle } from "@/components/ui";
import { requireAdmin } from "@/lib/auth/session";
import { dataMode } from "@/lib/config";
import { getStore } from "@/lib/data";
import type { SupabaseStore } from "@/lib/data/supabase-store";
import { dateTimeTr, displayLogin } from "@/lib/format";

const ROLE: Record<string, [string, string]> = {
  admin: ["Yönetici", "bg-gold-500/15 text-gold-300"],
  viewer: ["Broker", "bg-royal-500/20 text-royal-400"],
  observer: ["İzleyici", "bg-white/10 text-white/70"],
  consultant: ["Danışman", "bg-emerald-500/10 text-emerald-300"],
};
const PAGE: Record<string, string> = {
  "/panel": "Danışman paneli", "/siralama": "Sıralamalar", "/admin": "Genel Bakış", "/admin/takimlar": "Takımlar",
  "/tv": "TV ekranı", "/giris": "Giriş", "/sifre": "Şifre değiştirme",
};
const pageName = (p: string | null) => (p ? PAGE[p] ?? p : "—");

export default async function AccessPage({ searchParams }: { searchParams: Promise<{ rol?: string; durum?: string; kisi?: string }> }) {
  const me = await requireAdmin();
  if (me.role !== "admin") redirect("/admin"); // yalnızca yönetici görür
  const sp = await searchParams;
  const s = getStore();
  const [profiles, logs] = await Promise.all([s.list("profiles"), s.list("access_log").catch(() => [])]);
  const lastSign = dataMode() === "supabase" ? await (s as SupabaseStore).lastSignIns().catch(() => ({} as Record<string, string | null>)) : {};
  const weekAgo = new Date(Date.now() - 7 * 86400000).toISOString();

  const rows = profiles.map((p) => {
    const mine = logs.filter((l) => l.user_id === p.id);
    const logins = mine.filter((l) => l.event === "login");
    const views = mine.filter((l) => l.event === "view");
    const lastLogin = [logins.map((l) => l.at).sort().pop() ?? null, lastSign[p.id] ?? null].filter(Boolean).sort().pop() ?? null;
    const lastSeen = mine.map((l) => l.at).sort().pop() ?? lastLogin;
    return { p, logins: logins.length, views: views.length, screens: new Set(views.map((v) => v.path)).size, lastLogin, lastSeen };
  });
  const filtered = rows
    .filter((r) => !sp.rol || r.p.role === sp.rol)
    .filter((r) => !sp.durum || (sp.durum === "hic" ? !r.lastLogin : sp.durum === "hafta" ? (r.lastSeen ?? "") >= weekAgo : true))
    .sort((a, b) => (b.lastSeen ?? "").localeCompare(a.lastSeen ?? "") || a.p.display_name.localeCompare(b.p.display_name, "tr"));
  const never = rows.filter((r) => !r.lastLogin);
  const consultantsNever = never.filter((r) => r.p.role === "consultant");
  const activeWeek = rows.filter((r) => (r.lastSeen ?? "") >= weekAgo).length;
  const person = sp.kisi ? profiles.find((p) => p.id === sp.kisi) : null;
  const stream = (person ? logs.filter((l) => l.user_id === person.id) : logs).sort((a, b) => (a.at < b.at ? 1 : -1)).slice(0, person ? 300 : 60);

  return (
    <>
      <div>
        <div className="text-[11px] font-bold uppercase tracking-[.25em] text-gold-400">Yalnızca yönetici görür</div>
        <h1 className="h-display text-3xl font-bold">Giriş Kayıtları</h1>
        <p className="mt-1 text-sm text-white/50">Kimin ne zaman giriş yaptığı ve hangi ekranlara baktığı. Aynı kişinin aynı ekranı 10 dakika içinde tekrar açması tek kayıt sayılır. Yöneticinin kendi gezintisi kaydedilmez.</p>
      </div>

      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[
          ["Toplam kullanıcı", rows.length],
          ["En az bir kez giriş yapan", rows.length - never.length],
          ["Hiç giriş yapmamış danışman", consultantsNever.length],
          ["Son 7 günde aktif", activeWeek],
        ].map(([l, v]) => (
          <div key={String(l)} className="card p-4"><div className="text-[11px] font-semibold uppercase tracking-wider text-white/50">{l}</div><div className="mt-1 font-display text-3xl font-bold text-gold-200">{v}</div></div>
        ))}
      </section>

      {consultantsNever.length > 0 && (
        <section className="card p-5">
          <SectionTitle kicker="Hatırlatma gönderin" title="Henüz hiç giriş yapmamış danışmanlar" />
          <div className="flex flex-wrap gap-2">
            {consultantsNever.sort((a, b) => a.p.display_name.localeCompare(b.p.display_name, "tr")).map((r) => (
              <span key={r.p.id} className="badge bg-crimson-500/10 text-crimson-400">{r.p.display_name} · <span className="font-mono">{displayLogin(r.p.email)}</span></span>
            ))}
          </div>
        </section>
      )}

      <section className="card p-5">
        <SectionTitle kicker={`${filtered.length} kullanıcı`} title="Kullanıcılar" />
        <form className="mb-4 flex flex-wrap gap-2">
          <select name="rol" defaultValue={sp.rol ?? ""} className="input max-w-[180px]">
            <option value="">Tüm roller</option><option value="consultant">Danışman</option><option value="viewer">Broker</option><option value="observer">İzleyici</option><option value="admin">Yönetici</option>
          </select>
          <select name="durum" defaultValue={sp.durum ?? ""} className="input max-w-[220px]">
            <option value="">Tümü</option><option value="hafta">Son 7 günde aktif</option><option value="hic">Hiç giriş yapmamış</option>
          </select>
          <button className="btn-gold">Filtrele</button><Link href="/admin/girisler" className="btn-ghost">Temizle</Link>
        </form>
        <div className="overflow-x-auto">
          <table className="table">
            <thead><tr><th>Kullanıcı</th><th>Rol</th><th>Son giriş</th><th className="text-right">Giriş</th><th>Son görülme</th><th className="text-right">Ekran görüntüleme</th><th></th></tr></thead>
            <tbody>
              {filtered.map((r) => (
                <tr key={r.p.id}>
                  <td><div className="font-semibold">{r.p.display_name}</div><div className="font-mono text-[11px] text-white/40">{displayLogin(r.p.email)}</div></td>
                  <td><span className={`badge ${ROLE[r.p.role]?.[1] ?? ""}`}>{ROLE[r.p.role]?.[0] ?? r.p.role}</span></td>
                  <td className="whitespace-nowrap text-sm">{r.lastLogin ? dateTimeTr(r.lastLogin) : <span className="text-crimson-400">Hiç giriş yapmadı</span>}</td>
                  <td className="text-right">{r.logins}</td>
                  <td className="whitespace-nowrap text-sm">{dateTimeTr(r.lastSeen)}</td>
                  <td className="text-right">{r.views}{r.screens ? <span className="text-white/40"> ({r.screens} ekran)</span> : ""}</td>
                  <td>{(r.logins > 0 || r.views > 0) && <Link href={`/admin/girisler?kisi=${r.p.id}#akis`} className="btn-ghost btn-sm">Detay</Link>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="card p-5" id="akis">
        <SectionTitle kicker={person ? `${person.display_name} · ${displayLogin(person.email)}` : "Son 60 hareket"} title={person ? "Kişinin hareketleri" : "Son hareketler"} right={person && <Link href="/admin/girisler#akis" className="btn-ghost btn-sm">Herkesi göster</Link>} />
<div className="overflow-x-auto">        <table className="table">
          <thead><tr><th>Zaman</th><th>Kullanıcı</th><th>Hareket</th><th>Ekran</th></tr></thead>
          <tbody>
            {stream.map((l) => (
              <tr key={l.id}>
                <td className="whitespace-nowrap text-sm">{dateTimeTr(l.at)}</td>
                <td>{l.user_name} <span className={`badge ml-1 ${ROLE[l.role]?.[1] ?? ""}`}>{ROLE[l.role]?.[0] ?? l.role}</span></td>
                <td>{l.event === "login" ? <span className="text-emerald-300">🔑 Giriş yaptı</span> : "👁 Görüntüledi"}</td>
                <td>{l.event === "view" ? pageName(l.path) : ""}</td>
              </tr>
            ))}
            {stream.length === 0 && <tr><td colSpan={4} className="py-4 text-center text-white/40">Henüz kayıt yok</td></tr>}
          </tbody>
        </table></div>
      </section>
    </>
  );
}
