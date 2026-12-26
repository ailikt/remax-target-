import { NextResponse, type NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { supabasePublicKey } from "./lib/config";

const PROTECTED = ["/admin", "/panel", "/siralama", "/sifre", "/profil", "/ilanlar", "/performans"];

export async function middleware(req: NextRequest) {
  // Sunucu bileşenlerinin mevcut yolu bilmesi için (rol bazlı sayfa kısıtı)
  const withPath = () => { const h = new Headers(req.headers); h.set("x-pathname", req.nextUrl.pathname); return h; };
  let res = NextResponse.next({ request: { headers: withPath() } });
  const supa = process.env.DATA_MODE !== "demo" && process.env.NEXT_PUBLIC_SUPABASE_URL && supabasePublicKey();
  let authed = false;
  if (supa) {
    const sb = createServerClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, supabasePublicKey(), {
      cookies: {
        getAll: () => req.cookies.getAll(),
        setAll: (list) => {
          list.forEach(({ name, value }) => req.cookies.set(name, value));
          res = NextResponse.next({ request: { headers: withPath() } });
          list.forEach(({ name, value, options }) => res.cookies.set(name, value, options));
        },
      },
    });
    const { data } = await sb.auth.getUser();
    authed = !!data.user;
  } else {
    authed = !!req.cookies.get("tl_session");
  }
  const path = req.nextUrl.pathname;
  // Tam yol eşleşmesi: "/sifre" kuralı "/sifremi-unuttum" sayfasını yakalamasın
  if (!authed && PROTECTED.some((p) => path === p || path.startsWith(p + "/"))) {
    return NextResponse.redirect(new URL("/giris", req.url));
  }
  res.headers.set("X-Frame-Options", "SAMEORIGIN");
  res.headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
  return res;
}

export const config = { matcher: ["/((?!_next/static|_next/image|favicon.ico|api/version).*)"] };
