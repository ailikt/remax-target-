import { ActionForm } from "@/components/ActionForm";
import { Avatar, SectionTitle } from "@/components/ui";
import { getStore } from "@/lib/data";
import { dateTr } from "@/lib/format";
import { deleteOfficeMemberAction, officeMemberAction } from "../actions";
import type { OfficeMember } from "@/lib/types";

const MONTHS = ["Ocak", "Şubat", "Mart", "Nisan", "Mayıs", "Haziran", "Temmuz", "Ağustos", "Eylül", "Ekim", "Kasım", "Aralık"];

function MemberFields({ m }: { m?: OfficeMember }) {
  const day = m?.birth_date ? Number(m.birth_date.slice(8, 10)) : "";
  const month = m?.birth_date ? Number(m.birth_date.slice(5, 7)) : "";
  return (
    <>
      {m && <input type="hidden" name="id" value={m.id} />}
      <div className="lg:col-span-2"><label className="label">Ad soyad *</label><input name="full_name" required defaultValue={m?.full_name} className="input" placeholder="Aili Kartal" /></div>
      <div><label className="label">Görev</label><input name="title" defaultValue={m?.title ?? ""} className="input" placeholder="Ofis yöneticisi, broker, asistan…" /></div>
      <div className="flex gap-2">
        <div className="flex-1"><label className="label">Doğum günü</label><select name="day" defaultValue={day} className="input"><option value="">Gün</option>{Array.from({ length: 31 }, (_, i) => <option key={i + 1} value={i + 1}>{i + 1}</option>)}</select></div>
        <div className="flex-[1.4]"><label className="label">&nbsp;</label><select name="month" defaultValue={month} className="input"><option value="">Ay</option>{MONTHS.map((x, i) => <option key={x} value={i + 1}>{x}</option>)}</select></div>
      </div>
      <div><label className="label">Ofise giriş tarihi</label><input name="join_date" type="date" defaultValue={m?.join_date ?? ""} className="input" /></div>
      <div className="lg:col-span-2"><label className="label">Fotoğraf (isteğe bağlı)</label><input name="photo" type="file" accept="image/png,image/jpeg" className="input" /></div>
    </>
  );
}

export default async function OfficeTeamPage() {
  const members = (await getStore().list("office_members").catch(() => [])).sort((a, b) => a.full_name.localeCompare(b.full_name, "tr"));
  return (
    <>
      <div className="card p-5">
        <SectionTitle kicker="Yarışma dışı" title="Ofis ekibine kişi ekle" />
        <p className="mb-4 text-sm text-white/60">Yönetici, broker, asistan gibi yarışmada yer almayan çalışanlar. Sıralamalarda görünmezler; yalnızca <b>doğum günü</b> ve <b>ofis yıldönümleri</b> kutlanır (kart, herkese duyuru, TV). Yaş gösterilmez.</p>
        <ActionForm action={officeMemberAction} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4" resetOnSuccess>
          <MemberFields />
          <div className="sm:col-span-2 lg:col-span-4"><button className="btn-gold">Ekle</button></div>
        </ActionForm>
      </div>
      <div className="card p-5">
        <SectionTitle kicker={`${members.length} kişi`} title="Ofis ekibi" />
        {members.length === 0 && <p className="text-sm text-white/50">Henüz kimse eklenmedi.</p>}
        <div className="space-y-4">
          {members.map((m) => (
            <details key={m.id} className="rounded-xl border border-white/10 p-4">
              <summary className="flex cursor-pointer list-none flex-wrap items-center gap-3">
                <Avatar name={m.full_name} url={m.photo_url} size={40} />
                <div className="min-w-0 flex-1">
                  <div className="font-semibold">{m.full_name} {m.title && <span className="text-sm font-normal text-white/50">· {m.title}</span>}</div>
                  <div className="text-xs text-white/50">🎂 {m.birth_date ? dateTr(m.birth_date).replace(/ \d{4}$/, "") : "—"} · 🏢 {m.join_date ? dateTr(m.join_date) : "—"}</div>
                </div>
                <span className="btn-ghost btn-sm">Düzenle</span>
              </summary>
              <ActionForm action={officeMemberAction} className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <MemberFields m={m} />
                <div className="sm:col-span-2 lg:col-span-4"><button className="btn-gold">Kaydet</button></div>
              </ActionForm>
              <ActionForm action={deleteOfficeMemberAction} className="mt-2" confirm={`${m.full_name} ofis ekibinden silinsin mi?`}>
                <input type="hidden" name="id" value={m.id} />
                <button className="btn-ghost btn-sm text-crimson-400">Sil</button>
              </ActionForm>
            </details>
          ))}
        </div>
      </div>
    </>
  );
}
