import { getSessionUser, isStaff } from "@/lib/auth/session";
import { getStore } from "@/lib/data";

export const dynamic = "force-dynamic";
export async function GET(_: Request, { params }: { params: Promise<{ bucket: string; name: string }> }) {
  const { bucket, name } = await params;
  const u = await getSessionUser();
  if (!u) return new Response("Yetkisiz", { status: 401 });
  if (bucket !== "avatars" && bucket !== "documents") return new Response("Bulunamadı", { status: 404 });
  // Belgeler (aktiflik/işlem belgeleri) yalnızca yöneticiye açıktır
  if (bucket === "documents" && !isStaff(u)) return new Response("Yetkisiz", { status: 403 });
  const f = await getStore().readFile(bucket, decodeURIComponent(name));
  if (!f) return new Response("Bulunamadı", { status: 404 });
  return new Response(new Uint8Array(f.data), { headers: { "Content-Type": f.contentType, "Cache-Control": "private, max-age=3600", "X-Content-Type-Options": "nosniff" } });
}
