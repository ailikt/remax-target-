import fs from "node:fs";
import path from "node:path";
import { ImageResponse } from "next/og";
import { getSessionUser } from "@/lib/auth/session";
import { todayIso } from "@/lib/config";
import { getStore } from "@/lib/data";
import { celebrationMessage, upcomingCelebrations } from "@/lib/celebrations";
import { dateTr, initials } from "@/lib/format";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const font = (f: string) => fs.readFileSync(path.join(process.cwd(), "assets", "fonts", "card", f));
let fonts: { name: string; data: Buffer; weight: 400 | 600 | 700; style: "normal" }[] | null = null;
function loadFonts() {
  fonts ??= [
    { name: "Oswald", data: font("Oswald-Bold.ttf"), weight: 700, style: "normal" }, // tam karakter seti (İ, Ğ, Ş…)
    { name: "Inter", data: font("Inter-Regular.ttf"), weight: 400, style: "normal" },
    { name: "Inter", data: font("Inter-SemiBold.ttf"), weight: 600, style: "normal" },
  ];
  return fonts;
}

const CREST = `data:image/svg+xml;utf8,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><defs><linearGradient id="g" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#f3dc8b"/><stop offset=".5" stop-color="#d4af37"/><stop offset="1" stop-color="#8f711f"/></linearGradient></defs><path d="M32 3 56 11v19c0 15-10 26-24 31C18 56 8 45 8 30V11z" fill="#0a1733" stroke="url(#g)" stroke-width="3"/><path d="M32 3v58C18 56 8 45 8 30V11z" fill="#dc1c2e" opacity=".9"/><path d="M32 3 56 11v19c0 15-10 26-24 31z" fill="#1f5fd6" opacity=".9"/><path d="M22 22h20v5c0 6-4 10-10 10s-10-4-10-10zM18 23h4v3c-3 0-4-1-4-3zm28 0h-4v3c3 0 4-1 4-3zM29 37h6v5h4v4H25v-4h4z" fill="url(#g)"/></svg>`)}`;

const up = (s: string) => s.toLocaleUpperCase("tr");

/** 1080×1080 kutlama kartı (PNG): WhatsApp/Instagram paylaşımı, panel ve TV için */
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const url = new URL(req.url);
  const keyOk = !!process.env.TV_ACCESS_KEY && url.searchParams.get("key") === process.env.TV_ACCESS_KEY;
  if (!keyOk && !(await getSessionUser())) return new Response("Yetkisiz", { status: 401 });

  const { id } = await params;
  const s = getStore();
  // Danışman ya da ofis ekibi üyesi
  const c = (await s.get("consultants", id)) ?? (await s.get("office_members", id).catch(() => null));
  if (!c) return new Response("Bulunamadı", { status: 404 });
  const kind = url.searchParams.get("tur") === "dogum" ? "birthday" : "anniversary";

  // Kutlama günü (bugün ya da yaklaşan) ve yıl bilgisi
  const today = todayIso();
  const cel = upcomingCelebrations([c], today, 366).find((x) => x.kind === kind);
  if (!cel) return new Response(kind === "birthday" ? "Doğum tarihi girilmemiş" : "Ofise giriş tarihi girilmemiş", { status: 404 });
  const years = cel.years;
  const message = celebrationMessage(kind, years, `${c.id}:${cel.date.slice(0, 4)}`);

  // Fotoğraf varsa karta göm (png/jpg)
  let photo: string | null = null;
  const m = c.photo_url?.match(/^\/api\/files\/avatars\/(.+)$/);
  if (m) {
    const f = await s.readFile("avatars", decodeURIComponent(m[1])).catch(() => null);
    if (f && /png|jpe?g/.test(f.contentType)) photo = `data:${f.contentType};base64,${f.data.toString("base64")}`;
  }

  const gold = "#d4af37";
  const title = kind === "birthday" ? "İyi ki doğdun" : `${years}. yılın kutlu olsun`;
  const kicker = kind === "birthday" ? "Doğum günün kutlu olsun" : "Ofis yıldönümü";

  return new ImageResponse(
    (
      <div style={{ width: 1080, height: 1080, display: "flex", flexDirection: "column", alignItems: "center", position: "relative", background: "linear-gradient(160deg, #102247 0%, #050c1f 60%, #0a1733 100%)", fontFamily: "Inter", color: "white" }}>
        {/* Köşe renk vurguları */}
        <div style={{ position: "absolute", top: -220, left: -220, width: 560, height: 560, borderRadius: 9999, background: "rgba(31,95,214,0.35)", display: "flex" }} />
        <div style={{ position: "absolute", bottom: -240, right: -200, width: 600, height: 600, borderRadius: 9999, background: "rgba(220,28,46,0.28)", display: "flex" }} />
        <div style={{ position: "absolute", top: 36, left: 36, right: 36, bottom: 36, border: `3px solid ${gold}`, borderRadius: 36, display: "flex" }} />

        <div style={{ display: "flex", alignItems: "center", marginTop: 90, gap: 18 }}>
          <img src={CREST} width={70} height={70} />
          <div style={{ display: "flex", flexDirection: "column" }}>
            <div style={{ display: "flex", fontFamily: "Oswald", fontSize: 40, letterSpacing: 2 }}>
              <span style={{ color: gold }}>TARGET</span><span style={{ marginLeft: 12 }}>LEAGUE</span>
            </div>
            <div style={{ display: "flex", fontSize: 18, letterSpacing: 6, color: "rgba(255,255,255,0.6)" }}>RE/MAX TARGET İZMİR</div>
          </div>
        </div>

        <div style={{ display: "flex", marginTop: 56, fontSize: 26, letterSpacing: 8, color: gold, fontWeight: 600 }}>{up(kicker)}</div>

        <div style={{ display: "flex", marginTop: 34, width: 300, height: 300, borderRadius: 9999, border: `8px solid ${gold}`, overflow: "hidden", alignItems: "center", justifyContent: "center", background: "linear-gradient(140deg, #1f3f7a, #0a1733)" }}>
          {photo ? <img src={photo} width={300} height={300} style={{ objectFit: "cover" }} /> : <div style={{ display: "flex", fontFamily: "Oswald", fontSize: 130, color: "#f3dc8b" }}>{initials(c.full_name)}</div>}
        </div>

        <div style={{ display: "flex", marginTop: 40, fontFamily: "Oswald", fontSize: 86, lineHeight: 1, color: "#f3dc8b" }}>{up(title)}</div>
        <div style={{ display: "flex", marginTop: 18, fontFamily: "Oswald", fontSize: 58, lineHeight: 1 }}>{up(c.full_name)}</div>
        <div style={{ display: "flex", marginTop: 30, width: 820, justifyContent: "center", textAlign: "center", fontSize: 32, lineHeight: 1.35, color: "rgba(255,255,255,0.85)" }}>{message}</div>

        <div style={{ display: "flex", position: "absolute", bottom: 76, fontSize: 22, letterSpacing: 4, color: "rgba(255,255,255,0.5)" }}>{up(dateTr(cel.date))}</div>
      </div>
    ),
    { width: 1080, height: 1080, fonts: loadFonts(), headers: { "Cache-Control": "private, max-age=3600" } },
  );
}
