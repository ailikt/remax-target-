import Link from "next/link";
import { Avatar, SectionTitle } from "@/components/ui";
import { todayIso } from "@/lib/config";
import { tl } from "@/lib/format";
import { currentCompetition, getStandings } from "@/lib/services/competition";
import { ActionForm } from "@/components/ActionForm";
import { bulkAccountsAction, commonPasswordAction, tempPasswordAction, verifyActivityBulkAction } from "../actions";
import { getStore } from "@/lib/data";
import { dateTimeTr, displayLogin } from "@/lib/format";
import { ConsultantForm } from "./ConsultantForm";
import { missingProfileFields } from "@/lib/profile";

export default async function ConsultantsPage({ searchParams }: { searchParams: Promise<{ q?: string; lig?: string; takim?: string; filtre?: string; silindi?: string }> }) {
  const comp = (await currentCompetition())!;
  const { ds, st } = await getStandings(comp.id);
  const sp = await searchParams;
  const q = (sp.q ?? "").toLocaleLowerCase("tr");
  const rows = ds.participations
    .map((p) => ({ p, c: ds.consultants.find((c) => c.id === p.consultant_id)!, s: st.consultants.find((x) => x.consultantId === p.consultant_id) }))
    .filter(({ c }) => c)
    .filter(({ p, c }) =>
      (!q || c.full_name.toLocaleLowerCase("tr").includes(q) || c.code.toLowerCase().includes(q)) && (!sp.lig || p.league_id === sp.lig) && (!sp.takim || p.team_id === sp.takim) &&
      (!sp.filtre || (sp.filtre === "onaysiz" && p.active_status === "active" && !p.active_verified) || (sp.filtre === "pasif" && p.active_status === "passive") || (sp.filtre === "uygunsuz" && !p.prize_eligible) || (sp.filtre === "profil" && missingProfileFields(c).length > 0)))
    .sort((a, b) => a.c.code.localeCompare(b.c.code));
  const leagues = [...ds.leagues].sort((a, b) => a.sort_order - b.sort_order);
  const weekAgo = new Date(Date.now() - 7 * 86400000).toISOString();
  const resets = (await getStore().list("reset_requests").catch(() => []))
    .filter((r) => r.status === "pending" || r.created_at >= weekAgo)
    .sort((a, b) => (a.status === b.status ? (a.created_at < b.created_at ? 1 : -1) : a.status === "pending" ? -1 : 1));
  const pending = ds.participations
    .filter((p) => p.active_status === "active" && !p.active_verified)
    .map((p) => ({ p, c: ds.consultants.find((c) => c.id === p.consultant_id)! }))
    .filter(({ c }) => c)
    .sort((a, b) => a.c.full_name.localeCompare(b.c.full_name, "tr"));

  return (
    <>
      {sp.silindi && <div role="status" data-flash="ok" className="rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-3 py-2 text-sm text-emerald-300">Danışman sistemden tamamen silindi.</div>}
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="card p-5">
          <SectionTitle kicker="Çok sayıda danışman" title="Excel ile toplu ekle" />
          <p className="mb-3 text-sm text-white/60">Şablonu indirin, listenizi yapıştırın ve yükleyin. Önce ön izleme gösterilir.</p>
          <Link href="/admin/aktarim" className="btn-gold">📥 Toplu danışman ekleme</Link>
        </div>
        <div className="card p-5">
          <SectionTitle kicker="Giriş hesapları" title="Toplu hesap aç" />
          <p className="mb-3 text-sm text-white/60">Hesabı olmayan herkese ortak bir başlangıç şifresiyle hesap açılır. Giriş <b>kullanıcı adıyla</b> yapılır (ör. Ali Faruk → <code>alifaruk</code>). Danışman <b>ilk girişte kendi şifresini belirlemek zorundadır</b>.</p>
          <ActionForm action={bulkAccountsAction} className="flex flex-wrap gap-2" confirm="Hesabı olmayan tüm danışmanlara hesap açılsın mı?" resetOnSuccess>
            <input type="hidden" name="mode" value="username" />
            <input name="password" type="text" required minLength={6} placeholder="Başlangıç şifresi (min. 6), ör. Target2026" className="input flex-1" />
            <button className="btn-gold">Hesapları aç</button>
          </ActionForm>
          <div className="mt-4 border-t border-white/10 pt-4">
            <div className="mb-1 text-sm font-semibold">Herkese ortak şifre</div>
            <p className="mb-2 text-xs text-white/50">Tüm danışmanlar aynı şifreyle girer, değiştirme zorunlu olmaz. Yönetici, Broker ve İzleyici hesaplarına dokunulmaz. En az 6 karakter (ör. 123456).</p>
            <ActionForm action={commonPasswordAction} className="flex flex-wrap gap-2" confirm="TÜM danışman şifreleri bu ortak şifre olacak. Onaylıyor musunuz?">
              <input name="password" type="text" required minLength={6} placeholder="Ortak şifre, ör. 123456" className="input flex-1" />
              <button className="btn-gold">Herkese uygula</button>
            </ActionForm>
          </div>
          <a href="/api/rapor/kullanicilar" className="btn-ghost btn-sm mt-3">⬇ Kullanıcı adları listesini indir (Excel)</a>
        </div>
      </div>
      {resets.length > 0 && (
        <div className="card border-crimson-500/40 p-5" id="sifre-talepleri">
          <SectionTitle kicker={`${resets.filter((r) => r.status === "pending").length} bekleyen talep`} title="Şifre sıfırlama talepleri" />
          <p className="mb-3 text-sm text-white/60">"Geçici şifre üret"e basın; çıkan şifreyi danışmana (ör. WhatsApp'tan) iletin. Danışman bu şifreyle girince kendi şifresini belirlemek zorunda kalır. Geçici şifre yalnızca bir kez gösterilir.</p>
          <ul className="space-y-2">
            {resets.map((r) => (
              <li key={r.id} className={`rounded-lg p-3 ${r.status === "pending" ? "bg-crimson-500/10" : "bg-white/5"}`}>
                <ActionForm action={tempPasswordAction} className="flex flex-wrap items-center gap-3">
                  <input type="hidden" name="profile_id" value={r.profile_id} />
                  <div className="min-w-[200px] flex-1">
                    <div className="font-semibold">{r.display_name} <span className="font-mono text-xs text-white/50">({r.login})</span></div>
                    <div className="text-xs text-white/50">Talep: {dateTimeTr(r.created_at)}{r.status === "done" ? ` · Şifre verildi: ${dateTimeTr(r.handled_at)} (${r.handled_by})` : ""}</div>
                  </div>
                  <button className={r.status === "pending" ? "btn-gold btn-sm" : "btn-ghost btn-sm"}>{r.status === "pending" ? "🔑 Geçici şifre üret" : "Yeniden üret"}</button>
                </ActionForm>
              </li>
            ))}
          </ul>
        </div>
      )}
      <div className={`card p-5 ${pending.length ? "border-gold-500/40" : ""}`} id="aktiflik">
        <SectionTitle kicker={pending.length ? `${pending.length} danışman onay bekliyor` : "Aktiflik"} title="Toplu aktiflik onayı" />
        <ActionForm action={verifyActivityBulkAction} className="space-y-3" confirm="İşaretli danışmanların aktifliği bu belgeyle onaylansın mı?">
          {pending.length === 0 ? (
            <p className="rounded-lg bg-emerald-500/10 p-3 text-sm text-emerald-300">✓ Tüm aktif danışmanların aktifliği belgeyle onaylı. Belge eksiği yok.</p>
          ) : (
            <>
              <p className="text-sm text-white/60">Takım şartlarında (en az {comp.rules.team.minActiveMembers} aktif üye, %{Math.round(comp.rules.team.minTransactingRatio * 100)} işlem) yalnızca <b>belge ve yönetim onayıyla doğrulanmış</b> aktif danışmanlar sayılır. Tek bir belge (ör. ofisin aktif danışman listesi, PDF veya fotoğraf) yükleyin; işaretli herkes bu belgeyle onaylanır. Onaylanmasını istemediklerinizin işaretini kaldırın.</p>
              <div className="grid max-h-72 gap-1 overflow-y-auto rounded-lg border border-white/10 p-3 sm:grid-cols-2 lg:grid-cols-3">
                {pending.map(({ p, c }) => (
                  <label key={p.id} className="flex cursor-pointer items-center gap-2 rounded px-2 py-1 text-sm hover:bg-white/5">
                    <input type="checkbox" name="pid" value={p.id} defaultChecked className="h-5 w-5 shrink-0 accent-[#d4af37]" />
                    <span>{c.full_name} <span className="text-white/40">· {ds.teams.find((t) => t.id === p.team_id)?.name ?? "takımsız"}</span></span>
                  </label>
                ))}
              </div>
              <div className="flex flex-wrap items-end gap-2">
                <div className="min-w-[240px] flex-1"><label className="label">Aktiflik belgesi (PDF / fotoğraf) *</label><input name="document" type="file" required accept=".pdf,image/*" className="input" /></div>
                <button className="btn-gold">✓ İşaretlileri belgeyle onayla</button>
              </div>
            </>
          )}
        </ActionForm>
      </div>
      <div className="card p-5">
        <SectionTitle kicker="Yeni kayıt" title="Danışman ekle (tek tek)" />
        <ConsultantForm leagues={leagues} teams={ds.teams} leagueLocked={false} />
      </div>
      <div className="card p-5">
        <SectionTitle kicker={`${rows.length} kayıt`} title="Danışmanlar" />
        <form className="mb-4 flex flex-wrap gap-2">
          <input name="q" defaultValue={sp.q} placeholder="Ad / kod ara" className="input max-w-xs" />
          <select name="lig" defaultValue={sp.lig ?? ""} className="input max-w-[180px]"><option value="">Tüm ligler</option>{leagues.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}</select>
          <select name="takim" defaultValue={sp.takim ?? ""} className="input max-w-[180px]"><option value="">Tüm takımlar</option>{ds.teams.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}</select>
          <select name="filtre" defaultValue={sp.filtre ?? ""} className="input max-w-[220px]">
            <option value="">Tüm durumlar</option><option value="onaysiz">Aktiflik onayı bekleyen</option><option value="pasif">Pasif</option><option value="uygunsuz">Ödüle uygun değil</option><option value="profil">Profili eksik</option>
          </select>
          <button className="btn-gold">Filtrele</button><Link href="/admin/danismanlar" className="btn-ghost">Temizle</Link>
        </form>
        <div className="overflow-x-auto">
          <table className="table">
            <thead><tr><th>Danışman</th><th>Lig</th><th>Takım</th><th>Aktiflik</th><th className="text-right">Ciro</th><th className="text-right">İşlem</th><th></th></tr></thead>
            <tbody>
              {rows.map(({ p, c, s }) => (
                <tr key={p.id}>
                  <td><div className="flex items-center gap-2"><Avatar name={c.full_name} url={c.photo_url} size={30} /><div><div className="font-semibold">{c.full_name}</div><div className="text-[11px] text-white/40">{c.code}{c.phone && <> · <a href={`tel:${c.phone.replace(/\s/g, "")}`} className="hover:text-gold-300">{c.phone}</a></>}{c.email && !c.email.endsWith("targetleague.app") && <> · {c.email}</>}</div>{missingProfileFields(c).length > 0 && <div className="text-[11px] text-crimson-400">Profil eksik: {missingProfileFields(c).join(", ")}</div>}</div></div></td>
                  <td>{ds.leagues.find((l) => l.id === p.league_id)?.name ?? <span className="text-crimson-400">Atanmamış</span>}</td>
                  <td>{ds.teams.find((t) => t.id === p.team_id)?.name ?? "—"}{ds.teams.some((t) => t.leader_consultant_id === c.id) && <span className="ml-1 text-gold-400">★</span>}</td>
                  <td>
                    {p.active_status === "passive" ? <span className="badge bg-white/10 text-white/60">Pasif</span>
                      : p.active_verified ? <span className="badge bg-emerald-500/15 text-emerald-300">Aktif · doğrulandı</span>
                      : <span className="badge bg-crimson-500/15 text-crimson-400">Aktif · onay bekliyor</span>}
                    {!p.prize_eligible && <span className="badge ml-1 bg-crimson-500/20 text-crimson-400">Ödüle uygun değil</span>}
                  </td>
                  <td className="text-right tabular-nums">{tl(s?.revenue ?? 0)}</td>
                  <td className="text-right">{s?.txCount ?? 0}</td>
                  <td><Link href={`/admin/danismanlar/${c.id}`} className="btn-ghost btn-sm">Düzenle</Link></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-3 text-xs text-white/40">Lig, {comp.start_date} itibarıyla sabittir{todayIso() >= comp.start_date ? " (kilitli)" : ""}. Aktif üyeler takım şartlarında ancak belge + yönetim onayıyla sayılır.</p>
      </div>
    </>
  );
}
