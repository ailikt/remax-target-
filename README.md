# TARGET LEAGUE · RE/MAX Target İzmir

Bu, ofisin yarışma yönetim platformudur. Bütün sezonlar aynı sistemde kalıcı olarak tutulur. İlk yarışma **Şampiyonlar Sezonu 2026–2027**'dir (1 Kasım 2026 – 31 Ocak 2027).

- **Teknoloji:** Next.js 15 (App Router, Server Actions), TypeScript, Tailwind CSS, Supabase (PostgreSQL, Auth, Storage, RLS)
- **Hesaplama:** Sıralamalar ve ödüller her istekte sunucuda, `src/lib/engine/engine.ts` içindeki kural motoruyla yeniden hesaplanır. Bu motor yan etkisizdir ve birim testleriyle doğrulanır. Tarayıcıya yalnızca hesaplanmış sonuç gider.
- **Modlar:** `DATA_MODE=demo` seçildiğinde veriler yerel bir dosyada tutulur ve tamamen kurgusaldır. `DATA_MODE=supabase` gerçek kullanım içindir. İki mod aynı kodu çalıştırır, ama verileri hiçbir zaman karışmaz.

---

## 1. Hızlı başlangıç (demo)

```bash
npm install
npm run build && npm start      # veya: npm run dev
```

Tarayıcıda `http://localhost:3000` adresini açın. Demo hesaplarının hepsinde şifre `Demo1234!`'tür.

| Rol | E-posta |
|---|---|
| Yönetici | `admin@demo.targetleague` |
| Danışman | `tl001@demo.targetleague` … `tl028@demo.targetleague` |

Demo verisini sıfırlamak için `npm run demo:reset` komutunu çalıştırın.

Demo verisi, kural motorunun bütün dallarını gösterecek biçimde hazırlanmıştır:

| Senaryo | Demo verisindeki karşılığı |
|---|---|
| Ofis şampiyonu lig ödülü alamaz, ödül sıradakine aktarılır | Deniz Aksoy ofis lideridir, bu yüzden Gladyatör ödülü Kerem Yalçın'a geçer |
| Eşit ciroda kazanan otomatik belirlenmez | Kırmızı Lig'de Onur Çelik ile İrem Güneş 1.650.000 TL'de eşittir |
| Takımda en az 5 aktif üye şartı | Ege Kartalları'nda bir üye pasif olduğu için 4 aktif üye kalır, takım uygun değildir |
| Aktif üyelerin %60'ı işlem yapmış olmalı | Körfez Yıldızları'nda 5 aktif üyeden 2'si işlem yapmıştır; 3 gerekir |
| Aktiflik onayı bekleyen üye sayılmaz | Zirve Takımı'ndaki Yiğit Ateş |
| Ciroya girmeyen işlemler | Kapora, teklif, banka girişi, belgesi eksik, ofis payı tahsil edilmemiş ve dönem dışı örnekler |
| Toplam ciro kaydı ve sonrasındaki işlemler | Cem Kaya'nın 15 Kasım tarihli toplamı ve sonrasındaki işlemi |
| Referans ödülü | Onur Çelik 4/4 ile hak kazanmıştır; Melis Tunç 3/4'tedir ve 1 referansı onay beklemektedir |

---

## 2. Kural motoru: uygulanan resmi şartlar

| Kural | Uygulama |
|---|---|
| Ciroya dahil olma | Bir işlem ciroya girmek için şunların hepsini sağlamalıdır: `status = completed`, tapu devri yapılmış, ofis payı tahsil edilmiş, belgeyle doğrulanmış, iptal edilmemiş ve tarihi yarışma dönemi içinde. Kapora, banka girişi, teklif ve tamamlanmamış işlemler hiçbir koşulda sayılmaz. Hangi işlemin neden sayılmadığı danışman ekranında da gösterilir. |
| Ofis Ciro Şampiyonu | Ödüle uygun danışmanlar arasında en yüksek ciroya sahip olan ve en az 2.500.000 TL yapan kişidir. Şart sağlanmazsa ödül verilmez. |
| Lig ödülleri | Gladyatör için en az 2.000.000, Kırmızı için 1.500.000, Mavi için 1.000.000 TL gerekir. Her ligde minimumu sağlayan ve ödüle uygun en yüksek cirolu danışman kazanır. Ofis şampiyonu bu listeden çıkarılır ve ödül sıradaki uygun kişiye aktarılır. |
| Sabit lig | Danışmanın 1 Kasım'daki ligi yarışma boyunca değişmez. Yarışma başladıktan sonra lig değişikliği yalnızca **hatalı kayıt düzeltmesi** olarak, gerekçe yazılarak yapılabilir ve denetim kaydına işlenir. Excel aktarımı ligi değiştirmez. |
| Takım Şampiyonu | Lider dahil en az 5 aktif ve doğrulanmış üye gerekir. Aktif üyelerin en az `ceil(aktif × 0,6)` kadarı işlem yapmış olmalıdır. Takım cirosu en az 5.000.000 TL olmalı ve takımın bir lideri bulunmalıdır. Bu şartları sağlayan takımlar arasında birinci olan kazanır. |
| Takım ödülünü alanlar | Lider ve aktif üyeler. Pasif üyeler ile aktifliği onaylanmamış üyeler hem sayımdan hem ödülden çıkarılır. Takım cirosu yalnızca sayılan üyelerin cirosundan oluşur. |
| Aktiflik | Bir üyenin aktif sayılması için durumunun "aktif" olması **ve** belge yüklenip yönetimin onaylaması gerekir. Durum değiştirildiğinde onay kendiliğinden düşer. |
| Referans Ödülü | Yarışma dönemi içinde katılan ve onaylanan en az 4 yeni danışman gerekir. Şartı sağlayan herkes ödülü kazanır. |
| Sezon devam ederken | Ekranlar "Güncel Lider" ve "Ödül uygunluğu" gösterir. "Kazanan" etiketi yalnızca yönetim yarışmayı **kesinleştirdikten** sonra çıkar. Kesinleştirme, yarışma bitmeden yapılamaz. |
| Eşitlik ve tanımsız durumlar | Sistem otomatik kazanan seçmez ve durumu "Yönetim kararı bekleniyor" olarak işaretler. Ofis şampiyonluğunda eşitlik varsa, ilgili lig de bu karara bağlı olarak bekler. Yönetici kararı gerekçesiyle kaydeder. Karar tüm ekranlara yansır ve geri alınabilir. |
| Ödüle uygunluk | Yönetici bir danışmanı gerekçe yazarak bireysel ödüllerin dışında bırakabilir. Bu durumda ödül sıradaki uygun kişiye geçer. |

Kurallardaki tutarlar, oranlar, ödüller ve resmi şart metinleri **Yönetim → Yarışma & Kurallar** ekranından değiştirilebilir. Değişiklikten sonra bütün hesaplamalar yeni kurallarla yapılır.

### Çift sayımı önleyen tasarım

1. **Toplam ciro aktarımı** ile **yeni işlem aktarımı** iki ayrı akıştır. Bunlar ayrı tablolara yazar: `revenue_totals` ve `transactions`.
2. Bir toplam ciro kaydı, *geçerlilik tarihine kadarki bütün doğrulanmış işlemleri kapsar.* Etkin ciro şöyle hesaplanır: **son toplam kaydı + bu tarihten sonra tarihli doğrulanmış işlemler**. Böylece aynı tutar iki kez sayılmaz.
3. İşlem numarası (`external_ref`) her yarışmada benzersizdir. Bu, veritabanında `UNIQUE (competition_id, upper(external_ref))` kuralıyla da garanti altındadır. Aynı numara dosyanın içinde veya sistemde tekrar ederse satır atlanır.
4. Her dosyanın SHA-256 özeti tutulur. Aynı dosya ikinci kez uygulanamaz; bu da veritabanında kısmi benzersiz indeksle garanti altındadır.
5. Her aktarım önce bir **ön izleme** oluşturur. Bu aşamada veritabanı değişmez. Ön izleme hatalı, eşleşmeyen, tekrar eden ve değişmeyen satırları ayrı ayrı gösterir. Kayıtlar ancak yönetici onaylayınca yazılır.
6. Toplam ciro girerken (elle ya da aktarımla) "doğrulanmış yarışma cirosudur" onayının işaretlenmesi zorunludur. Bu, veritabanında `CHECK (verified_confirmation = true)` kuralıyla da korunur.
7. Her değişiklik `audit_log` tablosuna yazılır: değişikliğin tarihi, yapan yönetici ve önceki/sonraki hali. Bu tablo veritabanı tetikleyicisiyle korunur; kayıtlar değiştirilemez ve silinemez.

---

## 3. Ekranlar

| Yol | Kim kullanır | İçerik |
|---|---|---|
| `/panel` | Danışman | Kişisel ciro, ofis/lig/takım sırası, hedefin yüzde kaçının gerçekleştiği, minimuma kalan tutar, son yayına göre haftalık ciro ve sıra değişimi, takımın ödül uygunluğu, referans hedefi, ödüller, geri sayım, resmi şartlar ve hangi işlemin ciroya girip girmediği |
| `/siralama` | Herkes | Ödül durumu, ofis, lig, takım ve referans sıralamaları. Arama, lig/takım filtresi ve geçmiş haftaların arşivi |
| `/tv` | Ofis TV'si | 1920×1080'lik sahne ekrana göre ölçeklenir ve slaytlar kendiliğinden geçer. Kısayollar: `f` tam ekran, `←/→` slayt değiştirir, boşluk duraklatır. `?sure=15` ile slayt süresi saniye olarak ayarlanır. `?key=TV_ACCESS_KEY` ile giriş yapmadan açılır |
| `/admin/*` | Yönetici | Danışman, takım, işlem, toplam ciro, Excel/CSV aktarımı, referans, yönetim kararları, haftalık yayın, kurallar, raporlar ve denetim kayıtları |

Ekranlar her 15 saniyede bir veri sürümünü kontrol eder. Yönetim yeni bir değişikliği onaylayınca açık olan bütün danışman ve TV ekranları kendiliğinden yenilenir.

---

## 4. Testler

```bash
npm test            # Kural motoru birim testleri (vitest)
npm run lint        # TypeScript tip kontrolü

# Uçtan uca test: temiz bir demo verisiyle sunucuyu ayrı bir klasörde başlatın
DEMO_DATA_DIR=/tmp/tl-e2e npm start -- -p 3100 &
BASE_URL=http://localhost:3100 npm run test:e2e
```

Uçtan uca test şunların hepsini dener: giriş ve yetki; danışman ekleme ve düzenleme, lig kilidi, fotoğraf, belgeyle aktiflik onayı ve hesap oluşturma; işlem ekleme, aynı işlemin tekrar eklenmesinin engellenmesi, kaporanın dışarıda kalması, filtreler, düzeltme, iptal ve geri alma; elle toplam ciro; referans ekleme ve onaylama; eşitlik kararı; takım; haftalık yayın ve arşiv; Excel şablonu indirme, ön izleme, uygulama ve aynı dosyanın tekrar yüklenmesinin engellenmesi; CSV ile işlem aktarımı; kuralları düzenleme; yeni yarışma oluşturma; Excel ve PDF raporları; danışman panelinde yetki sınırları; mobil görünüm; TV modundaki otomatik geçiş.

---

## 5. Gerçek kullanım için kurulum ve yayınlama

### 5.1 Supabase

1. [supabase.com](https://supabase.com) üzerinde yeni bir proje açın. Bölge olarak **Frankfurt (eu-central-1)** önerilir.
2. **SQL Editor** ekranında sırasıyla şu iki dosyayı çalıştırın:
   - `supabase/migrations/0001_target_league.sql`: tabloları, benzersizlik kurallarını, RLS politikalarını, depolama alanlarını ve denetim korumasını kurar.
   - `supabase/seed/season-2026.sql`: Şampiyonlar Sezonu 2026–2027'yi ve üç ligi oluşturur. Bu dosyada danışman verisi yoktur.
3. **Authentication → Providers** ekranında yalnızca *Email* açık kalsın. **Sign ups** seçeneğini **kapatın**; hesapları yalnızca yönetici açar.
4. **Project Settings → API** ekranından `URL`, `anon` ve `service_role` anahtarlarını alın.

### 5.2 Ortam değişkenleri

`.env.example` dosyasını `.env.local` adıyla kopyalayın:

```
DATA_MODE=supabase
NEXT_PUBLIC_SUPABASE_URL=https://xxxx.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=...
SUPABASE_SERVICE_ROLE_KEY=...        # yalnızca sunucuda kalır
SESSION_SECRET=<openssl rand -base64 48>
TV_ACCESS_KEY=<uzun-rastgele-anahtar> # isteğe bağlı
```

### 5.3 İlk yönetici

```bash
node --env-file=.env.local scripts/create-admin.mjs yonetici@remaxtarget.com "Güçlü-Bir-Şifre" "Ad Soyad"
```

### 5.4 Vercel'e yayınlama

1. Depoyu Vercel'e bağlayın. Çerçeve olarak Next.js kendiliğinden algılanır.
2. **Settings → Environment Variables** ekranına yukarıdaki değişkenleri girin. `DATA_MODE=supabase` mutlaka olmalı.
3. Yayınlayın. Kendi alan adınızı (ör. `lig.remaxtarget.com`) **Domains** ekranından ekleyin.
4. Ofis TV'sinde `https://<alan-adı>/tv?key=<TV_ACCESS_KEY>` adresini tam ekran açın.

> Vercel'de `DATA_MODE=demo` çalıştırılırsa veriler `/tmp` klasörüne yazılır ve sunucu yeniden başladığında silinir. Bu yalnızca tanıtım içindir. Gerçek kullanımda her zaman Supabase kullanın.

### 5.5 Sezona başlarken yapılacaklar

1. **Excel / CSV Aktarım → Toplu danışman ekleme** ile şablonu indirin; kod, ad soyad, e-posta, telefon, resmi lig (1 Kasım itibarıyla), takım, takım lideri ve aktiflik bilgilerini doldurup yükleyin. Eksik takımlar otomatik oluşur. Sonra **Danışmanlar → Toplu hesap aç** ile herkese ortak bir başlangıç şifresiyle hesap açın; danışmanlar ilk girişte üst menüdeki **Şifre** bağlantısından kendi şifrelerini belirler.
2. **Takımlar** ekranında takımları kurun ve liderleri seçin. Her aktif üye için belge yükleyip **aktifliği onaylayın**.
3. Ciro iki yoldan girilebilir; ikisini birlikte kullanmak güvenlidir:
   - **İşlem bazlı:** İşlemler ekranından veya *İşlem aktarımı* ile. Önerilen yol budur.
   - **Toplam bazlı:** Toplam Ciro ekranından veya *Toplam ciro aktarımı* ile. Muhasebe mutabakatı için uygundur.
4. Her hafta **Haftalık Yayın** ile o haftanın sıralamasını yayınlayın. Danışman ekranındaki "haftalık değişim" bu yayına göre hesaplanır.
5. Eşitlik çıkarsa **Yönetim Kararları** ekranından gerekçesiyle karar verin.
6. Sezon bittikten sonra **Yarışma & Kurallar** ekranında durumu *Sonuçlar kesinleşti* olarak değiştirin. Ekranlarda "Kazanan" etiketi ancak bundan sonra görünür. Ardından Excel ve PDF raporlarını alın.

### 5.6 Yeni yarışmalar

**Yarışma & Kurallar → Yeni yarışma oluştur** ekranında var olan bir yarışmanın kuralları ve ligleri kopyalanabilir. İsteğe bağlı olarak danışmanlar da aktarılabilir. Bütün yarışmalar arşivde kalır ve sol menüden aralarında geçiş yapılır.

---

## 6. Güvenlik

- **Rol bazlı erişim:** Sayfa korumasının ilk katmanı middleware'dir. Ardından her sunucu sayfası `requireAdmin` ya da `requireUser` ile, her server action ve API rotası `assertAdmin` ile yetkiyi yeniden kontrol eder.
- **Danışmanlar hiçbir veriyi değiştiremez.** Uygulamada danışmanlara açık bir yazma işlemi yoktur. Veritabanında da danışman rolü için yalnızca *kendi verisini okuma* politikası tanımlıdır.
- **Service role anahtarı** yalnızca sunucuda kullanılır ve `NEXT_PUBLIC_` önekiyle tarayıcıya verilmez.
- Aktiflik belgelerini (`documents`) yalnızca yöneticiler indirebilir. Profil fotoğrafları yalnızca giriş yapmış kullanıcılara gösterilir.
- Demo modunda şifreler bcrypt ile saklanır. Oturum, HttpOnly ve SameSite=Lax çerezde imzalı bir JWT olarak tutulur. Supabase modunda oturumu Supabase Auth yönetir.

## 7. Klasör yapısı

```
src/lib/engine/        Kural motoru (saf fonksiyonlar)
src/lib/services/      İş mantığı: yönetim işlemleri, aktarım, raporlar, yarışma
src/lib/data/          Depo arayüzü: FileStore (demo) ve SupabaseStore (gerçek), demo verisi
src/app/panel          Danışman paneli
src/app/siralama       Sıralamalar
src/app/tv             TV modu
src/app/admin          Yönetim paneli ve server action'lar
supabase/              SQL şeması, RLS ve sezon kurulumu
tests/                 Kural motoru birim testleri
scripts/               Uçtan uca test, demo sıfırlama, ilk yönetici
```

## Reklam videosu: 21 Aralık Manifest (Reels)

RE/MAX Target İzmir için 45 saniyelik dikey Instagram Reels videosunun düzenlenebilir Remotion projesi
ve teslim dosyaları `video/` klasöründe. Ayrıntılar için [`video/README.md`](video/README.md).
