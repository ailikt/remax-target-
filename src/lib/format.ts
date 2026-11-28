export const tl = (n: number) => new Intl.NumberFormat("tr-TR", { maximumFractionDigits: 0 }).format(n) + " TL";
export const tlShort = (n: number) =>
  n >= 1_000_000 ? `${(n / 1_000_000).toLocaleString("tr-TR", { maximumFractionDigits: 2 })} M TL` : n >= 1000 ? `${Math.round(n / 1000).toLocaleString("tr-TR")} B TL` : `${n} TL`;
export const pct = (n: number) => `%${n.toLocaleString("tr-TR", { maximumFractionDigits: 1 })}`;
export const dateTr = (iso: string | null | undefined) => {
  if (!iso) return "—";
  const d = iso.length === 10 ? new Date(iso + "T12:00:00Z") : new Date(iso);
  return d.toLocaleDateString("tr-TR", { day: "2-digit", month: "long", year: "numeric", timeZone: "Europe/Istanbul" });
};
export const dateTimeTr = (iso: string | null | undefined) =>
  iso ? new Date(iso).toLocaleString("tr-TR", { dateStyle: "short", timeStyle: "short", timeZone: "Europe/Istanbul" }) : "—";
export const initials = (name: string) => name.split(" ").filter(Boolean).slice(0, 2).map((s) => s[0]).join("").toLocaleUpperCase("tr");
