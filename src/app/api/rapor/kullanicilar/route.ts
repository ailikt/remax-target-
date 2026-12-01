import { getSessionUser, isStaff } from "@/lib/auth/session";
import { getStore } from "@/lib/data";
import { displayLogin } from "@/lib/format";
import { currentCompetition, loadDataset } from "@/lib/services/competition";
import { buildWorkbook } from "@/lib/services/spreadsheet";

export const dynamic = "force-dynamic";
/** Danışmanların giriş kullanıcı adları (şifreler saklanmaz/gösterilmez) */
export async function GET() {
  const u = await getSessionUser();
  if (!isStaff(u)) return new Response("Yetkisiz", { status: 403 });
  const comp = (await currentCompetition())!;
  const ds = await loadDataset(comp.id);
  const profiles = await getStore().list("profiles");
  const rows = ds.participations
    .map((p) => {
      const c = ds.consultants.find((x) => x.id === p.consultant_id)!;
      const pr = profiles.find((x) => x.consultant_id === c.id);
      return [c.code, c.full_name, pr ? displayLogin(pr.email) : "— hesap yok —"];
    })
    .sort((a, b) => String(a[1]).localeCompare(String(b[1]), "tr"));
  const buf = await buildWorkbook([{
    name: "Kullanıcılar",
    columns: [{ header: "Kod", width: 10 }, { header: "Ad Soyad", width: 28 }, { header: "Kullanıcı adı", width: 26 }],
    rows,
    notes: ["Giriş adresi: sitenizin adresi (ör. remax-target.vercel.app).", "Şifre: yönetimin verdiği başlangıç şifresi. Danışman ilk girişte kendi şifresini belirler.", "Bu liste şifre içermez."],
  }]);
  return new Response(new Uint8Array(buf), { headers: { "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", "Content-Disposition": `attachment; filename="target-league-kullanicilar.xlsx"` } });
}
