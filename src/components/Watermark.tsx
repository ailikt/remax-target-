"use client";
import { useEffect } from "react";

/** İzleyici için: ekran boyunca silik ad + tarih filigranı; kopyalama, sağ tık ve yazdırma kapalı */
export function Watermark({ text }: { text: string }) {
  useEffect(() => {
    const block = (e: Event) => e.preventDefault();
    document.addEventListener("copy", block);
    document.addEventListener("cut", block);
    document.addEventListener("contextmenu", block);
    document.addEventListener("dragstart", block);
    const prev = document.body.style.userSelect;
    document.body.style.userSelect = "none";
    return () => {
      document.removeEventListener("copy", block);
      document.removeEventListener("cut", block);
      document.removeEventListener("contextmenu", block);
      document.removeEventListener("dragstart", block);
      document.body.style.userSelect = prev;
    };
  }, []);
  const svg = `<svg xmlns='http://www.w3.org/2000/svg' width='420' height='220'><text x='10' y='120' fill='white' fill-opacity='0.07' font-family='Arial' font-size='18' transform='rotate(-24 210 110)'>${text.replace(/[<>&']/g, "")}</text></svg>`;
  return (
    <>
      <style>{`@media print { body * { visibility: hidden !important; } body::after { content: "Bu içerik yazdırılamaz."; visibility: visible; } }`}</style>
      <div aria-hidden className="pointer-events-none fixed inset-0 z-[60]" style={{ backgroundImage: `url("data:image/svg+xml;utf8,${encodeURIComponent(svg)}")` }} />
    </>
  );
}
