# RE/MAX Target İzmir · 21 Aralık Manifest Reels videosu

21 Aralık manifest / dilek tutma trendinden yola çıkan, 45 saniyelik dikey Instagram Reels reklamı.
Remotion + React + TypeScript ile kodla üretilir; seslendirme, müzik, SFX ve altyazılar betiklerle oluşturulur.

## Teslim dosyaları (`output/`)

| Dosya | İçerik |
|---|---|
| `remax-target-21-aralik.mp4` | 1080×1920 · 9:16 · 30 FPS · 45,0 sn · H.264 High (yuv420p, BT.709) · AAC 48 kHz stereo 320 kbps · −14 LUFS / −1,5 dBTP |
| `cover.png` | 1080×1920 Reels kapağı (ana içerik ortada, 4:5 ve 1:1 kırpmada da görünür) |
| `voiceover.wav` | Zaman çizelgesine yerleşmiş tam seslendirme, 45 sn, 48 kHz mono |
| `subtitles.srt` | Seslendirmeyle kelime düzeyinde senkron Türkçe altyazı (UTF-8, 21 satır) |

Altyazılar videoya da gömülüdür (Reels'in çoğu sessiz izlendiği için). SRT ayrıca platformlara yüklenebilir.

## Sahne akışı (gerçek seslendirme sürelerine göre hesaplanır)

| Sahne | Zaman | İçerik |
|---|---|---|
| 1 | 0,0–7,5 | Gece göğü, 3B yıldız alanında kamera ileri gider, takımyıldızlar çizilir. "21 Aralık · Yılın en uzun gecesi" |
| 2 | 7,5–17,4 | Mum ışığında lacivert deri kaplı dilek defteri; dilekler seslendirmeyle aynı anda el yazısı gibi belirir, ışık parçacıkları yükselir |
| 3 | 17,4–23,2 | 0,6 sn müzik duraksaması → yıldızlar toplanıp kemerli ışık kapısı oluşturur, kamera yaklaşır, gerilim yükselir |
| 4 | 23,2–29,7 | Kapı kanatları açılır, beyaz-altın ışık patlaması → modern ofiste eğitim ve mentorluk (fotoğraf) |
| 5 | 29,7–37,5 | Modern yaşam alanı ve danışman–müşteri görüşmesi (fotoğraf); "İZMİR" başlığı, "Eğitim", "Mentorluk", "Güçlü bir ekip" kartları kelimelerle senkron gelir |
| 6 | 37,5–45,0 | Kurumsal lacivert, kırmızı-beyaz ışık hüzmeleri, resmî logo, final mesajı ve çağrı; final ekranı ~5 sn sabit kalır |

Renk geçişi: ilk yarı gece mavisi #071A35 + altın #D4B77A; 4. sahneden itibaren RE/MAX kırmızısı #DC1C2E ve beyaz öne çıkar.

## Görsel varlıklar

### Logo
Resmî RE/MAX Target logosu (müşteriden alınan şeffaf PNG) `public/brand/remax-target-logo.png` dosyasında.
Dosya hiç değiştirilmedi; yalnızca kenarlardaki boş şeffaf alan kırpıldı. Logodaki mavi "TARGET" yazısı lacivert
zeminde okunmadığı için final ekranında beyaz, yuvarlak köşeli bir kartın içinde gösteriliyor. Logo daha yüksek
çözünürlüklü (en az 1000 px) bir dosyayla değiştirilirse daha da keskin görünür.

### Fotoğraflar — temsilî stok görseller
Gerçek RE/MAX Target ofis ve ekip fotoğrafları depoda yok. Sahne 4 ve 5'te **Unsplash Lisansı** ile kullanılan
temsilî stok fotoğraflar var. Bu lisans ticari kullanıma ücretsiz izin veriyor, atıf zorunlu değil. Bu fotoğraflar gerçek Target ofisi
veya ekibi değildir. Bu yüzden ekranda "Temsilî görseldir" ibaresi var:

| Dosya | Sahne | Kaynak |
|---|---|---|
| `photos/office-egitim.jpg` | 4 — eğitim / sunum | https://images.unsplash.com/photo-1542744173-8e7e53415bb0 |
| `photos/office-mentorluk.jpg` | 4 — mentorluk / ekip çalışması | https://images.unsplash.com/photo-1552664730-d307ca884978 |
| `photos/yasam-alani.jpg` | 5 — modern yaşam alanı | https://images.unsplash.com/photo-1600607687939-ce8a6c25118c |
| `photos/musteri-gorusmesi.jpg` | 5 — danışman–müşteri görüşmesi | https://images.unsplash.com/photo-1600880292203-757bb62b4baf |

Fotoğraflar Ken Burns zoom/kaydırma, bulanık arka katmanla parallax derinliği, yumuşak geçişler ve videonun
lacivert/altın paletine uyan renk düzenlemesiyle kullanılıyor (`src/components/PhotoSequence.tsx`).
Stok fotoğraflar İzmir'de çekilmedi. İzmir vurgusu yazıyla ("İZMİR" başlığı ve final) veriliyor.

**Gerçek fotoğraflarla değiştirmek için:** dosyaları `public/photos/` içine koyun, `src/assets.config.ts` içindeki
`photos.office` ve `photos.team` listelerini güncelleyin. `focusX` ile dikey kadrajın odak noktasını, `shiftY` ile
yüzlerin üstteki yazıların altında kalmasını ayarlayabilirsiniz. Sonra `npm run render` çalıştırın. Listeler boş bırakılırsa
sahneler koddaki illüstrasyonlara (ofis ve İzmir Kordon/Saat Kulesi) geri döner. Gerçek fotoğraflarda
"Temsilî görseldir" ibaresini `RepresentativeNote` bileşeninden kaldırabilirsiniz.

## Seslendirme

- Servis: Microsoft Neural TTS, ses **tr-TR-EmelNeural** (genç, doğal Türkçe kadın sesi), `edge-tts` istemcisiyle.
- Sahne bazında üretilir; tonlama için sahneye göre hız/perde ayarı var (başta yavaş ve merak uyandıran, finalde daha net).
- Telaffuz metni ile ekran metni ayrıdır (`scripts/tts.py`, `speak` / `display`):
  - "RE/MAX Target" → **"Rimaks Targıt"** (Türkiye'deki yaygın okunuş). Farklı bir okunuş isterseniz yalnızca `speak` alanını değiştirin.
  - "21" → "yirmi bir", "2027'de" → "iki bin yirmi yedide" (rakam okuma hatalarını önlemek için).
- Kelime zamanlamaları TTS'ten alınır; altyazılar, dilek yazıları ve sahne 5 kartları bu zamanlara bağlıdır.
- **Lisans notu:** `edge-tts`, Microsoft Edge'in sesli okuma uç noktasını kullanır; ticari kullanım koşulları açık değildir.
  Yayından önce aynı sesi (tr-TR-EmelNeural) resmî **Azure AI Speech** aboneliğiyle üretmeniz ya da profesyonel bir
  seslendirme sanatçısıyla kaydı değiştirmeniz önerilir. Seslendirme değişirse `npm run tts` (ya da kendi WAV
  dosyalarınızı `public/audio/vo/sceneN.wav` olarak koyup `vo-timing.json` sürelerini güncelleyerek)
  → `npm run music` → `npm run render` ile her şey yeni sürelere göre yeniden senkronlanır.

## Müzik ve ses efektleri

`scripts/build_audio.py` içinde **tamamen özgün olarak sentezlenir** (hazır örnek, loop veya üçüncü taraf müzik yok),
bu nedenle ticari kullanımda lisans sorunu yoktur:

- 0–17 sn: Re minör, yumuşak piyano arpejleri + pad, yıldız çan sesleri, hafif hava dokusu
- 17,4 sn: dramatik duraksama (yalnızca yankı kuyruğu ve tek asılı nota)
- Sahne 3: alçak drone + yükselen gerilim; kapı açılışında whoosh + sinematik boom + ışıltı
- Sahne 4–5: Fa majör'e geçiş, umut veren arpejler; 5. sahnede yumuşak ritim girer
- Final: daha dolgun akorlar ve ritim, Fa majör akorla sonlanış
- Seslendirme sırasında müzik otomatik olarak ~7,5 dB kısılır (sidechain ducking); konuşma müziğin ~14–17 dB üstündedir.
- Son mikste iki geçişli loudnorm: −14 LUFS entegre, −1,5 dBTP (Instagram önerisi).

## Tipografi

Montserrat (başlıklar), Manrope (altyazı/gövde), Cormorant Garamond İtalik (defterdeki el yazısı dilekler).
Fontlar `@fontsource` paketlerinden yerel olarak gelir, `latin-ext` alt kümesi ile Türkçe karakterler
(ğ ş ı İ ö ü ç â) desteklenir; render başlamadan tüm ağırlıklar yüklenir (`src/fonts.ts`).
Instagram güvenli alanı: üst 250 px, alt 400 px ve sağ 140 px yazı içermez (`SAFE`, `src/theme.ts`).

## Kurulum ve komutlar

Gereksinimler: Node 18+, Python 3.10+, FFmpeg, Chromium/Chrome.

```bash
cd video
npm install
pip install edge-tts numpy scipy pillow
```

```bash
npm run tts      # sahne bazlı seslendirme + kelime zamanlamaları  -> src/vo-timing.json
npm run music    # zaman çizelgesi, müzik/SFX, voiceover.wav, subtitles.srt
npm run studio   # Remotion Studio'da düzenleme / önizleme
npm run render   # output/cover.png + output/remax-target-21-aralik.mp4
```

Proxy arkasında TTS için: `SSL_CERT_FILE=/yol/ca-bundle.crt npm run tts`.
Farklı bir tarayıcı için: `BROWSER=/yol/chrome npm run render`.
Kontrol kareleri: `node scripts/render.mjs stills 0,300,700 /tmp/kareler`.

## Proje yapısı

```
video/
  scripts/tts.py           seslendirme (sahne bazlı) + kelime zamanlamaları
  scripts/build_audio.py   zaman çizelgesi, özgün müzik/SFX, ducking, voiceover.wav, SRT
  scripts/render.mjs       Remotion render + renk aralığı + loudness normalizasyonu
  src/Main.tsx             ana kompozisyon, sahne sıralaması, geçişler, ses
  src/Cover.tsx            kapak görseli
  src/scenes/              6 sahne
  src/components/          yıldız alanı, ışık kapısı, fotoğraf sekansı, ofis/İzmir illüstrasyonu (yedek), metin/altyazı, film greni
  src/assets.config.ts     logo ve fotoğraf yuvaları
  src/timeline.json        üretilen zaman çizelgesi (elle düzenlemeyin)
  public/audio/            vo/sceneN.wav, music.wav, voiceover.wav
  public/brand/            resmî logo
  public/photos/           stok fotoğraflar
  public/textures/         film greni dokuları
  output/                  teslim dosyaları
```

## Kalite kontrol (son render)

- ffprobe: 1080×1920, 30/1 FPS, 1350 kare, 45,000 sn, H.264 High yuv420p (TV aralığı), AAC 48 kHz stereo — ✔
- Ses: −14,0 LUFS, tepe −1,5 dBFS; ducking ve sahne başı/sonu ölçümleri kontrol edildi — ✔
- Türkçe karakterler: ğ, ş, ı, İ, ö, ü, ç, â tüm fontlarda doğru çiziliyor (kare görüntüleriyle kontrol edildi) — ✔
- Altyazılar: satır başına en fazla 1 satır, güvenli alan içinde, ekrandaki diğer yazılarla çakışmıyor — ✔
- Sahne geçişleri: çapraz geçiş + ışık parlaması; 3→4 kapı açılışı kesintisiz — ✔
- Logo: resmî dosya, değiştirilmeden beyaz kart üzerinde — ✔
- Fotoğraflar: Unsplash stok fotoğrafları, "Temsilî görseldir" ibaresiyle; gerçek Target ofis fotoğrafı yok — ⚠
- Ses dinleme kontrolü: bu ortamda hoparlör olmadığından telaffuz kulakla doğrulanamadı; seviye ve zamanlama ölçümle
  doğrulandı. Yayından önce özellikle "Rimaks Targıt" okunuşunu dinleyerek onaylayın.
