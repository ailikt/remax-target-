/** TV modu her zaman karanlık temada (ofis ekranı) */
export default function TvLayout({ children }: { children: React.ReactNode }) {
  return <div className="theme-dark min-h-screen bg-navy-950 text-white">{children}</div>;
}
