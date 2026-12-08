"use client";
import { useRef, useState } from "react";

type Msg = { role: "user" | "assistant"; content: string };
const SUGGESTIONS = ["Hedefime ulaşmak için bu hafta neye odaklanmalıyım?", "Takımımın ödül şartları ne durumda?", "Lig liderine yetişmek için ne yapmalıyım?", "Daha fazla portföy için önerin var mı?"];

/** TARGET Koç: danışmanın kendi verilerine göre kişisel öneri veren yapay zekâ asistanı */
export function AssistantChat({ enabled, firstName, consultantId }: { enabled: boolean; firstName: string; consultantId?: string }) {
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const endRef = useRef<HTMLDivElement>(null);

  async function send(text: string) {
    const q = text.trim();
    if (!q || busy) return;
    const next: Msg[] = [...msgs, { role: "user", content: q }];
    setMsgs(next);
    setInput("");
    setBusy(true);
    setNote(null);
    try {
      const r = await fetch("/api/asistan", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ messages: next, consultantId }) });
      const data = (await r.json()) as { text?: string; error?: string; remaining?: number };
      if (data.text) setMsgs([...next, { role: "assistant", content: data.text }]);
      else { setMsgs(msgs); setInput(q); setNote(data.error ?? "Bir hata oluştu."); }
      if (typeof data.remaining === "number") setNote((n) => n ?? `Bugün kalan soru hakkınız: ${data.remaining}`);
    } catch {
      setMsgs(msgs); setInput(q); setNote("Bağlantı hatası, lütfen tekrar deneyin.");
    } finally {
      setBusy(false);
      setTimeout(() => endRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" }), 50);
    }
  }

  return (
    <section className="card border-royal-500/30 p-5">
      <div className="mb-3 flex items-center gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-full bg-gradient-to-br from-royal-500 to-navy-700 text-xl">🤖</div>
        <div>
          <div className="text-[11px] font-bold uppercase tracking-[.2em] text-royal-400">Yapay zekâ asistanı</div>
          <h2 className="h-display text-2xl font-bold">TARGET Koç</h2>
        </div>
      </div>
      {!enabled ? (
        <p className="text-sm text-white/50">Asistan yakında aktif olacak.</p>
      ) : (
        <>
          <div className="max-h-96 space-y-3 overflow-y-auto rounded-lg bg-navy-950/50 p-3">
            {msgs.length === 0 && (
              <p className="text-sm text-white/60">Merhaba {firstName}! Yarışmadaki durumuna bakarak sana kişisel öneriler verebilirim. Ne sormak istersin?</p>
            )}
            {msgs.map((m, i) => (
              <div key={i} className={`flex ${m.role === "user" ? "justify-end" : "justify-start"}`}>
                <div className={`max-w-[85%] whitespace-pre-wrap rounded-2xl px-4 py-2 text-sm leading-relaxed ${m.role === "user" ? "bg-gold-500/20 text-gold-100" : "bg-white/10 text-white/90"}`}>{m.content}</div>
              </div>
            ))}
            {busy && <div className="text-sm text-white/50">TARGET Koç düşünüyor…</div>}
            <div ref={endRef} />
          </div>
          {msgs.length === 0 && (
            <div className="mt-3 flex flex-wrap gap-2">
              {SUGGESTIONS.map((s) => <button key={s} type="button" onClick={() => send(s)} disabled={busy} className="btn-ghost btn-sm">{s}</button>)}
            </div>
          )}
          <form className="mt-3 flex gap-2" onSubmit={(e) => { e.preventDefault(); send(input); }}>
            <input value={input} onChange={(e) => setInput(e.target.value)} maxLength={1000} placeholder="Sorunuzu yazın…" className="input flex-1" disabled={busy} />
            <button className="btn-gold" disabled={busy || !input.trim()}>Gönder</button>
          </form>
          <p className="mt-2 text-xs text-white/40">{note ?? "Asistan yalnızca sizin yarışma verilerinizi görür. Yanıtlar öneri niteliğindedir; resmi sonuçlar yönetim tarafından açıklanır."}</p>
        </>
      )}
    </section>
  );
}
