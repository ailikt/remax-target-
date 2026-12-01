export const tl = (n: number) => new Intl.NumberFormat("tr-TR", { maximumFractionDigits: 0 }).format(n) + " TL";
/** Ciro her yerde tam TL olarak gösterilir (ör. 62.100 TL, 1.250.000 TL) */
export const tlShort = (n: number) => tl(n);
export const pct = (n: number) => `%${n.toLocaleString("tr-TR", { maximumFractionDigits: 1 })}`;
export const dateTr = (iso: string | null | undefined) => {
  if (!iso) return "—";
  const d = iso.length === 10 ? new Date(iso + "T12:00:00Z") : new Date(iso);
  return d.toLocaleDateString("tr-TR", { day: "2-digit", month: "long", year: "numeric", timeZone: "Europe/Istanbul" });
};
export const dateTimeTr = (iso: string | null | undefined) =>
  iso ? new Date(iso).toLocaleString("tr-TR", { dateStyle: "short", timeStyle: "short", timeZone: "Europe/Istanbul" }) : "—";
export const initials = (name: string) => name.split(" ").filter(Boolean).slice(0, 2).map((s) => s[0]).join("").toLocaleUpperCase("tr");

/** Kullanıcı adıyla giriş: e-posta yerine "alifaruk" gibi bir ad; içeride sabit bir alan adıyla e-postaya çevrilir */
export const USERNAME_DOMAIN = "users.targetleague.app";
export const slugUsername = (fullName: string) =>
  fullName.toLocaleLowerCase("tr").replace(/ı/g, "i").replace(/ğ/g, "g").replace(/ü/g, "u").replace(/ş/g, "s").replace(/ö/g, "o").replace(/ç/g, "c").replace(/[^a-z0-9]/g, "");
export const loginEmail = (identifier: string) => {
  const v = identifier.trim().toLowerCase();
  return v.includes("@") ? v : `${slugUsername(v)}@${USERNAME_DOMAIN}`;
};
export const displayLogin = (email: string) => (email.endsWith("@" + USERNAME_DOMAIN) ? email.split("@")[0] : email);
