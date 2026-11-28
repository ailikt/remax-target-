"use client";
import { useEffect, useRef, useState } from "react";

/** 1920×1080 sahne, ekrana orantılı ölçeklenir; slaytlar otomatik döner. */
export function TvStage({ slides, seconds = 12, versionKey }: { slides: React.ReactNode[]; seconds?: number; versionKey?: string }) {
  const [i, setI] = useState(0);
  const [scale, setScale] = useState(1);
  const [paused, setPaused] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const fit = () => setScale(Math.min(window.innerWidth / 1920, window.innerHeight / 1080));
    fit();
    window.addEventListener("resize", fit);
    return () => window.removeEventListener("resize", fit);
  }, []);
  useEffect(() => {
    if (paused) return;
    const id = setInterval(() => setI((x) => (x + 1) % slides.length), seconds * 1000);
    return () => clearInterval(id);
  }, [slides.length, seconds, paused]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight") setI((x) => (x + 1) % slides.length);
      if (e.key === "ArrowLeft") setI((x) => (x - 1 + slides.length) % slides.length);
      if (e.key === " ") setPaused((p) => !p);
      if (e.key === "f") document.documentElement.requestFullscreen?.();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [slides.length]);
  // Veri sürümü değişince sayfayı yenile (yönetim onaylı güncellemeler)
  useEffect(() => {
    const id = setInterval(async () => {
      try {
        const r = await fetch(`/api/version${versionKey ? `?key=${encodeURIComponent(versionKey)}` : ""}`, { cache: "no-store" });
        const { version } = await r.json();
        const prev = sessionStorage.getItem("tl_tv_v");
        if (prev && prev !== version) location.reload();
        sessionStorage.setItem("tl_tv_v", version);
      } catch {}
    }, 20000);
    return () => clearInterval(id);
  }, [versionKey]);

  return (
    <div className="fixed inset-0 flex items-center justify-center overflow-hidden bg-navy-950">
      <div ref={ref} style={{ width: 1920, height: 1080, transform: `scale(${scale})`, transformOrigin: "center" }} className="relative shrink-0">
        {slides.map((s, idx) => (
          <div key={idx} className={`absolute inset-0 transition-opacity duration-1000 ${idx === i ? "opacity-100" : "pointer-events-none opacity-0"}`}>{s}</div>
        ))}
        <div className="absolute bottom-6 left-1/2 flex -translate-x-1/2 gap-2">
          {slides.map((_, idx) => <button key={idx} aria-label={`Slayt ${idx + 1}`} onClick={() => setI(idx)} className={`h-2 rounded-full transition-all ${idx === i ? "w-12 bg-gold-400" : "w-2 bg-white/30"}`} />)}
        </div>
      </div>
      <div className="fixed right-3 top-3 flex gap-2 opacity-30 transition hover:opacity-100">
        <button className="btn-ghost btn-sm" onClick={() => setPaused((p) => !p)}>{paused ? "▶ Oynat" : "❚❚ Duraklat"}</button>
        <button className="btn-ghost btn-sm" onClick={() => document.documentElement.requestFullscreen?.()}>⛶ Tam ekran</button>
      </div>
    </div>
  );
}
