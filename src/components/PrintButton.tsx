"use client";
export function PrintButton() {
  return <button type="button" onClick={() => window.print()} className="no-print rounded-full border border-[#0a1733]/20 bg-white px-4 py-2 text-sm font-semibold text-[#0a1733] shadow-sm hover:bg-slate-50">⬇️ PDF olarak kaydet / yazdır</button>;
}
