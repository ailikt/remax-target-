import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { getStore } from "../data";
import { todayIso } from "../config";
import { deltaVsSnapshot } from "../engine/engine";
import { dateTr, tl } from "../format";
import { currentCompetition, getStandings, latestSnapshots } from "./competition";
import type { SessionUser } from "../auth/session";

export const assistantEnabled = () => !!process.env.ANTHROPIC_API_KEY;
export const dailyLimit = () => Math.max(1, Number(process.env.AI_DAILY_LIMIT) || 20);

const MODEL = "claude-opus-5-5";

/** Sabit sistem talimatı (kullanıcıya göre değişmez) */
const SYSTEM = `Sen "TARGET Koç"sun: RE/MAX Target İzmir ofisinin TARGET LEAGUE yarışma platformunda gayrimenkul danışmanlarına kişisel destek veren yapay zekâ asistanısın.

Görevin:
- Danışmanın kendi yarışma verilerine bakarak somut, uygulanabilir, cesaretlendirici öneriler vermek: hedefe kalan tutar, sıralama, takım şartları, referans ve portföy durumu, kalan süre.
- Gayrimenkul satış ve kiralama pratiğinde (portföy kazanma, müşteri takibi, randevu, pazarlık, referans isteme, zaman yönetimi) genel koçluk yapmak.

Kurallar:
- Her zaman Türkçe, samimi ama profesyonel yaz. Kısa tut: genelde 150 kelimeyi geçme, gerekiyorsa madde işaretleri kullan.
- Sayılar için yalnızca sana verilen "DANIŞMAN VERİLERİ" bölümünü kullan. Veri yoksa uydurma, "bu bilgi sistemde yok" de.
- Verilerin hatalı olduğunu düşünen danışmana verileri yalnızca ofis yönetiminin güncelleyebildiğini söyle. Sen hiçbir veriyi değiştiremezsin.
- Ödül kazanacağını kesin olarak vaat etme; sezon bitene ve yönetim sonuçları kesinleştirene kadar durum "güncel"dir.
- Yarışma kurallarını yorumlarken verilen resmi şartlara sadık kal; belirsiz durumlarda kararın yönetimde olduğunu söyle.
- Hukuki, vergisel veya finansal kesin tavsiye verme; bunlar için uzmana yönlendir.
- Başka danışmanlar hakkında yalnızca herkese açık sıralama bilgilerini kullan; kişisel yorum yapma, kimseyi kötüleme.`;

async function buildContext(consultantId: string): Promise<string | null> {
  const comp = await currentCompetition();
  if (!comp) return null;
  const { st } = await getStandings(comp.id);
  const me = st.consultants.find((c) => c.consultantId === consultantId);
  if (!me) return null;
  const snaps = await latestSnapshots(comp.id);
  const delta = deltaVsSnapshot(st, consultantId, snaps[0] ? { label: snaps[0].label, data: snaps[0].data } : null);
  const leagueRows = st.consultants.filter((c) => c.leagueId === me.leagueId);
  const leagueRes = st.leagues.find((l) => l.leagueId === me.leagueId);
  const leagueLeader = leagueRows[0];
  const team = st.teams.find((t) => t.teamId === me.teamId);
  const r = comp.rules;
  const pfRank = me.activeListings == null ? null : 1 + st.consultants.filter((c) => (c.activeListings ?? -1) > (me.activeListings ?? -1)).length;
  const lines = [
    `Bugün: ${dateTr(todayIso())}. Yarışma: ${comp.name} (${dateTr(comp.start_date)} – ${dateTr(comp.end_date)}), kalan gün: ${st.daysLeft}.`,
    `Danışman: ${me.name}. Lig: ${me.leagueName ?? "atanmamış"} (lig 1 Kasım itibarıyla sabittir). Takım: ${me.teamName ?? "yok"}${me.isTeamLeader ? " (takım lideri)" : ""}.`,
    `Doğrulanmış ciro: ${tl(me.revenue)}, tamamlanmış işlem: ${me.txCount}. Ciroya dahil olmayan (kapora/teklif/eksik belge vb.) kayıt: ${me.excluded.count} adet, ${tl(me.excluded.amount)}.`,
    `Ofis sırası: ${me.officeRank}/${st.consultants.length}. Lig sırası: ${me.leagueRank ?? "—"}/${leagueRows.length}.`,
    me.leagueMin != null ? `Lig minimumu: ${tl(me.leagueMin)} → ${me.meetsLeagueMin ? "sağlandı" : `kalan ${tl(me.remainingToMin)}`}. Lig ödülü: ${leagueRes?.prize ?? "—"}.` : "",
    leagueLeader && leagueLeader.consultantId !== me.consultantId ? `Lig lideri: ${leagueLeader.name}, ${tl(leagueLeader.revenue)} (aradaki fark ${tl(Math.max(0, leagueLeader.revenue - me.revenue))}).` : leagueLeader ? "Şu an ligin en yüksek cirolu danışmanı." : "",
    `Ofis Ciro Şampiyonu şartı: min. ${tl(r.officeChampion.minRevenue)} ve ofis birinciliği (ödül: ${r.officeChampion.prize}); kalan ${tl(Math.max(0, r.officeChampion.minRevenue - me.revenue))}.`,
    delta.previousLabel ? `Son haftalık yayına (${delta.previousLabel}) göre ciro değişimi: ${delta.revenueDelta == null ? "—" : tl(delta.revenueDelta)}, ofis sırası değişimi: ${delta.rankDelta ?? "—"}.` : "Henüz haftalık yayın yok.",
    team ? `Takım durumu: ${team.name}, takım cirosu ${tl(team.revenue)} (min. ${tl(r.team.minRevenue)}), takım sırası ${team.rank}/${st.teams.length}, aktif üye ${team.activeCount} (min. ${r.team.minActiveMembers}), işlem yapan ${team.transactingCount}/${team.requiredTransacting} gerekli, şartlar ${team.eligible ? "sağlanıyor" : "eksik: " + [!team.checks.minActive && "aktif üye", !team.checks.transactingRatio && "%60 işlem oranı", !team.checks.minRevenue && "takım cirosu", !team.checks.hasLeader && "lider"].filter(Boolean).join(", ")}.` : "Takımı yok.",
    `Referans: ${me.referralCount}/${r.referral.minRecruits} onaylı yeni danışman (ödül: ${r.referral.prize}).`,
    me.activeListings != null ? `Portföy: ${me.activeListings} aktif ilan (ofiste ${pfRank}. sırada), dönem içi ${me.newListings ?? 0} yeni portföy (${dateTr(me.portfolioAsOf)} itibarıyla).` : "Portföy verisi henüz girilmedi.",
    `Resmi şartlar: ${r.officialTerms.join(" | ")}`,
  ];
  return lines.filter(Boolean).join("\n");
}

/** Bugün (İstanbul) bu kullanıcının sorduğu soru sayısı */
async function usedToday(userId: string) {
  const start = new Date(`${todayIso()}T00:00:00+03:00`).toISOString();
  const logs = await getStore().list("access_log", { user_id: userId }).catch(() => []);
  return logs.filter((l) => l.event === "ai" && l.at >= start).length;
}

export type ChatMsg = { role: "user" | "assistant"; content: string };

export async function askAssistant(user: SessionUser, consultantId: string, history: ChatMsg[]): Promise<{ text?: string; error?: string; remaining?: number }> {
  if (!assistantEnabled()) return { error: "Asistan henüz etkin değil." };
  const used = await usedToday(user.id);
  const limit = dailyLimit();
  if (used >= limit) return { error: `Bugünkü soru hakkınız doldu (${limit}). Yarın tekrar deneyebilirsiniz.`, remaining: 0 };

  // Geçmişi doğrula: kullanıcı ile başlar, sırayla devam eder, en fazla son 10 mesaj, mesaj başına 2000 karakter
  const msgs = history.slice(-10).filter((m) => (m.role === "user" || m.role === "assistant") && typeof m.content === "string" && m.content.trim())
    .map((m) => ({ role: m.role, content: m.content.slice(0, 2000) }));
  while (msgs.length && msgs[0].role !== "user") msgs.shift();
  if (!msgs.length || msgs[msgs.length - 1].role !== "user") return { error: "Soru bulunamadı." };

  const context = await buildContext(consultantId);
  if (!context) return { error: "Bu yarışmada kaydınız bulunamadı." };

  await getStore().insert("access_log", [{ id: crypto.randomUUID(), user_id: user.id, user_name: user.display_name, role: user.role, event: "ai", path: "/asistan", at: new Date().toISOString() }]).catch(() => undefined);

  const client = new Anthropic();
  try {
    const response = await client.beta.messages.create({
      model: MODEL,
      max_tokens: 4000,
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default", // güvenlik sınıflandırıcısı reddederse sunucu tarafında uygun modelle yeniden dener
      output_config: { effort: "low" }, // sohbet için yeterli; maliyet ve hız
      system: [
        { type: "text", text: SYSTEM },
        { type: "text", text: `DANIŞMAN VERİLERİ (sunucudan, güncel):\n${context}` },
      ],
      messages: msgs,
    });
    if (response.stop_reason === "refusal") return { error: "Bu soruya yanıt veremiyorum. Lütfen farklı bir şekilde sorun.", remaining: limit - used - 1 };
    const text = response.content.filter((b) => b.type === "text").map((b) => (b as { text: string }).text).join("\n").trim();
    return { text: text || "Şu an yanıt üretemedim, lütfen tekrar deneyin.", remaining: limit - used - 1 };
  } catch (e) {
    if (e instanceof Anthropic.RateLimitError) return { error: "Asistan şu an çok yoğun, birkaç dakika sonra tekrar deneyin." };
    if (e instanceof Anthropic.AuthenticationError) return { error: "Asistan yapılandırması hatalı (API anahtarı). Yönetime bildirin." };
    if (e instanceof Anthropic.APIError) return { error: "Asistana şu an ulaşılamıyor, lütfen sonra tekrar deneyin." };
    return { error: "Beklenmeyen bir hata oluştu." };
  }
}
