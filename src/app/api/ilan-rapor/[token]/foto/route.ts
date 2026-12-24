import { getStore } from "@/lib/data";
import { publicReport } from "@/lib/services/listings";

export const dynamic = "force-dynamic";
/** Rapor sayfasındaki danışman fotoğrafı (yalnızca geçerli rapor bağlantısıyla) */
export async function GET(_: Request, { params }: { params: Promise<{ token: string }> }) {
  const data = await publicReport((await params).token);
  const url = data?.consultant?.photo_url;
  const name = url?.match(/\/api\/files\/avatars\/(.+)$/)?.[1];
  if (!name) return new Response("Bulunamadı", { status: 404 });
  const f = await getStore().readFile("avatars", decodeURIComponent(name));
  if (!f) return new Response("Bulunamadı", { status: 404 });
  return new Response(new Uint8Array(f.data), { headers: { "Content-Type": f.contentType, "Cache-Control": "private, max-age=3600", "X-Content-Type-Options": "nosniff" } });
}
