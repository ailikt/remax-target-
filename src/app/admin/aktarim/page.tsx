import Link from "next/link";
import { ActionForm } from "@/components/ActionForm";
import { SectionTitle } from "@/components/ui";
import { todayIso } from "@/lib/config";
import { getStore } from "@/lib/data";
import { dateTimeTr, tl } from "@/lib/format";
import { currentCompetition } from "@/lib/services/competition";
import type { ImportPreview, RowStatus } from "@/lib/services/imports";
import { applyImportAction, cancelImportAction, previewImportAction } from "../actions";

const ST: Record<RowStatus, [string, string]> = {
  update: ["Güncellenecek", "bg-gold-500/15 text-gold-300"],
  new: ["Eklenecek", "bg-emerald-500/15 text-emerald-300"],
  unchanged: ["Değişiklik yok", "bg-white/10 text-white/60"],
  duplicate: ["Tekrar · atlanacak", "bg-crimson-500/15 text-crimson-400"],
  error: ["Hatalı", "bg-crimson-500/25 text-crimson-400"],
  unmatched: ["Eşleşmedi", "bg-crimson-500/15 text-crimson-400"],
};
const fmt = (v: string | number | null) => (v === null ? "—" : typeof v === "number" ? (v >= 1000 ? tl(v) : String(v)) : v);

export default async function ImportPage({ searchParams }: { searchParams: Promise<{ onizleme?: string }> }) {
  const comp = (await currentCompetition())!;
  const sp = await searchParams;
  const batch = sp.onizleme ? await getStore().get("import_batches", sp.onizleme) : null;
  const pv = batch?.preview as ImportPreview | undefined;
  const history = (await getStore().list("import_batches", { competition_id: comp.id })).sort((a, b) => (a.created_at < b.created_at ? 1 : -1)).slice(0, 15);
  const today = todayIso();
  const asOf = today > comp.end_date ? comp.end_date : today < comp.start_date ? comp.start_date : today;

  return (
    <>
      {batch && pv && (
        <div className="card-gold p-5">
          <SectionTitle kicker={pv.kind === "consultants" ? "Toplu danışman ekleme · ön izleme" : pv.kind === "totals" ? "Toplam ciro aktarımı · ön izleme" : "Yeni işlem aktarımı · ön izleme"} title={batch.file_name}
            right={<span className={`badge ${batch.status === "preview" ? "bg-gold-500/15 text-gold-300" : batch.status === "applied" ? "bg-emerald-500/15 text-emerald-300" : "bg-white/10"}`}>{batch.status === "preview" ? "Onay bekliyor — veritabanı henüz değişmedi" : batch.status === "applied" ? "Uygulandı" : "İptal edildi"}</span>} />
          {pv.duplicateFileOf && <div className="mb-3 rounded-lg border border-crimson-500/50 bg-crimson-500/15 p-3 text-sm text-crimson-400">⚠ Bu dosyanın aynısı daha önce uygulandı: {pv.duplicateFileOf}. Ciro iki kez hesaplanmasın diye bu aktarım uygulanamaz.</div>}
          {pv.missingColumns.length > 0 && <div className="mb-3 text-sm text-gold-200">Bulunamayan isteğe bağlı sütunlar: {pv.missingColumns.join(", ")}</div>}
          {pv.asOfDate && <div className="mb-3 text-sm text-white/70">Geçerlilik tarihi: <b>{pv.asOfDate}</b> · Aktiflik değişiklikleri: {pv.activeVerified ? "belgeyle doğrulanmış kabul edilir" : "onay bekleyen olarak işaretlenir"}</div>}
          <div className="mb-4 flex flex-wrap gap-2 text-sm">
            {(Object.keys(ST) as RowStatus[]).filter((k) => pv.summary[k]).map((k) => <span key={k} className={`badge ${ST[k][1]}`}>{ST[k][0]}: {pv.summary[k]}</span>)}
          </div>
          <div className="max-h-[480px] overflow-auto rounded-lg border border-white/10">
            <table className="table">
              <thead className="sticky top-0 bg-navy-900"><tr><th>Satır</th><th>Kod</th><th>Danışman</th><th>Durum</th><th>Değişiklikler</th><th>Mesajlar</th></tr></thead>
              <tbody>
                {pv.rows.map((r) => (
                  <tr key={r.row}>
                    <td>{r.row}</td><td className="font-mono text-xs">{r.code}</td><td>{r.name}</td>
                    <td><span className={`badge ${ST[r.status][1]}`}>{ST[r.status][0]}</span></td>
                    <td className="text-xs">{r.changes.map((c) => <div key={c.field}>{c.field}: <span className="text-white/50">{fmt(c.from)}</span> → <b>{fmt(c.to)}</b></div>)}</td>
                    <td className="max-w-[320px] text-xs">{r.messages.map((m) => <div key={m} className={r.status === "error" || r.status === "unmatched" || r.status === "duplicate" ? "text-crimson-400" : "text-white/60"}>{m}</div>)}{r.warnings.map((w) => <div key={w} className="text-gold-200">⚠ {w}</div>)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {batch.status === "preview" && (
            <div className="mt-4 flex flex-wrap gap-2">
              <ActionForm action={applyImportAction} confirm={`${pv.summary.applicable} kayıt veritabanına uygulanacak. Onaylıyor musunuz?`}>
                <input type="hidden" name="batch_id" value={batch.id} />
                <button className="btn-gold" disabled={!!pv.duplicateFileOf || pv.summary.applicable === 0}>✓ Onayla ve uygula ({pv.summary.applicable} kayıt)</button>
              </ActionForm>
              <ActionForm action={cancelImportAction}><input type="hidden" name="batch_id" value={batch.id} /><button className="btn-ghost">İptal et</button></ActionForm>
              <Link href="/admin/aktarim" className="btn-ghost">Kapat</Link>
            </div>
          )}
          {batch.status !== "preview" && <Link href="/admin/aktarim" className="btn-ghost mt-4">Kapat</Link>}
        </div>
      )}

      <div className="card p-5">
        <SectionTitle kicker="Aktarım 0 · ilk kurulum" title="Toplu danışman ekleme" />
        <p className="mb-3 text-sm text-white/60">Tek dosyayla danışmanları ve isterseniz cirolarını birlikte yükler: ad soyad, lig, takım, takım lideri, aktiflik, e-posta, telefon, <b>toplam ciro, işlem sayısı, referans</b>. Kod yoksa sistem verir; olmayan takımlar otomatik oluşturulur. Takımları sonradan yalnızca “Ad Soyad + Takım” sütunlu ayrı bir dosyayla da atayabilirsiniz.</p>
        <a href="/api/sablon/danisman" className="btn-ghost mb-3">⬇ Danışman şablonunu indir</a>
        <ActionForm action={previewImportAction} className="grid gap-3 md:grid-cols-2">
          <input type="hidden" name="kind" value="consultants" />
          <div><label className="label">Dosya (.xlsx / .csv)</label><input name="file" type="file" required accept=".xlsx,.csv,.zip,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,text/csv" className="input" /></div>
          <div><label className="label">Ciro geçerlilik tarihi (dosyada ciro varsa)</label><input name="as_of_date" type="date" defaultValue={asOf} min={comp.start_date} max={comp.end_date} className="input" /></div>
          <label className="flex cursor-pointer items-start gap-3 rounded-lg border border-gold-500/40 bg-gold-500/5 p-3 text-sm md:col-span-2"><input type="checkbox" name="confirmed" className="mt-0.5 h-6 w-6 shrink-0 accent-[#d4af37]" /><span>Dosyada ciro varsa: bu ciroların <b>doğrulanmış yarışma cirosu</b> olduğunu onaylıyorum (yalnızca tamamlanmış, tapusu devredilmiş, ofis payı tahsil edilmiş, belgeli işlemler).</span></label>
          <div><button className="btn-gold">Ön izleme oluştur</button></div>
        </ActionForm>
      </div>

      <div className="grid gap-6 xl:grid-cols-2">
        <div className="card p-5">
          <SectionTitle kicker="Aktarım 1" title="Toplam ciro aktarımı" />
          <p className="mb-3 text-sm text-white/60">Danışmanların <b>doğrulanmış toplam sezon cirosunu</b> günceller (mutlak değer). Aynı dosyanın yeniden yüklenmesi ciroyu artırmaz; değişmeyen satırlar atlanır. Lig ve takım sütunları yalnızca kontrol içindir.</p>
          <a href="/api/sablon/toplam" className="btn-ghost btn-sm mb-4">⬇ Excel şablonunu indir (mevcut danışmanlarla)</a>
          <ActionForm action={previewImportAction} className="space-y-3">
            <input type="hidden" name="kind" value="totals" />
            <div><label className="label">Dosya (.xlsx / .csv)</label><input name="file" type="file" required accept=".xlsx,.csv,.zip,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,text/csv" className="input" /></div>
            <div><label className="label">Toplamların geçerlilik tarihi</label><input name="as_of_date" type="date" required defaultValue={asOf} min={comp.start_date} max={comp.end_date} className="input" /></div>
            <label className="flex items-start gap-2 text-sm"><input type="checkbox" name="confirmed" required className="mt-0.5 h-5 w-5 shrink-0 accent-[#d4af37]" /><span>Dosyadaki toplamların <b>doğrulanmış yarışma cirosu</b> olduğunu onaylıyorum.</span></label>
            <label className="flex items-start gap-2 text-sm"><input type="checkbox" name="active_verified" className="mt-0.5 h-5 w-5 shrink-0 accent-[#d4af37]" /><span>Dosyadaki aktiflik durumları belgelerle doğrulanmıştır.</span></label>
            <button className="btn-gold">Ön izleme oluştur</button>
          </ActionForm>
        </div>
        <div className="card p-5">
          <SectionTitle kicker="Aktarım 2" title="Yeni işlem aktarımı" />
          <p className="mb-3 text-sm text-white/60">Tek tek <b>işlem kayıtları</b> ekler. İşlem No benzersizdir: sistemde veya dosyada tekrar eden işlem ikinci kez eklenmez. Toplam ciro kaydının kapsadığı tarihlerdeki işlemler ciroya ayrıca eklenmez.</p>
          <p className="mb-3 rounded-lg border border-gold-500/30 bg-gold-500/5 p-2 text-xs text-white/70"><b>MyRE/MAX&apos;ten indirdiğiniz işlem listesini doğrudan yükleyebilirsiniz.</b> Danışmanlar adlarından tanınır; ortak işlemlerde tutar eşit bölünür; yalnızca “Onaylandı” durumundaki işlemler ciroya sayılır; aynı dosya tekrar yüklense de hiçbir işlem iki kez eklenmez.</p>
          <a href="/api/sablon/islem" className="btn-ghost btn-sm mb-4">⬇ İşlem şablonunu indir</a>
          <ActionForm action={previewImportAction} className="space-y-3">
            <input type="hidden" name="kind" value="transactions" />
            <div><label className="label">Dosya (.xlsx / .csv)</label><input name="file" type="file" required accept=".xlsx,.csv,.zip,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,text/csv" className="input" /></div>
            <div><label className="label">MyRE/MAX dosyasında tutar</label>
              <select name="vat" defaultValue="gross" className="input"><option value="gross">Dosyadaki gibi (KDV dahil)</option><option value="net">KDV hariç hesapla (÷ 1,20)</option></select></div>
            <button className="btn-gold">Ön izleme oluştur</button>
          </ActionForm>
        </div>
      </div>

      <div className="card p-5">
        <SectionTitle kicker="Geçmiş" title="Aktarımlar" />
<div className="overflow-x-auto">        <table className="table">
          <thead><tr><th>Dosya</th><th>Tür</th><th>Durum</th><th>Oluşturma</th><th>Uygulama</th><th></th></tr></thead>
          <tbody>
            {history.map((b) => (
              <tr key={b.id}>
                <td>{b.file_name}</td><td>{b.kind === "consultants" ? "Danışman" : b.kind === "totals" ? "Toplam ciro" : "İşlem"}</td>
                <td>{b.status === "applied" ? "Uygulandı" : b.status === "preview" ? "Ön izleme" : "İptal"}</td>
                <td>{dateTimeTr(b.created_at)}</td><td>{dateTimeTr(b.applied_at)}</td>
                <td><Link href={`/admin/aktarim?onizleme=${b.id}`} className="btn-ghost btn-sm">Aç</Link></td>
              </tr>
            ))}
            {history.length === 0 && <tr><td colSpan={6} className="py-4 text-center text-white/40">Aktarım yok</td></tr>}
          </tbody>
        </table></div>
      </div>
    </>
  );
}
