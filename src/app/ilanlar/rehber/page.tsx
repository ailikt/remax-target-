import Link from "next/link";
import { redirect } from "next/navigation";
import { AppHeader } from "@/components/AppHeader";
import { SectionTitle } from "@/components/ui";
import { requireUser } from "@/lib/auth/session";
import { currentCompetition } from "@/lib/services/competition";

export const dynamic = "force-dynamic";

const STEPS: { n: string; icon: string; title: string; when: string; items: string[] }[] = [
  { n: "1", icon: "🔗", title: "İlanınızı ekleyin", when: "Bir kere · 1 dakika", items: [
    "Menüden İlanlarım → “Linkten ilan ekle”.",
    "RE/MAX, Hepsi Emlak, Emlak Jet veya sahibinden ilan linkini yapıştırın.",
    "Mal sahibinin adını ve cep telefonunu yazın (yetki tarihleri isteğe bağlı).",
    "“Linkten ekle”ye basın: başlık, fiyat, bölge ve ilan no kendiliğinden dolar.",
    "Aynı ilan başka portalda da varsa ilan sayfasındaki “Başka portal linki ekle” ile onu da ekleyin.",
  ] },
  { n: "2", icon: "📝", title: "Haftalık güncellemeyi doldurun", when: "Haftada bir · 5 dakika", items: [
    "İlanın sayfasını açın → “Haftalık güncelleme”.",
    "Portal tablosu: her portaldaki görüntülenme / favori / mesaj sayısını kendi ilan panelinizden bakıp yazın. Geçen haftanın sayıları hazır gelir, yalnızca değişeni düzeltin.",
    "Bu hafta gelen ilgi: arama, WhatsApp, yer gösterme sayıları ve varsa teklif.",
    "Yapılan çalışmalar: fotoğraf, sosyal medya, reklam… hepsine tik atın (birden fazla seçilebilir).",
    "Rapor notları: müşteri geri bildirimleri, gelen talepler, reklam sonuçları.",
    "“Haftalık güncellemeyi kaydet”.",
  ] },
  { n: "3", icon: "📋", title: "Raporu oluşturun", when: "Hafta sonu · 2 dakika", items: [
    "“Haftalık rapor oluştur” bölümünde tarihleri kontrol edin (son 7 gün hazır gelir).",
    "“Genel değerlendirme ve yorum” alanına mal sahibine mektubunuzu yazın: “Sayın … bu hafta ilanınızı takip ettim…”",
    "“Sonraki faaliyetler” alanına önümüzdeki hafta ne yapacağınızı yazın.",
    "Mal sahibinin başka ilanları da varsa işaretli gelir; hepsi tek rapora girer.",
    "“Raporu oluştur”a basın.",
  ] },
  { n: "4", icon: "💬", title: "WhatsApp ile gönderin", when: "Tek tık", items: [
    "“WhatsApp ile gönder”e basın: mal sahibinin numarasına hazır mesaj ve rapor linki açılır, Gönder deyin.",
    "Mal sahibi linki açınca RE/MAX Target logolu raporunu görür, isterse PDF olarak kaydeder.",
    "Raporu açıp açmadığını ilan sayfanızda görürsünüz: “👀 Mal sahibi 2 kez açtı”.",
  ] },
];

const FAQ: [string, string][] = [
  ["Görüntülenme sayılarını nereden bulacağım?", "Her portalın kendi danışman / ilan panelinde (MyRE/MAX, Hepsi Emlak, Emlak Jet, sahibinden “İlanlarım”). Bu sayılar herkese açık sayfada olmadığı için sistem otomatik çekemez; haftada bir siz yazarsınız."],
  ["Linkten ekle hata verdi.", "sahibinden.com bazen otomatik okumayı engeller. RE/MAX veya Hepsi Emlak linkini deneyin, olmazsa “Elle ilan ekle” ile girin."],
  ["Mal sahibi telefonu raporda görünür mü?", "Hayır. Raporda mal sahibinin telefonu yer almaz; teklif verenlerin isimleri de kaydedilmez."],
  ["Rapor linki ne kadar geçerli?", "60 gün. Yanlış kişiye gittiyse ilan sayfasındaki “Bağlantıyı kapat” ile hemen iptal edebilirsiniz."],
  ["Hata yaptım, nasıl düzeltirim?", "Faaliyet geçmişinden yanlış kaydı ✕ ile silin. Portal sayılarında aynı tarihle yeniden kaydederseniz eskisinin yerine geçer. İlan bilgileri için sayfanın en altındaki “İlan bilgilerini düzenle”."],
  ["Pazar günü kırmızı uyarı çıkıyor.", "Son 7 günde raporu gönderilmemiş ilanınız var demektir. Raporu gönderince uyarı kaybolur."],
];

export default async function GuidePage() {
  const user = await requireUser();
  if (user.role === "observer") redirect("/admin");
  const comp = await currentCompetition();
  return (
    <>
      <AppHeader user={user} competitionName={comp?.name} />
      <main className="mx-auto max-w-4xl space-y-6 px-4 py-6">
        <Link href="/ilanlar" className="text-sm text-white/50 hover:text-gold-300">← İlanlarım</Link>
        <section className="card-gold p-6">
          <SectionTitle kicker="Rehber" title="Mal sahibine haftalık rapor nasıl gönderilir?" />
          <p className="text-white/70">Mal sahibi “ilanım için ne yapılıyor?” diye sormadan, her hafta emeğinizi gösteren profesyonel bir rapor alır. Haftada yaklaşık <b className="text-gold-200">10 dakika</b>.</p>
          <div className="mt-4 flex flex-wrap gap-2 text-sm">
            {STEPS.map((s) => <a key={s.n} href={`#adim-${s.n}`} className="rounded-full border border-gold-400/40 bg-gold-500/10 px-3 py-1 text-gold-200">{s.icon} {s.n}. {s.title}</a>)}
          </div>
        </section>

        {STEPS.map((s) => (
          <section key={s.n} id={`adim-${s.n}`} className="card p-6">
            <div className="flex items-start gap-4">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-gold-500/20 font-display text-2xl font-bold text-gold-200">{s.n}</div>
              <div className="min-w-0 flex-1">
                <div className="text-xs font-semibold uppercase tracking-widest text-gold-300">{s.when}</div>
                <h2 className="h-display text-2xl font-bold">{s.icon} {s.title}</h2>
                <ol className="mt-3 list-decimal space-y-1.5 pl-5 text-white/80">{s.items.map((t) => <li key={t}>{t}</li>)}</ol>
              </div>
            </div>
          </section>
        ))}

        <section className="card p-6">
          <SectionTitle kicker="İpuçları" title="İyi bir rapor için" />
          <ul className="space-y-1.5 text-white/80">
            <li>✍️ Değerlendirmeyi mal sahibine hitap ederek, kısa ve somut yazın: “23 WhatsApp mesajı aldım, 2 aile yerinde inceledi.”</li>
            <li>📅 Her hafta aynı gün gönderin (ör. cuma veya cumartesi); mal sahibi raporu bekler hale gelir.</li>
            <li>📉 İlgi azsa saklamayın; nedenini ve planınızı yazın. Fiyat konuşması için en güçlü dayanak budur.</li>
            <li>📸 Yaptığınız her işi (çekim, paylaşım, tabela) işaretleyin; mal sahibi emeği bu listede görür.</li>
          </ul>
        </section>

        <section className="card p-6">
          <SectionTitle kicker="Sık sorulanlar" title="Sorular" />
          <div className="space-y-2">
            {FAQ.map(([q, a]) => (
              <details key={q} className="rounded-xl border border-white/10 p-3">
                <summary className="cursor-pointer font-semibold">{q}</summary>
                <p className="mt-2 text-sm text-white/70">{a}</p>
              </details>
            ))}
          </div>
        </section>

        <div className="text-center"><Link href="/ilanlar" className="btn-gold">İlanlarıma git →</Link></div>
      </main>
    </>
  );
}
