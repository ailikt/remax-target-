"use client";
import { useRef, useState, useTransition } from "react";
import Link from "next/link";
import { perfUploadAction, type PerfState } from "@/app/performans/actions";

const tl = (n: number | null) => (n == null ? "—" : n.toLocaleString("tr-TR", { maximumFractionDigits: 2 }) + " TL");
const LABEL: Record<string, [string, string]> = {
  new: ["Yeni", "bg-emerald-500/20 text-emerald-300"], update: ["Güncellenecek", "bg-royal-500/20 text-royal-400"], same: ["Zaten kayıtlı", "bg-white/10 text-white/50"],
  unmatched: ["Eşleşmedi", "bg-gold-500/20 text-gold-300"], error: ["Hata", "bg-crimson-500/20 text-crimson-400"],
};

export function PerfUpload({ year, today }: { year: string; today: string }) {
  const ref = useRef<HTMLFormElement>(null);
  const [state, setState] = useState<PerfState>(null);
  const [pending, start] = useTransition();
  const [filter, setFilter] = useState<string>("all");
  const send = (mode: "preview" | "apply") => {
    const fd = new FormData(ref.current!);
    fd.set("mode", mode);
    start(async () => setState(await perfUploadAction(fd)));
  };
  const p = state?.preview;
  const rows = p ? p.rows.filter((r) => filter === "all" || r.action === filter) : [];
  return (
    <div className="space-y-4">
      <form ref={ref} onSubmit={(e) => { e.preventDefault(); send("preview"); }} className="grid gap-3 sm:grid-cols-[2fr_110px_170px_auto] sm:items-end">
        <div><label className="label" htmlFor="pf-file">MyRE/MAX Excel dosyası</label><input id="pf-file" name="file" type="file" accept=".xlsx,.xls,.csv" required className="input" onChange={() => setState(null)} /></div>
        <div><label className="label" htmlFor="pf-y">Yıl</label><input id="pf-y" name="year" defaultValue={year} inputMode="numeric" pattern="\d{4}" className="input" onChange={() => setState(null)} /></div>
        <div><label className="label" htmlFor="pf-d">Rapor tarihi</label><input id="pf-d" name="as_of" type="date" defaultValue={today} className="input" onChange={() => setState(null)} /></div>
        <button className="btn-gold" disabled={pending}>{pending ? "Okunuyor…" : "1 · Önizle"}</button>
      </form>
      {state?.error && <div className="rounded-lg border border-crimson-500/40 bg-crimson-500/10 p-3 text-sm text-crimson-200">{state.error}</div>}
      {state?.ok && <div className="rounded-lg border border-emerald-500/40 bg-emerald-500/10 p-3 text-sm text-emerald-300">{state.ok} <Link href="/performans" className="underline">Performans sayfasına git →</Link></div>}
      {state?.report && (() => {
        const r = state.report;
        return (
          <div className="space-y-3">
            <p className="rounded-lg border border-royal-500/30 bg-royal-500/10 p-3 text-sm">📋 <b>Danışman performans raporu</b> tanındı · <b>{r.year}</b> yılı, <b>{r.asOf.split("-").reverse().join(".")}</b> itibarıyla · {r.rows.length} danışman · toplam ciro <b className="text-gold-300">{tl(r.total)}</b> · {r.deals.toLocaleString("tr-TR")} işlem.
              {r.replaces && <> Bu yıl için daha önce yüklenen rapor ({r.replaces.asOf.split("-").reverse().join(".")}) <b>bunun yerine geçecek</b>.</>}</p>
            {r.unmatched > 0 && <p className="text-xs text-white/60">{r.unmatched} kişi sistemdeki danışman listesinde bulunamadı; yine de sıralamada adıyla görünür (eşleşenler kendi satırını vurgulu görür).</p>}
            <div className="max-h-[420px] overflow-auto rounded-xl border border-white/10">
              <table className="table">
                <thead className="sticky top-0 bg-navy-900"><tr><th>Danışman</th><th>Sistemde</th><th className="text-right">Toplam ciro</th><th className="text-right">Satılık</th><th className="text-right">Kiralık</th><th className="text-right">İşlem</th><th className="text-right">Portföy</th></tr></thead>
                <tbody>{r.rows.map((x, i) => (
                  <tr key={i}><td>{x.name}</td><td>{x.matched ? <span className="text-emerald-300">✓ {x.matched !== x.name ? x.matched : ""}</span> : <span className="text-xs text-white/40">eşleşmedi</span>}</td>
                    <td className="text-right tabular-nums">{tl(x.total_revenue)}</td><td className="text-right tabular-nums text-white/60">{tl(x.sale_revenue)}</td><td className="text-right tabular-nums text-white/60">{tl(x.rent_revenue)}</td>
                    <td className="text-right">{x.deal_count.toLocaleString("tr-TR")}</td><td className="text-right">{x.listed_total}</td></tr>
                ))}</tbody>
              </table>
            </div>
            <button type="button" onClick={() => send("apply")} disabled={pending} className="btn-gold">{pending ? "Kaydediliyor…" : `2 · Onayla ve kaydet (${r.rows.length} danışman)`}</button>
          </div>
        );
      })()}
      {p && (
        <div className="space-y-3">
          <div className="flex flex-wrap gap-2 text-sm">
            {([["all", `Tümü (${p.rows.length})`], ["new", `Yeni ${p.summary.new}`], ["update", `Güncellenecek ${p.summary.update}`], ["same", `Zaten kayıtlı ${p.summary.same}`], ["unmatched", `Eşleşmedi ${p.summary.unmatched}`], ["error", `Hata ${p.summary.error}`]] as const).map(([k, t]) => (
              <button key={k} type="button" onClick={() => setFilter(k)} className={`rounded-full px-3 py-1 ${filter === k ? "bg-gold-500 text-[#050c1f]" : "bg-white/5 text-white/70"}`}>{t}</button>
            ))}
          </div>
          <p className="text-sm text-white/60">Dosyadaki yıllar: <b>{p.summary.years.join(", ") || "—"}</b> · Onaylı işlemlerin toplamı: <b className="text-gold-300">{tl(p.summary.approvedTotal)}</b>. Yalnızca MyRE/MAX'te <b>“Onaylandı”</b> olan işlemler ciroya sayılır; beklemedekiler ayrı gösterilir.</p>
          {p.summary.unmatched > 0 && <p className="rounded-lg border border-gold-500/30 bg-gold-500/10 p-3 text-sm text-gold-200">⚠️ {p.summary.unmatched} satırdaki danışman adı sistemde bulunamadı. Bu satırlar atlanır; Danışmanlar sayfasında adı MyRE/MAX'teki ile aynı yapıp dosyayı tekrar yükleyebilirsiniz (daha önce eklenenler iki kez eklenmez).</p>}
          <div className="max-h-[480px] overflow-auto rounded-xl border border-white/10">
            <table className="table">
              <thead className="sticky top-0 bg-navy-900"><tr><th>Satır</th><th>Kod</th><th>Danışman</th><th>Tarih</th><th className="text-right">Pay (TL)</th><th>Tip</th><th>MyRE/MAX durumu</th><th>Sonuç</th></tr></thead>
              <tbody>{rows.slice(0, 500).map((r, i) => (
                <tr key={i}><td>{r.row}</td><td>{r.kod}</td><td>{r.consultantName ?? r.name}{r.partners && <div className="text-[10px] text-white/40">Ortak: {r.partners}</div>}</td><td>{r.date ? r.date.split("-").reverse().join(".") : "—"}</td>
                  <td className="text-right tabular-nums">{tl(r.amount)}</td><td>{r.type ?? ""}</td><td>{r.rawStatus}</td>
                  <td><span className={`badge ${LABEL[r.action][1]}`}>{LABEL[r.action][0]}</span>{r.message && <div className="text-[10px] text-white/50">{r.message}</div>}</td></tr>
              ))}</tbody>
            </table>
          </div>
          {p.summary.new + p.summary.update > 0
            ? <button type="button" onClick={() => send("apply")} disabled={pending} className="btn-gold">{pending ? "Kaydediliyor…" : `2 · Onayla ve kaydet (${p.summary.new} yeni, ${p.summary.update} güncelleme)`}</button>
            : <p className="text-sm text-white/60">Kaydedilecek yeni ya da değişen işlem yok.</p>}
        </div>
      )}
    </div>
  );
}
