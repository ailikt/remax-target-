# RE/MAX Target – Recruiting Film ("Burada kimse yalnız yürümez")

Hazır video: `out/REMAX_Target_Recruiting_Film_9x16.mp4`. 1080×1920 (9:16), 30 fps, 89,7 sn, H.264 + AAC 320 kbps, −14 LUFS (Instagram Reels'e uygun).

## Yeniden üretme
```bash
cd video
python3 fetch_vo.py && bash trim.sh     # Türkçe seslendirme parçaları (metin: vo_lines.py)
python3 timeline.py                      # sahne zamanlaması + VO izi
python3 music.py                         # özgün sentez müzik + miksaj (scipy gerekir)
python3 -c "import json;d=json.load(open('build/timeline.json'));open('build/timeline.js','w').write('window.TL='+json.dumps(d,ensure_ascii=False)+';')"
node render.cjs 0 2690 build/video_only.mp4
ffmpeg -i build/video_only.mp4 -i build/mix.wav -filter:a loudnorm=I=-14:TP=-1.5 -c:v copy -c:a aac -b:a 320k -shortest out/REMAX_Target_Recruiting_Film_9x16.mp4
```
`node preview.cjs 12 45 83` belirli saniyelerden önizleme karesi üretir.

## Resmi logo
Final sahnesinde şimdilik yazı ile kurulmuş bir RE/MAX TARGET logosu var. Resmi logo dosyasını (şeffaf PNG) `video/logo.png` olarak koyup yeniden render ederseniz, film otomatik olarak o dosyayı kullanır.

## Dosyalar
- `film.js` / `film.html`: bütün sahneler, kamera hareketleri, geçişler ve tipografi (canvas, kare kare deterministik)
- `music.py`: müzik (piyano/pad girişi, ostinato, davullar, final vuruşu), seslendirmenin altında müziğin otomatik kısılması, miksaj
- `vo_lines.py`: seslendirme metni (sahne başına)
