import { getSessionUser, isStaff } from "@/lib/auth/session";
import { currentCompetition } from "@/lib/services/competition";
import { pdfReport } from "@/lib/services/reports";

export const dynamic = "force-dynamic";
export async function GET(req: Request) {
  const u = await getSessionUser();
  if (!isStaff(u)) return new Response("Yetkisiz", { status: 403 });
  const comp = (await currentCompetition())!;
  const buf = await pdfReport(comp.id, new URL(req.url).searchParams.get("hafta"));
  return new Response(new Uint8Array(buf), { headers: { "Content-Type": "application/pdf", "Content-Disposition": `attachment; filename="target-league-rapor.pdf"` } });
}
