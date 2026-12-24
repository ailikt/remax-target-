import type { Listing } from "@/lib/types";

/** İlan alanları (yeni ilan ve düzenleme formunda ortak) */
export function ListingFields({ l, consultants }: { l?: Listing; consultants?: { id: string; name: string }[] }) {
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      {l && <input type="hidden" name="id" value={l.id} />}
      {consultants && !l && (
        <div className="sm:col-span-2"><label className="label">Danışman *</label>
          <select name="consultant_id" required defaultValue="" className="input"><option value="" disabled>— Seçin —</option>{consultants.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></div>
      )}
      <div className="sm:col-span-2"><label className="label">İlan başlığı *</label><input name="title" required maxLength={140} defaultValue={l?.title} placeholder="Ör. Bostanlı'da deniz manzaralı 3+1" className="input" /></div>
      <div><label className="label">Portföy no (MyRE/MAX)</label><input name="portfolio_no" defaultValue={l?.portfolio_no ?? ""} placeholder="P63732523" className="input" /></div>
      <div><label className="label">Tür</label><select name="kind" defaultValue={l?.kind ?? "sale"} className="input"><option value="sale">Satılık</option><option value="rent">Kiralık</option></select></div>
      <div><label className="label">Bölge / adres</label><input name="district" defaultValue={l?.district ?? ""} placeholder="Karşıyaka, Bostanlı" className="input" /></div>
      <div><label className="label">Fiyat (TL)</label><input name="price" inputMode="numeric" defaultValue={l?.price ?? ""} placeholder="8.500.000" className="input" /></div>
      <div><label className="label">Mal sahibi adı</label><input name="owner_name" defaultValue={l?.owner_name ?? ""} placeholder="Ayşe Yılmaz" className="input" /></div>
      <div><label className="label">Mal sahibi telefonu</label><input name="owner_phone" type="tel" inputMode="tel" defaultValue={l?.owner_phone ?? ""} placeholder="0532 123 45 67" className="input" /></div>
      <div><label className="label">Yetki başlangıcı</label><input name="auth_start" type="date" defaultValue={l?.auth_start ?? ""} className="input" /></div>
      <div><label className="label">Yetki bitişi</label><input name="auth_end" type="date" defaultValue={l?.auth_end ?? ""} className="input" /></div>
      {l && <div><label className="label">Durum</label><select name="status" defaultValue={l.status} className="input"><option value="active">Aktif</option><option value="closed">Satıldı / kiralandı</option><option value="passive">Pasif</option></select></div>}
      <p className="text-xs text-white/40 sm:col-span-2">Mal sahibinin telefonu yalnızca size ve ofis yönetimine görünür; rapor sayfasında yer almaz.</p>
    </div>
  );
}
