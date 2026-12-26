"use server";
import { revalidatePath } from "next/cache";
import { getSessionUser } from "@/lib/auth/session";
import { applyPerformance, deletePerformanceYear, previewPerformance, type PerfRow } from "@/lib/services/performance";

export type PerfState = { error?: string; ok?: string; preview?: { rows: PerfRow[]; summary: Awaited<ReturnType<typeof previewPerformance>>["summary"]; fileName: string }; at: number } | null;

async function file(fd: FormData) {
  const f = fd.get("file");
  if (!(f instanceof File) || f.size === 0) throw new Error("Lütfen MyRE/MAX'ten indirdiğiniz Excel dosyasını seçin.");
  if (f.size > 15 * 1024 * 1024) throw new Error("Dosya çok büyük (en fazla 15 MB).");
  return { buf: Buffer.from(await f.arrayBuffer()), name: f.name };
}

export async function perfUploadAction(fd: FormData): Promise<PerfState> {
  try {
    const u = await getSessionUser();
    if (!u || u.role !== "admin") throw new Error("Yalnızca yönetici yükleyebilir.");
    const { buf, name } = await file(fd);
    if (fd.get("mode") === "apply") {
      const r = await applyPerformance(u, buf, name);
      revalidatePath("/performans", "layout");
      return { ok: `Kaydedildi ✓ ${r.inserted} yeni işlem eklendi, ${r.updated} işlem güncellendi${r.unmatched ? ` · ${r.unmatched} satır eşleşmediği için atlandı` : ""}.`, at: Date.now() };
    }
    const p = await previewPerformance(buf, name);
    return { preview: { rows: p.rows, summary: p.summary, fileName: name }, at: Date.now() };
  } catch (e) {
    return { error: e instanceof Error ? e.message : "Dosya okunamadı", at: Date.now() };
  }
}

export async function perfDeleteYearAction(fd: FormData): Promise<PerfState> {
  try {
    const u = await getSessionUser();
    if (!u) throw new Error("Oturum yok");
    const n = await deletePerformanceYear(u, String(fd.get("year") ?? ""));
    revalidatePath("/performans", "layout");
    return { ok: `${n} kayıt silindi.`, at: Date.now() };
  } catch (e) {
    return { error: e instanceof Error ? e.message : "Hata", at: Date.now() };
  }
}
