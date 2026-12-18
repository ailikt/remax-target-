"use client";
import { useEffect, useState } from "react";

/** Kutlama kartı: görsel + indir + (telefonda) WhatsApp/Instagram vb. ile paylaş */
export function CardShare({ src, fileName, title, size = 360 }: { src: string; fileName: string; title: string; size?: number }) {
  const [canShare, setCanShare] = useState(false);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    try {
      const probe = new File([new Blob()], "x.png", { type: "image/png" });
      setCanShare(typeof navigator !== "undefined" && !!navigator.canShare && navigator.canShare({ files: [probe] }));
    } catch { setCanShare(false); }
  }, []);
  async function share() {
    setBusy(true);
    try {
      const blob = await (await fetch(src)).blob();
      await navigator.share({ files: [new File([blob], fileName, { type: "image/png" })], title });
    } catch { /* kullanıcı vazgeçti */ } finally { setBusy(false); }
  }
  return (
    <div className="flex flex-col items-center gap-3">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={src} alt={title} width={size} height={size} className="w-full rounded-2xl border border-gold-500/40 shadow-gold" style={{ maxWidth: size }} loading="lazy" />
      <div className="flex flex-wrap justify-center gap-2">
        <a href={src} download={fileName} className="btn-gold btn-sm">⬇ Kartı indir</a>
        {canShare && <button type="button" onClick={share} disabled={busy} className="btn-ghost btn-sm">📤 Paylaş</button>}
      </div>
    </div>
  );
}
