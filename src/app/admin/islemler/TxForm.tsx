import { ActionForm } from "@/components/ActionForm";
import { TX_STATUS_LABELS } from "@/lib/defaults";
import type { Consultant, Transaction } from "@/lib/types";
import { saveTransactionAction } from "../actions";

export function TxForm({ people, tx, today }: { people: Consultant[]; tx?: Transaction; today: string }) {
  return (
    <ActionForm action={saveTransactionAction} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4" resetOnSuccess={!tx}>
      {tx && <input type="hidden" name="id" value={tx.id} />}
      <div className="lg:col-span-2"><label className="label">Danışman *</label>
        <select name="consultant_id" required defaultValue={tx?.consultant_id ?? ""} className="input"><option value="" disabled>— Seçin —</option>{people.map((p) => <option key={p.id} value={p.id}>{p.code} · {p.full_name}</option>)}</select></div>
      <div><label className="label">İşlem no *</label><input name="external_ref" required defaultValue={tx?.external_ref} className="input" placeholder="ISL-2026-0001" /></div>
      <div><label className="label">İşlem (tapu) tarihi *</label><input name="transaction_date" type="date" required defaultValue={tx?.transaction_date ?? today} className="input" /></div>
      <div><label className="label">Ofis cirosu (TL) *</label><input name="amount" inputMode="decimal" required defaultValue={tx?.amount} className="input" placeholder="250000" /></div>
      <div><label className="label">Durum *</label>
        <select name="status" defaultValue={tx?.status ?? "completed"} className="input">{Object.entries(TX_STATUS_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></div>
      <div className="lg:col-span-2"><label className="label">Açıklama</label><input name="description" defaultValue={tx?.description ?? ""} className="input" /></div>
      <div className="flex flex-wrap gap-4 sm:col-span-2 lg:col-span-4">
        {[["title_deed_transferred", "Tapu devri gerçekleşti"], ["office_share_collected", "Ofis payı tahsil edildi"], ["documents_verified", "Belgelerle doğrulandı"]].map(([k, l]) => (
          <label key={k} className="flex items-center gap-2 text-sm"><input type="checkbox" name={k} defaultChecked={tx ? (tx[k as keyof Transaction] as boolean) : false} className="h-4 w-4 accent-[#d4af37]" />{l}</label>
        ))}
      </div>
      <div className="sm:col-span-2 lg:col-span-4"><button className="btn-gold">{tx ? "İşlemi güncelle" : "İşlemi kaydet"}</button>
        <span className="ml-3 text-xs text-white/40">Yalnızca tamamlanmış + tapu devri + ofis payı + belge doğrulamalı işlemler ciroya dahil edilir.</span></div>
    </ActionForm>
  );
}
