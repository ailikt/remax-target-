"use client";
import { useEffect, useState } from "react";

export function Countdown({ end, compact }: { end: string; compact?: boolean }) {
  // Bitiş günü İstanbul saatiyle 23:59:59
  const target = new Date(`${end}T23:59:59+03:00`).getTime();
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    setNow(Date.now());
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);
  const diff = Math.max(0, target - (now ?? target));
  const d = Math.floor(diff / 86400000), h = Math.floor((diff / 3600000) % 24), m = Math.floor((diff / 60000) % 60), s = Math.floor((diff / 1000) % 60);
  const parts: [number, string][] = [[d, "Gün"], [h, "Saat"], [m, "Dk"], [s, "Sn"]];
  return (
    <div className="flex gap-2" suppressHydrationWarning>
      {parts.map(([v, l]) => (
        <div key={l} className={`rounded-lg border border-gold-500/30 bg-navy-950/60 text-center ${compact ? "min-w-[48px] px-2 py-1" : "min-w-[64px] px-3 py-2"}`}>
          <div className={`font-display font-bold tabular-nums text-gold-300 ${compact ? "text-xl" : "text-3xl"}`}>{now === null ? "--" : String(v).padStart(2, "0")}</div>
          <div className="text-[10px] uppercase tracking-widest text-white/50">{l}</div>
        </div>
      ))}
    </div>
  );
}
