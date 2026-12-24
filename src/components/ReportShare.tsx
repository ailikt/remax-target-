"use client";
import { useState } from "react";

/** Rapor bağlantısını kopyala / WhatsApp ile gönder / aç */
export function ReportShare({ url, waHref }: { url: string; waHref: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="flex flex-wrap gap-2">
      <a href={waHref} target="_blank" rel="noopener noreferrer" className="btn-gold btn-sm">💬 WhatsApp ile gönder</a>
      <button type="button" className="btn-ghost btn-sm" onClick={async () => { try { await navigator.clipboard.writeText(url); setCopied(true); setTimeout(() => setCopied(false), 2000); } catch { window.prompt("Bağlantıyı kopyalayın:", url); } }}>{copied ? "Kopyalandı ✓" : "🔗 Bağlantıyı kopyala"}</button>
      <a href={url} target="_blank" rel="noopener noreferrer" className="btn-ghost btn-sm">👁️ Raporu aç</a>
    </div>
  );
}
