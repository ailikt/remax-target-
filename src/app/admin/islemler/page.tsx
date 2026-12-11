import Link from "next/link";
import { ActionForm } from "@/components/ActionForm";
import { SectionTitle } from "@/components/ui";
import { todayIso } from "@/lib/config";
import { TX_STATUS_LABELS } from "@/lib/defaults";
import { latestTotal, transactionEligibility } from "@/lib/engine/engine";
import { dateTr, tl } from "@/lib/format";
import { currentCompetition, loadDataset } from "@/lib/services/competition";
import { voidTransactionAction } from "../actions";
import { TxForm } from "./TxForm";

export default async function TxPage({ searchParams }: { searchParams: Promise<{ q?: string; danisman?: string; durum?: string; uygunluk?: string; duzenle?: string; kaynak?: string }> }) {
  const comp = (await currentCompetition())!;
  const ds = await loadDataset(comp.id);
  const sp = await searchParams;
  const period = { start: comp.start_date, end: comp.end_date };
  const people = [...ds.consultants].sort((a, b) => a.code.localeCompare(b.code));
  const name = (id: string) => ds.consultants.find((c) => c.id === id)?.full_name ?? "?";
  const q = (sp.q ?? "").toUpperCase();
  const rows = ds.transactions
    .map((t) => ({ t, el: transactionEligibility(t, period), tot: latestTotal(ds.totals, t.consultant_id) }))
    .filter(({ t, el }) =>
      (!q || t.external_ref.includes(q) || name(t.consultant_id).toLocaleUpperCase("tr").includes(q)) && (!sp.danisman || t.consultant_id === sp.danisman) && (!sp.durum || t.status === sp.durum) &&
      (!sp.kaynak || t.source === sp.kaynak) && (!sp.uygunluk || (sp.uygunluk === "evet" ? el.eligible : !el.eligible && !t.voided)))
    .sort((a, b) => (a.t.transaction_date < b.t.transaction_date ? 1 : -1));
  const editing = sp.duzenle ? ds.transactions.find((t) => t.id === sp.duzenle) : undefined;
  const sum = rows.filter((r) => r.el.eligible).reduce((s, r) => s + r.t.amount, 0);

  return (
    <>
      <div className="card p-5" id="form">
        <SectionTitle kicker={editing ? "Hatalı kaydı düzelt" : "İşlem bazlı ciro"} title={editing ? `Düzenle: ${editing.external_ref}` : "Yeni işlem ekle"} right={editing && <Link href="/admin/islemler" className="btn-ghost btn-sm">Vazgeç</Link>} />
        <TxForm key={editing?.id ?? "new"} people={people} tx={editing} today={todayIso()} />
      </div>
      <div className="card p-5">
        <SectionTitle kicker={`${rows.length} işlem · ciroya dahil toplam ${tl(sum)}`} title="İşlemler" />
        <form className="mb-4 flex flex-wrap gap-2">
          <input name="q" defaultValue={sp.q} placeholder="İşlem no / danışman" className="input max-w-[200px]" />
          <select name="danisman" defaultValue={sp.danisman ?? ""} className="input max-w-[200px]"><option value="">Tüm danışmanlar</option>{people.map((p) => <option key={p.id} value={p.id}>{p.full_name}</option>)}</select>
          <select name="durum" defaultValue={sp.durum ?? ""} className="input max-w-[160px]"><option value="">Tüm durumlar</option>{Object.entries(TX_STATUS_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
          <select name="uygunluk" defaultValue={sp.uygunluk ?? ""} className="input max-w-[180px]"><option value="">Ciro uygunluğu</option><option value="evet">Ciroya dahil</option><option value="hayir">Dahil değil</option></select>
          <select name="kaynak" defaultValue={sp.kaynak ?? ""} className="input max-w-[150px]"><option value="">Tüm kaynaklar</option><option value="manual">Manuel</option><option value="import">Aktarım</option></select>
          <button className="btn-gold">Filtrele</button><Link href="/admin/islemler" className="btn-ghost">Temizle</Link>
        </form>
        <div className="overflow-x-auto">
          <table className="table">
            <thead><tr><th>İşlem no</th><th>Danışman</th><th>Tarih</th><th>Durum</th><th className="text-right">Tutar</th><th>Ciro</th><th>İşlemler</th></tr></thead>
            <tbody>
              {rows.map(({ t, el, tot }) => (
                <tr key={t.id} className={t.voided ? "opacity-50" : ""}>
                  <td className="font-mono text-xs">{t.external_ref}<div className="text-[10px] text-white/40">{t.source === "import" ? "aktarım" : "manuel"}</div></td>
                  <td>{name(t.consultant_id)}</td>
                  <td className="whitespace-nowrap">{dateTr(t.transaction_date)}</td>
                  <td>{TX_STATUS_LABELS[t.status]}<div className="text-[10px] text-white/40">{t.title_deed_transferred ? "Tapu ✓" : "Tapu ✕"} · {t.office_share_collected ? "Pay ✓" : "Pay ✕"} · {t.documents_verified ? "Belge ✓" : "Belge ✕"}</div></td>
                  <td className="whitespace-nowrap text-right tabular-nums">{tl(t.amount)}</td>
                  <td className="max-w-[220px] text-xs">
                    {t.voided ? <span className="text-crimson-400">İptal: {t.void_reason}</span>
                      : el.eligible ? (tot && t.transaction_date <= tot.as_of_date ? <span className="text-white/60">Toplam kaydı kapsamında</span> : <span className="text-emerald-300">✓ Dahil</span>)
                      : <span className="text-crimson-400">{el.reasons.join(", ")}</span>}
                  </td>
                  <td>
                    <div className="flex flex-wrap gap-1">
                      <Link href={`/admin/islemler?duzenle=${t.id}#form`} className="btn-ghost btn-sm">Düzenle</Link>
                      {t.voided ? (
                        <ActionForm action={voidTransactionAction} inlineFlash={false}><input type="hidden" name="id" value={t.id} /><input type="hidden" name="restore" value="1" /><button className="btn-ghost btn-sm">Geri al</button></ActionForm>
                      ) : (
                        <ActionForm action={voidTransactionAction} className="flex gap-1" confirm="İşlem hatalı kayıt olarak iptal edilsin mi?">
                          <input type="hidden" name="id" value={t.id} />
                          <input name="reason" required placeholder="Gerekçe" className="input w-24 py-1 text-xs" />
                          <button className="btn-ghost btn-sm text-crimson-400">İptal</button>
                        </ActionForm>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
              {rows.length === 0 && <tr><td colSpan={7} className="py-6 text-center text-white/40">İşlem bulunamadı</td></tr>}
            </tbody>
          </table>
        </div>
      </div>
    </>
  );
}
