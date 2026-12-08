import { NextResponse } from "next/server";
import { getSessionUser, isStaff } from "@/lib/auth/session";
import { askAssistant, type ChatMsg } from "@/lib/services/assistant";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function POST(req: Request) {
  const u = await getSessionUser();
  if (!u) return NextResponse.json({ error: "Oturum gerekli" }, { status: 401 });
  const body = (await req.json().catch(() => null)) as { messages?: ChatMsg[]; consultantId?: string } | null;
  if (!body?.messages) return NextResponse.json({ error: "Geçersiz istek" }, { status: 400 });
  // Danışman yalnızca kendi verisiyle konuşur; yönetim önizleme için danışman seçebilir
  const consultantId = u.role === "consultant" ? u.consultant_id : isStaff(u) ? body.consultantId ?? null : null;
  if (!consultantId) return NextResponse.json({ error: "Asistan yalnızca danışman hesaplarında kullanılabilir" }, { status: 403 });
  const r = await askAssistant(u, consultantId, body.messages);
  return NextResponse.json(r);
}
