import { ActionForm } from "@/components/ActionForm";
import { SectionTitle } from "@/components/ui";
import { currentCompetition, listCompetitions, loadDataset } from "@/lib/services/competition";
import { createCompetitionAction, deleteLeagueAction, saveCompetitionAction, staffAccountAction } from "../actions";
import { getStore } from "@/lib/data";
import { displayLogin } from "@/lib/format";

export default async function CompetitionPage() {
  const comp = (await currentCompetition())!;
  const ds = await loadDataset(comp.id);
  const all = await listCompetitions();
  const r = comp.rules;
  const leagues = [...ds.leagues].sort((a, b) => a.sort_order - b.sort_order);
  const staff = (await getStore().list("profiles")).filter((p) => p.role !== "consultant");
  const blanks = [{ id: "", code: "", name: "", min_revenue: 0, prize: "Yurt dışı tatil", color: "gold" }];
  return (
    <>
      <div className="card p-5">
        <SectionTitle kicker="Kurallar ve ödüller" title={comp.name} />
        <ActionForm action={saveCompetitionAction} className="space-y-6">
          <input type="hidden" name="id" value={comp.id} />
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div className="lg:col-span-2"><label className="label">Yarışma adı</label><input name="name" required defaultValue={comp.name} className="input" /></div>
            <div><label className="label">Başlangıç</label><input name="start_date" type="date" required defaultValue={comp.start_date} className="input" /></div>
            <div><label className="label">Bitiş</label><input name="end_date" type="date" required defaultValue={comp.end_date} className="input" /></div>
            <div><label className="label">Durum</label>
              <select name="status" defaultValue={comp.status} className="input"><option value="draft">Taslak</option><option value="active">Aktif (canlı)</option><option value="finalized">Sonuçlar kesinleşti</option></select></div>
          </div>

          <fieldset className="rounded-xl border border-gold-500/30 p-4">
            <legend className="px-2 text-sm font-bold text-gold-300">🏆 Ofis Ciro Şampiyonu</legend>
            <div className="grid gap-3 sm:grid-cols-3">
              <div><label className="label">Minimum ciro (TL)</label><input name="office_min" required defaultValue={r.officeChampion.minRevenue} className="input" /></div>
              <div className="sm:col-span-2"><label className="label">Ödül</label><input name="office_prize" required defaultValue={r.officeChampion.prize} className="input" /></div>
              <label className="flex items-center gap-2 text-sm sm:col-span-3"><input type="checkbox" name="office_excluded" defaultChecked={r.officeChampionExcludedFromLeague} className="h-4 w-4 accent-[#d4af37]" />Ofis şampiyonu lig ödülü alamaz (ödül sıradaki uygun danışmana aktarılır)</label>
            </div>
          </fieldset>

          <fieldset className="rounded-xl border border-white/15 p-4">
            <legend className="px-2 text-sm font-bold">🌍 Ligler</legend>
            <div className="space-y-2">
              {[...leagues, ...blanks].map((l, i) => (
                <div key={l.id || `new-${i}`} className="grid gap-2 sm:grid-cols-[110px_1fr_150px_1fr_110px]">
                  <input type="hidden" name="league_id" value={l.id} />
                  <input name="league_code" defaultValue={l.code} placeholder="KOD" className="input" />
                  <input name="league_name" defaultValue={l.name} placeholder={l.id ? "" : "Yeni lig adı (isteğe bağlı)"} className="input" />
                  <input name="league_min" defaultValue={l.min_revenue || ""} placeholder="Min. ciro" className="input" />
                  <input name="league_prize" defaultValue={l.prize} className="input" />
                  <select name="league_color" defaultValue={l.color} className="input"><option value="gold">Altın</option><option value="crimson">Kırmızı</option><option value="royal">Mavi</option></select>
                </div>
              ))}
            </div>
          </fieldset>

          <fieldset className="rounded-xl border border-crimson-500/30 p-4">
            <legend className="px-2 text-sm font-bold text-crimson-400">🛡️ Takım Şampiyonu</legend>
            <div className="grid gap-3 sm:grid-cols-4">
              <div><label className="label">Min. takım cirosu</label><input name="team_min" required defaultValue={r.team.minRevenue} className="input" /></div>
              <div><label className="label">Min. aktif üye</label><input name="team_min_active" required defaultValue={r.team.minActiveMembers} className="input" /></div>
              <div><label className="label">İşlem yapan oranı (%)</label><input name="team_ratio" required defaultValue={Math.round(r.team.minTransactingRatio * 100)} className="input" /></div>
              <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="team_include_leader" defaultChecked={r.team.includeLeader} className="h-4 w-4 accent-[#d4af37]" />Lider aktif üye sayısına dahil</label>
              <div className="sm:col-span-4"><label className="label">Ödül</label><input name="team_prize" required defaultValue={r.team.prize} className="input" /></div>
            </div>
          </fieldset>

          <fieldset className="rounded-xl border border-royal-500/30 p-4">
            <legend className="px-2 text-sm font-bold text-royal-400">🤝 Referans Ödülü</legend>
            <div className="grid gap-3 sm:grid-cols-4">
              <div><label className="label">Min. yeni danışman</label><input name="ref_min" required defaultValue={r.referral.minRecruits} className="input" /></div>
              <div className="sm:col-span-3"><label className="label">Ödül</label><input name="ref_prize" required defaultValue={r.referral.prize} className="input" /></div>
            </div>
          </fieldset>

          <div><label className="label">Resmi katılım şartları (her satır bir madde)</label><textarea name="terms" rows={12} defaultValue={r.officialTerms.join("\n")} className="input font-mono text-xs" /></div>
          <button className="btn-gold">Kuralları kaydet</button>
        </ActionForm>
        <div className="mt-4 flex flex-wrap gap-2">
          {leagues.map((l) => (
            <ActionForm key={l.id} action={deleteLeagueAction} confirm={`${l.name} silinsin mi?`}><input type="hidden" name="id" value={l.id} /><button className="btn-ghost btn-sm text-crimson-400">🗑 {l.name}</button></ActionForm>
          ))}
        </div>
      </div>

      <div className="card p-5">
        <SectionTitle kicker="Kalıcı platform" title="Yeni yarışma oluştur" />
        <ActionForm action={createCompetitionAction} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4" resetOnSuccess>
          <div className="lg:col-span-2"><label className="label">Yarışma adı</label><input name="name" required className="input" placeholder="Bahar Kupası 2027" /></div>
          <div><label className="label">Başlangıç</label><input name="start_date" type="date" required className="input" /></div>
          <div><label className="label">Bitiş</label><input name="end_date" type="date" required className="input" /></div>
          <div className="lg:col-span-2"><label className="label">Kural ve ligleri kopyala</label>
            <select name="copy_from" defaultValue={comp.id} className="input"><option value="">Varsayılan kurallar</option>{all.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></div>
          <label className="flex items-center gap-2 text-sm lg:col-span-2"><input type="checkbox" name="copy_participants" className="h-4 w-4 accent-[#d4af37]" />Danışmanları da aktar (takım ve aktiflik onayı yeniden yapılır)</label>
          <div><button className="btn-gold">Oluştur (taslak)</button></div>
        </ActionForm>
        <ul className="mt-4 space-y-1 text-sm text-white/70">
          {all.map((c) => <li key={c.id}>• {c.name} — {c.start_date} / {c.end_date} — {c.status === "draft" ? "Taslak" : c.status === "active" ? "Aktif" : "Kesinleşti"}</li>)}
        </ul>
      </div>
      <div className="card p-5" id="tv">
        <SectionTitle kicker="Ofis ekranı" title="TV bağlantısı" />
        {process.env.TV_ACCESS_KEY ? (
          <>
            <p className="mb-2 text-sm text-white/60">Bu bağlantı giriş gerektirmez ve <b>ciro rakamlarını göstermez</b> (sadece sıralama, isimler, ligler ve ödül durumları). Ofis TV'sinin tarayıcısında açıp tam ekran yapın.</p>
            <code className="block break-all rounded-lg bg-black/30 p-3 text-sm text-gold-200">/tv?key={process.env.TV_ACCESS_KEY}</code>
            <p className="mt-2 text-xs text-white/40">Bağlantıyı değiştirmek için Vercel'de TV_ACCESS_KEY ayarını değiştirip yeniden yayınlayın; eski bağlantı çalışmaz.</p>
          </>
        ) : <p className="text-sm text-white/60">TV bağlantısı henüz ayarlanmadı (Vercel'de TV_ACCESS_KEY eklenmeli).</p>}
      </div>
      <div className="card p-5" id="yonetim-kullanicilari">
        <SectionTitle kicker="Erişim" title="Yönetim kullanıcıları" />
<div className="overflow-x-auto">        <table className="table mb-4">
          <thead><tr><th>Ad Soyad</th><th>Kullanıcı adı</th><th>Yetki</th></tr></thead>
          <tbody>
            {staff.map((p) => (
              <tr key={p.id}><td>{p.display_name}</td><td className="font-mono text-xs">{displayLogin(p.email)}</td>
                <td>{p.role === "admin" ? <span className="badge bg-gold-500/15 text-gold-300">Yönetici · tam yetki</span> : p.role === "observer" ? <span className="badge bg-white/10 text-white/70">İzleyici · indirme yok</span> : <span className="badge bg-royal-500/20 text-royal-400">Broker · salt okunur</span>}</td></tr>
            ))}
          </tbody>
        </table></div>
        <p className="mb-3 text-sm text-white/60"><b>Broker</b>: yönetim panelindeki her şeyi, raporları ve değişiklik kayıtlarını görür; değişiklik yapamaz. <b>İzleyici</b>: yalnızca ana ekranları (Genel Bakış, Takımlar, Sıralamalar, Danışman Görünümü, TV) görür; değişiklik yapamaz, rapor/liste/belge indiremez, kopyalayamaz; ekranında adının yazılı olduğu filigran bulunur. Kullanıcı ilk girişte kendi şifresini belirler.</p>
        <ActionForm action={staffAccountAction} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4" resetOnSuccess>
          <div><label className="label">Ad soyad</label><input name="name" required className="input" placeholder="Kaya Kartal" /></div>
          <div><label className="label">Kullanıcı adı (veya e-posta)</label><input name="login" className="input" placeholder="kayakartal" autoCapitalize="none" /></div>
          <div><label className="label">Başlangıç şifresi (min. 8)</label><input name="password" type="text" required minLength={8} className="input" /></div>
          <div><label className="label">Yetki</label><select name="role" defaultValue="viewer" className="input"><option value="viewer">Broker · her şeyi görür, değiştiremez</option><option value="observer">İzleyici · ana ekranlar, indirme yok</option><option value="admin">Yönetici · tam yetki</option></select></div>
          <div><button className="btn-gold">Hesabı oluştur</button></div>
        </ActionForm>
      </div>
    </>
  );
}
