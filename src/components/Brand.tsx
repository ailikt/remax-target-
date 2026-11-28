export function Crest({ className = "h-10 w-10" }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden>
      <defs>
        <linearGradient id="g" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor="#f3dc8b" /><stop offset=".5" stopColor="#d4af37" /><stop offset="1" stopColor="#8f711f" /></linearGradient>
      </defs>
      <path d="M32 3 56 11v19c0 15-10 26-24 31C18 56 8 45 8 30V11z" fill="#0a1733" stroke="url(#g)" strokeWidth="3" />
      <path d="M32 3v58C18 56 8 45 8 30V11z" fill="#dc1c2e" opacity=".9" />
      <path d="M32 3 56 11v19c0 15-10 26-24 31z" fill="#1f5fd6" opacity=".9" />
      <path d="M22 22h20v5c0 6-4 10-10 10s-10-4-10-10zM18 23h4v3c-3 0-4-1-4-3zm28 0h-4v3c3 0 4-1 4-3zM29 37h6v5h4v4H25v-4h4z" fill="url(#g)" />
    </svg>
  );
}

export function Wordmark({ sub = true }: { sub?: boolean }) {
  return (
    <div className="flex items-center gap-3">
      <Crest />
      <div className="leading-none">
        <div className="h-display text-xl font-bold"><span className="gold-text">TARGET</span> <span className="text-white">LEAGUE</span></div>
        {sub && <div className="mt-1 text-[10px] font-semibold uppercase tracking-[.25em] text-white/50">RE/MAX Target İzmir</div>}
      </div>
    </div>
  );
}
