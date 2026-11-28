"use client";
import { useRouter } from "next/navigation";
import { useEffect, useRef } from "react";

/** Yönetimin onayladığı güncellemeler ekranlara otomatik yansır (veri sürümü değişince yenile). */
export function AutoRefresh({ interval = 15000 }: { interval?: number }) {
  const router = useRouter();
  const last = useRef<string | null>(null);
  useEffect(() => {
    let alive = true;
    const tick = async () => {
      try {
        const r = await fetch("/api/version", { cache: "no-store" });
        const { version } = await r.json();
        if (last.current && version !== last.current && alive) router.refresh();
        last.current = version;
      } catch {}
    };
    tick();
    const id = setInterval(tick, interval);
    return () => { alive = false; clearInterval(id); };
  }, [router, interval]);
  return null;
}
