import type { CategoryStatus, Phase } from "@/lib/engine/types";
import { initials } from "@/lib/format";

export function Avatar({ name, url, size = 40, ring }: { name: string; url?: string | null; size?: number; ring?: string }) {
  const style = { width: size, height: size, fontSize: size * 0.38 };
  return url ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={url} alt={name} style={style} className={`shrink-0 rounded-full object-cover ring-2 ${ring ?? "ring-gold-500/60"}`} />
  ) : (
    <div style={style} className={`flex shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-navy-600 to-navy-800 font-display font-bold text-gold-300 ring-2 ${ring ?? "ring-gold-500/40"}`}>
      {initials(name)}
    </div>
  );
}

export const leagueTone: Record<string, { text: string; bg: string; border: string; bar: string }> = {
  gold: { text: "text-gold-400", bg: "bg-gold-500/15", border: "border-gold-500/50", bar: "from-gold-600 to-gold-300" },
  crimson: { text: "text-crimson-400", bg: "bg-crimson-500/15", border: "border-crimson-500/50", bar: "from-crimson-600 to-crimson-400" },
  royal: { text: "text-royal-400", bg: "bg-royal-500/15", border: "border-royal-500/50", bar: "from-royal-600 to-royal-400" },
};
export const tone = (c?: string | null) => leagueTone[c ?? "gold"] ?? leagueTone.gold;

export function StatusBadge({ status }: { status: CategoryStatus }) {
  const m: Record<CategoryStatus, [string, string]> = {
    leader: ["Güncel Lider", "bg-gold-500/15 text-gold-300 border border-gold-500/40"],
    winner: ["Kazanan", "bg-gold-500 text-[#050c1f]"],
    no_candidate: ["Şartı sağlayan yok", "bg-white/10 text-white/60"],
    tie_pending_decision: ["Eşitlik · Yönetim kararı bekleniyor", "bg-crimson-500/20 text-crimson-400 border border-crimson-500/40"],
    awaiting_dependency: ["Karara bağlı", "bg-crimson-500/15 text-crimson-400"],
  };
  const [label, cls] = m[status];
  return <span className={`badge ${cls}`}>{label}</span>;
}

export function PhaseBadge({ phase }: { phase: Phase }) {
  const m: Record<Phase, [string, string]> = {
    upcoming: ["Başlamadı", "bg-white/10 text-white/70"],
    live: ["Sezon devam ediyor", "bg-emerald-500/15 text-emerald-300"],
    ended: ["Sezon bitti · Sonuçlar onay bekliyor", "bg-crimson-500/15 text-crimson-400"],
    finalized: ["Sonuçlar kesinleşti", "bg-gold-500 text-[#050c1f]"],
  };
  const [l, c] = m[phase];
  return <span className={`badge ${c}`}><span className="h-1.5 w-1.5 rounded-full bg-current" />{l}</span>;
}

export function Progress({ value, className = "", bar = "from-gold-600 to-gold-300" }: { value: number; className?: string; bar?: string }) {
  return (
    <div className={`h-2 w-full overflow-hidden rounded-full bg-white/10 ${className}`}>
      <div className={`h-full rounded-full bg-gradient-to-r ${bar}`} style={{ width: `${Math.max(0, Math.min(100, value))}%` }} />
    </div>
  );
}

export function Check({ ok, label }: { ok: boolean; label: string }) {
  return (
    <div className={`flex items-center gap-2 text-sm ${ok ? "text-emerald-300" : "text-crimson-400"}`}>
      <span className={`flex h-5 w-5 items-center justify-center rounded-full text-[11px] font-bold ${ok ? "bg-emerald-500/20" : "bg-crimson-500/20"}`}>{ok ? "✓" : "✕"}</span>
      {label}
    </div>
  );
}

export function SectionTitle({ kicker, title, right }: { kicker?: string; title: string; right?: React.ReactNode }) {
  return (
    <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
      <div>
        {kicker && <div className="text-[11px] font-semibold uppercase tracking-[.25em] text-gold-400">{kicker}</div>}
        <h2 className="h-display text-2xl font-bold">{title}</h2>
      </div>
      {right}
    </div>
  );
}

export function RankDelta({ v }: { v: number | null }) {
  if (v === null) return <span className="text-white/40">—</span>;
  if (v === 0) return <span className="text-white/60">= 0</span>;
  return v > 0 ? <span className="font-semibold text-emerald-400">▲ {v}</span> : <span className="font-semibold text-crimson-400">▼ {Math.abs(v)}</span>;
}

export function Flash({ msg }: { msg?: { ok?: string; error?: string } | null }) {
  if (!msg || (!msg.ok && !msg.error)) return null;
  return msg.error ? (
    <div role="alert" data-flash="error" className="rounded-lg border border-crimson-500/50 bg-crimson-500/15 px-3 py-2 text-sm text-crimson-400">{msg.error}</div>
  ) : (
    <div role="status" data-flash="ok" className="rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-3 py-2 text-sm text-emerald-300">{msg.ok}</div>
  );
}
