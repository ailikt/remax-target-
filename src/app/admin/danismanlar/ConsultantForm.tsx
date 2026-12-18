import { ActionForm } from "@/components/ActionForm";
import type { Consultant, League, Participation, Team } from "@/lib/types";
import { saveConsultantAction } from "../actions";

export function ConsultantForm({ c, p, leagues, teams, leagueLocked }: { c?: Consultant; p?: Participation; leagues: League[]; teams: Team[]; leagueLocked: boolean }) {
  return (
    <ActionForm action={saveConsultantAction} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3" resetOnSuccess={!c}>
      {c && <input type="hidden" name="id" value={c.id} />}
      <div><label className="label">Danışman kodu *</label><input name="code" required defaultValue={c?.code} className="input" placeholder="TL029" /></div>
      <div><label className="label">Ad soyad *</label><input name="full_name" required defaultValue={c?.full_name} className="input" /></div>
      <div><label className="label">E-posta</label><input name="email" type="email" defaultValue={c?.email ?? ""} className="input" /></div>
      <div><label className="label">Telefon</label><input name="phone" defaultValue={c?.phone ?? ""} className="input" /></div>
      <div><label className="label">Doğum tarihi (yıl kullanılmaz)</label><input name="birth_date" type="date" defaultValue={c?.birth_date ?? ""} className="input" /></div>
      <div><label className="label">Ofise giriş tarihi</label><input name="join_date" type="date" defaultValue={c?.join_date ?? ""} className="input" /></div>
      <div>
        <label className="label">Resmi lig {leagueLocked && "🔒"}</label>
        <select name="league_id" defaultValue={p?.league_id ?? ""} className="input">
          <option value="">— Seçin —</option>
          {leagues.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
        </select>
      </div>
      <div>
        <label className="label">Takım</label>
        <select name="team_id" defaultValue={p?.team_id ?? ""} className="input">
          <option value="">Takımsız</option>
          {teams.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
        </select>
      </div>
      <div>
        <label className="label">Aktiflik durumu</label>
        <select name="active_status" defaultValue={p?.active_status ?? "active"} className="input">
          <option value="active">Aktif</option><option value="passive">Pasif</option>
        </select>
      </div>
      <div>
        <label className="label">Bireysel ödüle uygun</label>
        <select name="prize_eligible" defaultValue={p && !p.prize_eligible ? "no" : "yes"} className="input">
          <option value="yes">Evet</option><option value="no">Hayır (diskalifiye)</option>
        </select>
      </div>
      <div><label className="label">Uygun değilse gerekçe</label><input name="ineligible_reason" defaultValue={p?.ineligible_reason ?? ""} className="input" /></div>
      {leagueLocked && c && (
        <div className="sm:col-span-2 lg:col-span-3">
          <label className="label">Lig düzeltme gerekçesi (yalnızca hatalı kayıt düzeltmesi)</label>
          <input name="league_correction_reason" className="input" placeholder="Lig yarışma başlangıcı itibarıyla sabittir. Değiştirmek için gerekçe zorunludur." />
        </div>
      )}
      {!c && <div className="sm:col-span-2 lg:col-span-3"><label className="label">Profil fotoğrafı</label><input name="photo" type="file" accept="image/*" className="input" /></div>}
      <div className="sm:col-span-2 lg:col-span-3"><button className="btn-gold">{c ? "Değişiklikleri kaydet" : "Danışman ekle"}</button></div>
    </ActionForm>
  );
}
