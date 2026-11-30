// Gerçek kurulumda ilk yöneticiyi oluşturur (Supabase).
// Kullanım: node --env-file=.env.local scripts/create-admin.mjs yonetici@ofis.com "Güçlü-Şifre-123" "Ad Soyad"
import { createClient } from "@supabase/supabase-js";

const [email, password, name = "Yönetici"] = process.argv.slice(2);
if (!email || !password || password.length < 10) {
  console.error("Kullanım: node --env-file=.env.local scripts/create-admin.mjs <email> <şifre (min 10)> [ad]");
  process.exit(1);
}
const sb = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });
const { data, error } = await sb.auth.admin.createUser({ email, password, email_confirm: true });
if (error) { console.error(error.message); process.exit(1); }
const { error: e2 } = await sb.from("profiles").insert({ id: data.user.id, email: email.toLowerCase(), role: "admin", display_name: name });
if (e2) { console.error(e2.message); process.exit(1); }
console.log(`Yönetici oluşturuldu: ${email}`);
