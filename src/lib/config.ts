export type DataMode = "demo" | "supabase";

export function dataMode(): DataMode {
  const m = process.env.DATA_MODE;
  if (m === "supabase" || m === "demo") return m;
  return process.env.NEXT_PUBLIC_SUPABASE_URL && supabaseSecretKey() ? "supabase" : "demo";
}

export const isDemo = () => dataMode() === "demo";

export const TIMEZONE = "Europe/Istanbul";

/** İstanbul saatine göre bugünün tarihi (YYYY-MM-DD). DEMO_TODAY ile sabitlenebilir. */
export function todayIso(): string {
  if (process.env.DEMO_TODAY && isDemo()) return process.env.DEMO_TODAY;
  return new Intl.DateTimeFormat("en-CA", { timeZone: TIMEZONE, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
}

/** Supabase anahtarları: yeni (publishable/secret) ve eski (anon/service_role) adların ikisi de kabul edilir */
export const supabasePublicKey = () => process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "";
export const supabaseSecretKey = () => process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY || "";
