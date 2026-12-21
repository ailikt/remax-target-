#!/usr/bin/env python3
"""Zaman çizelgesi + özgün müzik/SFX + seslendirme miksi + altyazı üretir.

Girdi : src/vo-timing.json (scripts/tts.py çıktısı – gerçek seslendirme süreleri)
Çıktı : src/timeline.json          -> Remotion sahne/kelime zamanlamaları
        public/audio/music.wav     -> özgün müzik + SFX (seslendirmeye göre ducking uygulanmış)
        public/audio/voiceover.wav -> zaman çizelgesine yerleştirilmiş tam seslendirme
        output/voiceover.wav       -> (aynı dosya, teslimat kopyası)
        output/subtitles.srt       -> Türkçe altyazı

Müziğin tamamı bu betikte sentezlenir (sample/loop kullanılmaz), bu nedenle
herhangi bir üçüncü taraf lisansına tabi değildir.
"""
import json, pathlib, shutil
import numpy as np
from scipy import signal
from scipy.io import wavfile

ROOT = pathlib.Path(__file__).resolve().parent.parent
SR = 48000
FPS = 30
TOTAL = 45.0
rng = np.random.default_rng(2112)

# ---------------------------------------------------------------- zaman çizelgesi
vo = json.loads((ROOT / "src" / "vo-timing.json").read_text())
S = {s["id"]: s for s in vo["scenes"]}

# (sahne başı -> VO başlangıç ofseti, VO bitişinden sonra kalan nefes payı)
PLAN = [
    ("scene1", 0.35, 0.25),
    ("scene2", 0.15, 0.30),
    ("scene3", 0.60, 0.10),   # dramatik duraksama: 0.6 sn sessizlik
    ("scene4", 0.55, 0.20),   # kapı açılışı VO'dan önce
    ("scene5", 0.30, 0.50),
    ("scene6", 0.50, None),   # final: kalan süre (45 sn'ye kadar) okunabilir final ekranı
]
timeline = []
t = 0.0
for sid, off, tail in PLAN:
    d = S[sid]["duration"]
    vo_start = t + off
    end = TOTAL if tail is None else vo_start + d + tail
    timeline.append({"id": sid, "start": round(t, 3), "end": round(end, 3),
                     "voStart": round(vo_start, 3), "voDuration": d,
                     "words": [{**w, "start": round(w["start"] + vo_start, 3), "end": round(w["end"] + vo_start, 3)}
                               for w in S[sid]["words"]]})
    t = end
assert timeline[-1]["end"] == TOTAL and timeline[-1]["voStart"] + S["scene6"]["duration"] < TOTAL - 2.5
T = {s["id"]: s for s in timeline}

# ---------------------------------------------------------------- altyazılar
CUES = {
    "scene1": [("Bugün 21 Aralık…", 0, 3), ("Manifestler hazır,", 4, 5), ("dilekler tutuldu,", 6, 7),
               ("evrene mesajlar gönderildi.", 8, 10)],
    "scene2": [("Daha özgür bir kariyer…", 0, 3), ("Daha büyük hedefler…", 4, 6), ("Yeni fırsatlar…", 7, 8),
               ("Ve kendi başarı hikâyeni yazmak.", 9, 13)],
    "scene3": [("Peki…", 0, 0), ("Ya evrenden beklediğin o işaret,", 1, 5), ("tam olarak buysa?", 6, 8)],
    "scene4": [("Çünkü bazı dileklerin", 0, 2), ("gerçekleşmesi için", 3, 4), ("yıldızların değil,", 5, 6),
               ("senin harekete geçmen gerekir.", 7, 10)],
    "scene5": [("RE/MAX Target'ta", 0, 1), ("eğitim, mentorluk ve güçlü bir ekiple", 2, 7),
               ("2027'de kendi başarı hikâyeni", 8, 14), ("yazmaya başla.", 15, 16)],
    "scene6": [("Evren mesajını aldı.", 0, 2), ("Şimdi sıra sende.", 3, 5)],
}
subs = []
for sid, cues in CUES.items():
    w = T[sid]["words"]
    for text, a, b in cues:
        subs.append({"text": text, "start": w[a]["start"] - 0.05, "end": w[b]["end"] + 0.45})
for i in range(len(subs) - 1):  # çakışma olmasın
    subs[i]["end"] = min(subs[i]["end"], subs[i + 1]["start"] - 0.04)
for s in subs:
    s["start"], s["end"] = round(s["start"], 3), round(s["end"], 3)


def srt_time(x):
    ms = int(round(x * 1000))
    return f"{ms // 3600000:02d}:{ms // 60000 % 60:02d}:{ms // 1000 % 60:02d},{ms % 1000:03d}"


(ROOT / "output").mkdir(exist_ok=True)
(ROOT / "output" / "subtitles.srt").write_text(
    "\n".join(f"{i + 1}\n{srt_time(s['start'])} --> {srt_time(s['end'])}\n{s['text']}\n" for i, s in enumerate(subs)),
    encoding="utf-8")

(ROOT / "src" / "timeline.json").write_text(json.dumps(
    {"fps": FPS, "duration": TOTAL, "scenes": timeline, "subtitles": subs}, ensure_ascii=False, indent=2))

# ---------------------------------------------------------------- seslendirme miksi
N = int(TOTAL * SR)
voice = np.zeros(N)
for s in timeline:
    sr, data = wavfile.read(ROOT / "public" / "audio" / "vo" / f"{s['id']}.wav")
    assert sr == SR
    x = data.astype(np.float64) / 32768.0
    i = int(s["voStart"] * SR)
    voice[i:i + len(x)] += x[: N - i]
# hafif sıcaklık + sesli harf netliği için küçük EQ, sonra RMS normalizasyonu
b, a = signal.butter(2, 90 / (SR / 2), "highpass")
voice = signal.lfilter(b, a, voice)
active = np.abs(voice) > 1e-3
voice *= 10 ** (-17 / 20) / np.sqrt(np.mean(voice[active] ** 2))
voice = np.clip(voice, -0.98, 0.98)


def write(path, x):
    x = np.asarray(x)
    wavfile.write(path, SR, (np.clip(x, -1, 1) * 32767).astype(np.int16))


write(ROOT / "public" / "audio" / "voiceover.wav", voice)
shutil.copy(ROOT / "public" / "audio" / "voiceover.wav", ROOT / "output" / "voiceover.wav")

# ---------------------------------------------------------------- sentez yardımcıları
def env_adsr(n, a, r, sustain_n=None):
    e = np.ones(n)
    na, nr = max(1, int(a * SR)), max(1, int(r * SR))
    e[:na] = np.linspace(0, 1, na)
    e[-nr:] *= np.linspace(1, 0, nr)
    return e


def midi(m):
    return 440.0 * 2 ** ((m - 69) / 12)


def piano(m, dur, vel=0.5, bright=1.0):
    f0 = midi(m)
    n = int((dur + 2.5) * SR)
    tt = np.arange(n) / SR
    out = np.zeros(n)
    B = 0.00035
    for k in range(1, 12):
        fk = k * f0 * np.sqrt(1 + B * k * k)
        if fk > 12000:
            break
        amp = (1 / k ** 1.25) * (bright if k > 3 else 1)
        dec = 0.55 + 0.45 * k * (f0 / 300) ** 0.5
        out += amp * np.sin(2 * np.pi * fk * tt + rng.uniform(0, 6.28)) * np.exp(-tt * dec)
    # tuş/çekiç dokusu
    hn = int(0.012 * SR)
    ham = rng.standard_normal(hn) * np.exp(-np.linspace(0, 6, hn)) * 0.08
    out[:hn] += ham
    att = int(0.004 * SR)
    out[:att] *= np.linspace(0, 1, att)
    # pedal bırakma
    rel_start = int(dur * SR)
    rel = np.ones(n)
    rel[rel_start:] = np.exp(-np.arange(n - rel_start) / SR * 3.0)
    return out * rel * vel * 0.18


def pad(ms, dur, vol=0.12, cutoff=1400, attack=2.0, release=2.5):
    n = int((dur + release) * SR)
    tt = np.arange(n) / SR
    out = np.zeros((n, 2))
    for m in ms:
        f = midi(m)
        for ch, det in enumerate([-0.07, 0.07]):
            for d2 in (-0.04, 0.0, 0.05):
                ff = f * 2 ** ((det + d2) / 12)
                ph = rng.uniform(0, 6.28)
                # yumuşak testere (ilk 6 harmonik)
                w = sum(np.sin(2 * np.pi * ff * h * tt + ph * h) / h for h in range(1, 7))
                out[:, ch] += w
    b, a = signal.butter(2, cutoff / (SR / 2))
    out = signal.lfilter(b, a, out, axis=0)
    e = np.ones(n)
    na = int(attack * SR)
    e[:na] = (np.linspace(0, 1, na)) ** 2
    rs = int(dur * SR)
    e[rs:] = np.linspace(1, 0, n - rs) ** 2
    lfo = 1 + 0.12 * np.sin(2 * np.pi * 0.17 * tt)
    out *= (e * lfo)[:, None]
    return out / (len(ms) * 6) * vol * 6


def bell(m, vol=0.06):
    f = midi(m)
    n = int(3.0 * SR)
    tt = np.arange(n) / SR
    out = np.zeros(n)
    for ratio, amp, dec in [(1, 1, 1.6), (2.76, 0.45, 3.5), (5.40, 0.25, 6), (8.93, 0.12, 9)]:
        out += amp * np.sin(2 * np.pi * f * ratio * tt) * np.exp(-tt * dec)
    out[: int(0.002 * SR)] *= np.linspace(0, 1, int(0.002 * SR))
    return out * vol


def noise_sweep(dur, f0, f1, vol=0.3, q=1.5, shape="rise"):
    n = int(dur * SR)
    x = rng.standard_normal(n)
    out = np.zeros(n)
    hop = 512
    zi = None
    freqs = np.geomspace(f0, f1, n // hop + 1)
    for j, i in enumerate(range(0, n, hop)):
        fc = min(freqs[j], SR / 2 * 0.9)
        bw = fc / q
        lo, hi = max(20, fc - bw / 2), min(SR / 2 * 0.95, fc + bw / 2)
        b, a = signal.butter(2, [lo / (SR / 2), hi / (SR / 2)], "bandpass")
        if zi is None:
            zi = signal.lfilter_zi(b, a) * 0
        seg, zi = signal.lfilter(b, a, x[i:i + hop], zi=zi)
        out[i:i + hop] = seg
    tt = np.linspace(0, 1, n)
    e = tt ** 2.2 if shape == "rise" else np.sin(np.pi * tt) ** 1.5
    return out * e * vol


def kick(vol=0.5):
    n = int(0.45 * SR)
    tt = np.arange(n) / SR
    f = 45 + 75 * np.exp(-tt * 30)
    ph = 2 * np.pi * np.cumsum(f) / SR
    return np.sin(ph) * np.exp(-tt * 7) * vol


def hat(vol=0.05):
    n = int(0.09 * SR)
    x = rng.standard_normal(n)
    b, a = signal.butter(2, 7000 / (SR / 2), "highpass")
    return signal.lfilter(b, a, x) * np.exp(-np.linspace(0, 9, n)) * vol


def boom(vol=0.7):
    n = int(3.5 * SR)
    tt = np.arange(n) / SR
    f = 38 + 40 * np.exp(-tt * 5)
    s = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-tt * 1.4)
    nz = rng.standard_normal(n)
    b, a = signal.butter(2, 400 / (SR / 2))
    nz = signal.lfilter(b, a, nz) * np.exp(-tt * 3) * 0.6
    return (s + nz) * vol


def place(buf, x, t0, pan=0.0, gain=1.0):
    i = int(t0 * SR)
    if i >= len(buf):
        return
    if x.ndim == 1:
        l, r = np.cos((pan + 1) * np.pi / 4), np.sin((pan + 1) * np.pi / 4)
        x = np.stack([x * l, x * r], axis=1) * np.sqrt(2)
    end = min(len(buf), i + len(x))
    buf[i:end] += x[: end - i] * gain


def reverb(x, seconds=3.2, wet=0.35, pre=0.02):
    n = int(seconds * SR)
    tt = np.arange(n) / SR
    irs = []
    for ch in range(2):
        ir = rng.standard_normal(n) * np.exp(-tt * 6.9 / seconds)
        b, a = signal.butter(1, 5000 / (SR / 2))
        ir = signal.lfilter(b, a, ir)
        ir = np.concatenate([np.zeros(int(pre * SR)), ir])
        irs.append(ir / np.sqrt(np.sum(ir ** 2)))
    wet_sig = np.stack([signal.fftconvolve(x[:, ch], irs[ch])[: len(x)] for ch in range(2)], axis=1)
    return x * (1 - wet) + wet_sig * wet * 1.6


# ---------------------------------------------------------------- aranjman
music = np.zeros((N + SR * 4, 2))
sfx = np.zeros_like(music)

s1, s2, s3, s4, s5, s6 = (T[f"scene{i}"]["start"] for i in range(1, 7))
s3_vo = T["scene3"]["voStart"]

# A bölümü — gizemli soft piyano (D minör), serbest tempo ~ 80 bpm
beat = 0.75
progA = [  # (bas, akor notaları, arpej notaları)
    (38, [50, 53, 57, 64], [62, 65, 69, 72, 76, 72]),   # Dm9
    (34, [46, 50, 53, 57], [58, 62, 65, 69, 74, 69]),   # Bbmaj7
    (31, [43, 46, 50, 57], [55, 58, 62, 65, 69, 65]),   # Gm9
    (33, [45, 50, 52, 57], [57, 62, 64, 69, 74, 69]),   # Asus4
]
t = 0.25
ci = 0
while t < s3 - 0.4:
    bass, chord, arp = progA[ci % 4]
    span = 4 * beat
    music_part = pad(chord, span, vol=0.10 if t < s2 else 0.12, cutoff=1100 if t < s2 else 1500)
    place(music, music_part, t)
    place(music, piano(bass + 12, span, 0.35), t, pan=-0.2)
    for k, m in enumerate(arp):
        tk = t + k * (span / len(arp)) + rng.uniform(-0.015, 0.015)
        if tk < s3 - 0.35:
            place(music, piano(m, 1.2, 0.30 + 0.08 * (k == 0) + (0.05 if t > s2 else 0), bright=0.8), tk,
                  pan=rng.uniform(-0.45, 0.45))
    t += span
    ci += 1

# yıldız ışıltıları (takımyıldız çizimleri + defter parçacıkları ile eş zamanlı)
for tk, m in [(0.6, 93), (1.9, 88), (2.8, 96), (3.9, 91), (5.2, 93), (6.4, 98), (8.6, 91), (11.4, 96), (13.9, 93), (16.4, 98)]:
    place(sfx, bell(m, 0.05), tk, pan=rng.uniform(-0.7, 0.7))
# hava/atmosfer (yumuşak gürültü yatağı)
air = noise_sweep(s3, 600, 900, vol=0.05, q=0.6, shape="swell")
place(sfx, air, 0.0)

# müzik "duraksama": sahne 3 başında kısa sessizlik — sadece yankı kuyruğu
cut = int((s3 - 0.15) * SR)
fade = int(0.25 * SR)
music[cut:cut + fade] *= np.linspace(1, 0, fade)[:, None]
music[cut + fade:] = 0
place(sfx, bell(86, 0.05), s3 - 0.1, pan=0.0)   # tek, asılı nota

# sahne 3: düşük drone + yükselen gerilim (kapı oluşuyor)
d3 = s4 - s3_vo
place(music, pad([26, 38, 45], d3 + 0.2, vol=0.16, cutoff=500, attack=1.5, release=0.6), s3_vo)
place(sfx, noise_sweep(d3 + 0.15, 180, 5200, vol=0.09, q=2.0, shape="rise"), s3_vo)
for k in range(4):
    place(sfx, bell(81 + k * 5, 0.035), s3_vo + 1.2 + k * 0.9, pan=(-0.5 + k * 0.33))

# kapı açılışı: sinematik geçiş (whoosh + boom + parlak ışıltı)
place(sfx, noise_sweep(0.9, 300, 7000, vol=0.22, q=1.2, shape="swell"), s4 - 0.55)
place(sfx, boom(0.55), s4 - 0.02)
for k, m in enumerate([86, 89, 93, 98]):
    place(sfx, bell(m, 0.045), s4 + 0.05 + k * 0.07, pan=(-0.6 + k * 0.4))

# B bölümü — umut veren yükseliş (F majör), 100 bpm
beatB = 0.6
progB = [
    (34, [53, 57, 58, 62], [65, 70, 74, 77]),   # Bbmaj7
    (29, [53, 57, 60, 65], [65, 69, 72, 77]),   # F
    (36, [52, 55, 60, 67], [64, 67, 72, 76]),   # C
    (38, [50, 53, 57, 64], [62, 65, 69, 74]),   # Dm9
]
t = s4 + 0.15
ci = 0
while t < s6 - 0.05:
    bass, chord, arp = progB[ci % 4]
    span = 4 * beatB
    place(music, pad(chord, span, vol=0.11 if t < s5 else 0.13, cutoff=1700 if t < s5 else 2400, attack=0.6, release=1.2), t)
    place(music, piano(bass + 12, span, 0.40), t, pan=-0.15)
    for k in range(8):  # sekizlik arpej
        m = arp[k % 4] + (12 if (k == 7 and t > s5) else 0)
        tk = t + k * beatB / 2
        if tk < s6 - 0.1:
            place(music, piano(m, 0.5, 0.20 + 0.05 * (k % 2 == 0), bright=1.0), tk, pan=(-0.35 if k % 2 else 0.35))
    if t >= s5 - 0.01:  # sahne 5: ritim girer
        for k in range(4):
            place(music, kick(0.32), t + k * beatB)
            place(music, hat(0.035), t + k * beatB + beatB / 2, pan=0.3)
    t += span
    ci += 1
place(sfx, noise_sweep(2.2, 400, 6000, vol=0.08, q=1.4, shape="rise"), s5 - 2.1)

# C bölümü — final: güçlü, ilham verici
place(sfx, noise_sweep(1.0, 250, 8000, vol=0.18, q=1.2, shape="swell"), s6 - 0.7)
place(sfx, boom(0.35), s6)
progC = [
    (34, [58, 62, 65, 69], 2 * beatB * 2),   # Bbmaj7
    (36, [60, 64, 67, 72], 2 * beatB * 2),   # C
]
t = s6
for bass, chord, span in progC:
    place(music, pad(chord + [chord[0] - 12], span, vol=0.15, cutoff=2600, attack=0.3, release=1.0), t)
    place(music, piano(bass + 12, span, 0.5), t)
    for k, m in enumerate(chord + [chord[0] + 12]):
        place(music, piano(m, span, 0.22), t + k * 0.06, pan=-0.3 + k * 0.15)
    for k in range(int(span / beatB)):
        place(music, kick(0.36), t + k * beatB)
        place(music, hat(0.04), t + k * beatB + beatB / 2, pan=0.3)
    t += span
final_dur = TOTAL - t + 0.2
place(music, pad([53, 57, 60, 65, 69, 41], final_dur, vol=0.17, cutoff=3000, attack=0.2, release=0.6), t)
for k, m in enumerate([41, 53, 60, 65, 69, 72, 77]):
    place(music, piano(m, final_dur, 0.32 if k else 0.5), t + k * 0.05, pan=-0.4 + k * 0.13)
place(sfx, bell(89, 0.04), t + 0.4, pan=0.5)
place(sfx, bell(96, 0.03), t + 1.1, pan=-0.5)

music = reverb(music, 3.4, wet=0.38)
sfx = reverb(sfx, 2.6, wet=0.30)
bed = music[:N] + sfx[:N]
# yumuşak sonlanış
fo = int(1.2 * SR)
bed[-fo:] *= np.linspace(1, 0, fo)[:, None] ** 1.5

# seviye: müzik yatağı ~ -26 dBFS RMS (konuşma ~ -17 dBFS)
bed *= 10 ** (-26 / 20) / np.sqrt(np.mean(bed ** 2))

# ---------------------------------------------------------------- ducking (sidechain)
win = int(0.03 * SR)
envv = np.sqrt(np.convolve(voice ** 2, np.ones(win) / win, mode="same"))
envv = np.minimum(1, envv / 0.05)
att, rel = np.exp(-1 / (0.04 * SR)), np.exp(-1 / (0.45 * SR))
sm = np.zeros_like(envv)
v = 0.0
for i in range(0, N, 64):  # blok bazlı takip (hızlı)
    x = envv[i]
    v = (att if x > v else rel) ** 64 * v + (1 - (att if x > v else rel) ** 64) * x
    sm[i:i + 64] = v
duck = 10 ** (-7.5 * sm / 20)   # konuşma sırasında ~ -7.5 dB
bed *= duck[:, None]

peak = np.max(np.abs(bed))
if peak > 0.5:
    bed *= 0.5 / peak
write(ROOT / "public" / "audio" / "music.wav", bed)

print("timeline:")
for s in timeline:
    print(f"  {s['id']}: {s['start']:6.2f} – {s['end']:6.2f}  VO {s['voStart']:.2f} + {s['voDuration']:.2f}")
print(f"altyazı satırı: {len(subs)}")
