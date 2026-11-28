import Link from "next/link";
import { SectionTitle } from "@/components/ui";
import { getStore } from "@/lib/data";
import { dateTimeTr } from "@/lib/format";
import { currentCompetition } from "@/lib/services/competition";

export default async function AuditPage({ searchParams }: { searchParams: Promise<{ q?: string; sayfa?: string }> }) {
  const comp = (await currentCompetition())!;
  const sp = await searchParams;
  const page = Math.max(1, Number(sp.sayfa) || 1);
  const all = (await getStore().list("audit_log")).filter((a) => a.competition_id === comp.id || a.competition_id === null)
    .filter((a) => !sp.q || `${a.action} ${a.actor_name} ${a.entity}`.toLowerCase().includes(sp.q.toLowerCase()))
    .sort((a, b) => (a.at < b.at ? 1 : -1));
  const rows = all.slice((page - 1) * 50, page * 50);
  return (
    <div className="card p-5">
      <SectionTitle kicker={`${all.length} kayıt`} title="Değişiklik kayıtları (denetim)" />
      <form className="mb-3 flex gap-2"><input name="q" defaultValue={sp.q} placeholder="İşlem / yönetici ara" className="input max-w-xs" /><button className="btn-gold">Ara</button></form>
      <div className="overflow-x-auto">
        <table className="table">
          <thead><tr><th>Tarih</th><th>Yönetici</th><th>İşlem</th><th>Kayıt</th><th>Detay</th></tr></thead>
          <tbody>
            {rows.map((a) => (
              <tr key={a.id}>
                <td className="whitespace-nowrap text-xs">{dateTimeTr(a.at)}</td><td>{a.actor_name}</td><td><code className="text-gold-300">{a.action}</code></td>
                <td className="text-xs">{a.entity}<br /><span className="text-white/40">{a.entity_id}</span></td>
                <td className="text-xs">
                  <details><summary className="cursor-pointer text-gold-300">Önce / Sonra</summary>
                    <div className="grid gap-2 md:grid-cols-2"><pre className="max-h-60 overflow-auto whitespace-pre-wrap rounded bg-black/30 p-2">{JSON.stringify(a.before, null, 1)}</pre><pre className="max-h-60 overflow-auto whitespace-pre-wrap rounded bg-black/30 p-2">{JSON.stringify(a.after, null, 1)}</pre></div>
                  </details>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="mt-3 flex gap-2">
        {page > 1 && <Link className="btn-ghost btn-sm" href={`?sayfa=${page - 1}${sp.q ? `&q=${sp.q}` : ""}`}>← Önceki</Link>}
        {page * 50 < all.length && <Link className="btn-ghost btn-sm" href={`?sayfa=${page + 1}${sp.q ? `&q=${sp.q}` : ""}`}>Sonraki →</Link>}
      </div>
    </div>
  );
}
