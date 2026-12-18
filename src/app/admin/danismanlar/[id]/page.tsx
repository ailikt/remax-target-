import Link from "next/link";
import { notFound } from "next/navigation";
import { ActionForm } from "@/components/ActionForm";
import { Avatar, SectionTitle } from "@/components/ui";
import { getStore } from "@/lib/data";
import { dateTimeTr, displayLogin, slugUsername, tl } from "@/lib/format";
import { currentCompetition, getStandings } from "@/lib/services/competition";
import { accountAction, deleteConsultantAction, tempPasswordAction, photoAction, portfolioAction, removeParticipationAction, verifyActivityAction } from "../../actions";
import { todayIso } from "@/lib/config";
import { ConsultantForm } from "../ConsultantForm";

export default async function ConsultantDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const comp = (await currentCompetition())!;
  const { ds, st } = await getStandings(comp.id);
  const c = await getStore().get("consultants", id);
  if (!c) notFound();
  const p = ds.participations.find((x) => x.consultant_id === id);
  const s = st.consultants.find((x) => x.consultantId === id);
  const [profile] = await getStore().list("profiles", { consultant_id: id });
  const history = (await getStore().list("audit_log", { entity_id: id })).sort((a, b) => (a.at < b.at ? 1 : -1)).slice(0, 10);

  return (
    <>
      <Link href="/admin/danismanlar" className="text-sm text-gold-300">← Danışmanlar</Link>
      <div className="card-gold flex flex-wrap items-center gap-5 p-5">
        <Avatar name={c.full_name} url={c.photo_url} size={84} />
        <div className="flex-1">
          <h1 className="h-display text-3xl font-bold">{c.full_name}</h1>
          <div className="text-sm text-white/50">{c.code} · {s?.leagueName ?? "Lig yok"} · {s?.teamName ?? "Takımsız"}</div>
        </div>
        <div className="text-right">
          <div className="font-display text-3xl font-bold text-gold-300">{tl(s?.revenue ?? 0)}</div>
          <div className="text-xs text-white/50">Ofis #{s?.officeRank} · Lig #{s?.leagueRank ?? "—"} · {s?.txCount ?? 0} işlem</div>
          <Link href={`/panel?danisman=${c.id}`} className="btn-ghost btn-sm mt-2">Danışman ekranını gör</Link>
        </div>
      </div>

      <div className="card p-5">
        <SectionTitle kicker="Profil" title="Bilgiler, lig ve takım ataması" />
        <ConsultantForm c={c} p={p} leagues={[...ds.leagues].sort((a, b) => a.sort_order - b.sort_order)} teams={ds.teams} leagueLocked={todayIso() >= comp.start_date} />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="card p-5">
          <SectionTitle kicker="Fotoğraf" title="Profil fotoğrafı" />
          <ActionForm action={photoAction} className="flex flex-wrap items-end gap-2" resetOnSuccess>
            <input type="hidden" name="consultant_id" value={c.id} />
            <input name="photo" type="file" accept="image/*" required className="input flex-1" />
            <button className="btn-gold">Yükle</button>
          </ActionForm>
        </div>

        {p && (
          <div className="card p-5">
            <SectionTitle kicker="Aktiflik" title="Belge + yönetim onayı" />
            <p className="mb-3 text-sm">
              Durum: <b>{p.active_status === "active" ? "Aktif" : "Pasif"}</b> ·{" "}
              {p.active_verified ? <span className="text-emerald-300">Doğrulandı ({dateTimeTr(p.active_verified_at)})</span> : <span className="text-crimson-400">Onay bekliyor</span>}
              {p.active_document_url && <> · <a className="text-gold-300 underline" href={p.active_document_url} target="_blank">Belgeyi görüntüle</a></>}
            </p>
            <ActionForm action={verifyActivityAction} className="space-y-2">
              <input type="hidden" name="participation_id" value={p.id} />
              <input name="document" type="file" accept=".pdf,image/*" className="input" />
              <input type="hidden" name="verified" value="yes" />
              <button className="btn-gold">Belgeyle doğrula ve onayla</button>
            </ActionForm>
            {p.active_verified && (
              <ActionForm action={verifyActivityAction} className="mt-2" confirm="Aktiflik onayı kaldırılsın mı?">
                <input type="hidden" name="participation_id" value={p.id} />
                <input type="hidden" name="verified" value="no" />
                <button className="btn-ghost">Onayı kaldır</button>
              </ActionForm>
            )}
          </div>
        )}

        <div className="card p-5">
          <SectionTitle kicker="Portföy" title="Portföy durumu" />
          <p className="mb-2 text-sm text-white/60">Şu an: <b>{s?.activeListings ?? "—"}</b> aktif ilan, dönem içi <b>{s?.newListings ?? "—"}</b> yeni portföy{s?.portfolioAsOf ? ` (${s.portfolioAsOf})` : ""}. Toplam yazın, artış değil.</p>
          <ActionForm action={portfolioAction} className="grid gap-2 sm:grid-cols-3" resetOnSuccess>
            <input type="hidden" name="consultant_id" value={c.id} />
            <input name="active_listings" type="number" min={0} required placeholder="Aktif ilan" className="input" />
            <input name="new_listings" type="number" min={0} required placeholder="Yeni portföy (dönem)" className="input" />
            <input name="as_of_date" type="date" defaultValue={todayIso()} className="input" />
            <button className="btn-gold sm:col-span-3">Portföyü kaydet</button>
          </ActionForm>
        </div>

        <div className="card p-5">
          <SectionTitle kicker="Hesap" title="Danışman girişi" />
          <p className="mb-2 text-sm text-white/60">{profile ? <>Mevcut giriş: <b className="text-white">{displayLogin(profile.email)}</b></> : "Henüz hesap yok."}</p>
          <ActionForm action={accountAction} className="grid gap-2 sm:grid-cols-2" resetOnSuccess>
            <input type="hidden" name="consultant_id" value={c.id} />
            <input name="email" type="text" required defaultValue={profile ? displayLogin(profile.email) : c.email ?? slugUsername(c.full_name)} className="input" placeholder="Kullanıcı adı veya e-posta" />
            <input name="password" type="text" required minLength={6} className="input" placeholder="Yeni şifre (min. 6)" />
            <button className="btn-gold sm:col-span-2">{profile ? "Hesabı güncelle / şifre sıfırla" : "Hesap oluştur"}</button>
          </ActionForm>
          {profile && (
            <ActionForm action={tempPasswordAction} className="mt-3 border-t border-white/10 pt-3">
              <input type="hidden" name="profile_id" value={profile.id} />
              <p className="mb-2 text-xs text-white/50">Şifresini unuttuysa: geçici şifre üretin ve danışmana iletin. İlk girişte kendi şifresini belirler.</p>
              <button className="btn-ghost btn-sm">🔑 Geçici şifre üret</button>
            </ActionForm>
          )}
        </div>

        <div className="card border-crimson-500/60 p-5 lg:col-span-2">
          <SectionTitle kicker="Ofisten ayrılan danışman · geri alınamaz" title="Danışmanı tamamen sil" />
          <p className="mb-3 text-sm text-white/70">Danışman <b>her yerden</b> silinir: giriş hesabı (artık giremez), tüm yarışmalardaki kaydı, takım üyeliği ve liderliği, ciro / işlem / portföy / referans kayıtları, giriş kayıtları ve geçmiş haftalık sıralamalardaki satırı. Sıralamalar kalan danışmanlara göre yeniden hesaplanır. Değişiklik kayıtlarında (denetim) geçmiş işlemler yasal kayıt olarak kalır.</p>
          <ActionForm action={deleteConsultantAction} className="flex flex-wrap items-end gap-2" confirm={`${c.full_name} sistemden TAMAMEN silinecek. Bu işlem geri alınamaz. Emin misiniz?`}>
            <input type="hidden" name="consultant_id" value={c.id} />
            <div className="min-w-[240px] flex-1"><label className="label">Onay için ad soyadı yazın: {c.full_name}</label><input name="confirm_name" required autoComplete="off" className="input" placeholder={c.full_name} /></div>
            <button className="btn-red">🗑 Tamamen sil</button>
          </ActionForm>
        </div>

        {p && (
          <div className="card border-crimson-500/30 p-5">
            <SectionTitle kicker="Dikkat" title="Yarışmadan çıkar" />
            <p className="mb-3 text-sm text-white/60">Yalnızca hatalı eklenen kayıtlar içindir. İşlemi olan danışman çıkarılamaz; pasif yapın.</p>
            <ActionForm action={removeParticipationAction} confirm="Danışman bu yarışmadan çıkarılsın mı?">
              <input type="hidden" name="participation_id" value={p.id} />
              <button className="btn-red">Yarışmadan çıkar</button>
            </ActionForm>
          </div>
        )}
      </div>

      <div className="card p-5">
        <SectionTitle kicker="Denetim" title="Bu danışmandaki değişiklikler" />
        <ul className="divide-y divide-white/5 text-sm">
          {history.map((h) => <li key={h.id} className="flex justify-between py-2"><span><b>{h.actor_name}</b> · <code className="text-gold-300">{h.action}</code></span><span className="text-white/50">{dateTimeTr(h.at)}</span></li>)}
          {history.length === 0 && <li className="py-2 text-white/40">Kayıt yok</li>}
        </ul>
      </div>
    </>
  );
}
