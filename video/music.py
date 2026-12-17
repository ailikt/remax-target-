"""Özgün sinematik müzik (sentez) + seslendirme miksajı.
Duygusal piyano/pad girişi -> nabız ostinatosu -> davullar -> yükseliş -> final vuruşu.
Çıktı: build/mix.wav (48 kHz stereo)
"""
import json, subprocess, numpy as np
from scipy.signal import butter, sosfilt, fftconvolve

SR = 48000
TL = json.load(open("build/timeline.json"))
DUR = TL["duration"]
SC = {s["id"]: s for s in TL["scenes"]}
N = int(DUR * SR)
rng = np.random.default_rng(7)

BPM = 96.0
BEAT = 60 / BPM
BAR = 4 * BEAT
CLIMAX = SC["s8"]["start"]               # büyük vuruş
LOGO = SC["s8"]["lines"][2]["start"]     # logo + son akor
OFF = CLIMAX - round(CLIMAX / BAR) * BAR  # ızgarayı finale hizala
while OFF < 0: OFF += BAR

def hz(m): return 440.0 * 2 ** ((m - 69) / 12)
def lp(x, f, o=2): return sosfilt(butter(o, f, "low", fs=SR, output="sos"), x)
def hp(x, f, o=2): return sosfilt(butter(o, f, "high", fs=SR, output="sos"), x)
def bp(x, lo, hi, o=2): return sosfilt(butter(o, [lo, hi], "band", fs=SR, output="sos"), x)

L = np.zeros(N + SR * 4); R = np.zeros(N + SR * 4)

def add(sig, t, gain=1.0, pan=0.0):
    k = int(t * SR)
    if k >= len(L): return
    sig = sig[: len(L) - k]
    l = np.cos((pan + 1) * np.pi / 4); r = np.sin((pan + 1) * np.pi / 4)
    L[k:k + len(sig)] += sig * gain * l * 1.414
    R[k:k + len(sig)] += sig * gain * r * 1.414

def env_adsr(n, a, d, s, r):
    a, d, r = int(a * SR), int(d * SR), int(r * SR)
    e = np.full(n, s, float)
    e[:a] = np.linspace(0, 1, a) if a else 1
    if d: e[a:a + d] = np.linspace(1, s, min(d, max(0, n - a)))[: len(e[a:a + d])]
    if r and n > r: e[-r:] *= np.linspace(1, 0, r)
    return e

# --- akorlar (Re majör: Bm - G - D - A) ---
CH = {
    "Bm": [47, 54, 59, 62, 66], "G": [43, 50, 55, 59, 62], "D": [38, 50, 54, 57, 62],
    "A": [45, 52, 57, 61, 64], "Em": [40, 52, 55, 59, 64], "Dhi": [38, 45, 50, 54, 57, 62, 66, 69],
}
PROG = ["Bm", "G", "D", "A"]
FINALPROG = ["G", "A", "Bm", "G", "Em", "A"]

def bar_time(i): return OFF + i * BAR
nbars = int((LOGO - OFF) / BAR) + 1
bars = []
for i in range(-1, nbars):
    t0 = bar_time(i); t1 = min(bar_time(i + 1), LOGO)
    if t1 <= max(t0, 0): continue
    chord = FINALPROG[(i - round((CLIMAX - OFF) / BAR)) % len(FINALPROG)] if t0 >= CLIMAX - 0.01 else PROG[i % 4]
    bars.append((max(t0, 0), t1, chord, i))

def intensity(t):
    """0..1 genel yoğunluk eğrisi"""
    pts = [(0, .28), (SC["s3"]["start"], .38), (SC["s5"]["start"], .5), (SC["s6"]["start"], .6),
           (SC["s7"]["start"], .65), (CLIMAX - .1, .9), (CLIMAX, 1.0), (LOGO, 1.0), (DUR, .8)]
    xs, ys = zip(*pts); return float(np.interp(t, xs, ys))

# --- pad ---
def pad_voice(f, n, bright):
    t = np.arange(n) / SR
    out = np.zeros(n)
    for det in (-0.07, 0.0, 0.06):
        ff = f * 2 ** (det / 12)
        ph = rng.uniform(0, 2 * np.pi)
        for h in range(1, 9):
            if ff * h > 9000: break
            out += np.sin(2 * np.pi * ff * h * t + ph * h) / h ** (1.6 - 0.5 * bright)
    return out / 3

for (t0, t1, ch, i) in bars:
    n = int((t1 - t0 + 1.2) * SR)
    it = intensity(t0)
    for side, pan in ((0, -.6), (1, .6)):
        sig = np.zeros(n)
        for m in CH[ch][1:]:
            sig += pad_voice(hz(m + (12 if side and it > .55 else 0)), n, it)
        sig = lp(sig, 900 + 2600 * it) * env_adsr(n, .6, .3, .85, 1.1)
        add(sig, t0, 0.018 + 0.02 * it, pan)
    # bas
    n2 = int((t1 - t0 + .4) * SR); tt = np.arange(n2) / SR
    b = np.sin(2 * np.pi * hz(CH[ch][0] - 12) * tt) + .3 * np.sin(2 * np.pi * hz(CH[ch][0]) * tt)
    add(b * env_adsr(n2, .05, .2, .8, .35), t0, 0.05 + 0.09 * it)

# --- piyano ---
def piano(m, dur=3.0, vel=1.0):
    f = hz(m); n = int(dur * SR); t = np.arange(n) / SR
    s = np.zeros(n)
    for h in range(1, 10):
        fh = f * h * np.sqrt(1 + 0.0004 * h * h)
        if fh > 12000: break
        s += np.sin(2 * np.pi * fh * t) * np.exp(-t * (1.2 + 0.9 * h) * (f / 440) ** 0.3) / h ** 1.25
    s *= np.minimum(1, t / 0.004)
    click = hp(rng.standard_normal(int(.01 * SR)), 2000) * np.linspace(1, 0, int(.01 * SR)) * .05
    s[: len(click)] += click
    return s * vel

ARP = [0, 2, 3, 4, 3, 2, 3, 4]
for (t0, t1, ch, i) in bars:
    notes = CH[ch][1:] + [CH[ch][2] + 12]
    if t0 < CLIMAX - .01:
        for k in range(8):
            t = t0 + k * BEAT / 2
            if t >= t1 or t < 0.4: continue
            m = notes[ARP[k] % len(notes)] + 12
            add(piano(m, 2.5, .9 if k % 2 == 0 else .65), t, 0.05, (-.3 + .6 * ((k * 3) % 5) / 4))
    else:  # finalde geniş akor + melodi
        for j, m in enumerate(notes):
            add(piano(m + 12, 3.5, .8), t0 + j * .03, 0.045, -.4 + .2 * j)

# basit melodi (s5'ten itibaren yükselen motif)
MEL = {"Bm": [74, 73, 71], "G": [71, 74, 76], "D": [78, 76, 74], "A": [73, 76, 81], "Em": [76, 79, 83]}
for (t0, t1, ch, i) in bars:
    if t0 < SC["s4"]["start"] or ch not in MEL: continue
    for k, m in enumerate(MEL[ch]):
        t = t0 + [0, 1.5, 3][k] * BEAT
        if t < t1: add(piano(m + 12, 3.0, 1.0), t, 0.035 + 0.02 * intensity(t), .15)

# --- string ostinato (s3 sonrası) ---
def pluck_saw(f, dur):
    n = int(dur * SR); t = np.arange(n) / SR
    s = sum(np.sin(2 * np.pi * f * h * t) / h for h in range(1, 12) if f * h < 10000)
    return lp(s, 2500) * env_adsr(n, .008, .12, .3, .05)

for (t0, t1, ch, i) in bars:
    if t0 < SC["s3"]["start"] - .5: continue
    root = CH[ch][0] + 12
    for k in range(16):
        t = t0 + k * BEAT / 4
        if t >= t1: break
        m = root + (12 if k % 4 == 2 else 0) + (7 if k % 8 == 5 else 0)
        add(pluck_saw(hz(m), BEAT / 4 * .9), t, 0.012 + 0.02 * intensity(t), -.5 if k % 2 else .5)

# --- davul ---
def kick():
    n = int(.6 * SR); t = np.arange(n) / SR
    f = 42 + 110 * np.exp(-t * 28)
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 6) * 1.0
def snare():
    n = int(.4 * SR); t = np.arange(n) / SR
    return bp(rng.standard_normal(n), 900, 7000) * np.exp(-t * 14) * .6 + np.sin(2 * np.pi * 190 * t) * np.exp(-t * 25) * .4
def hat():
    n = int(.08 * SR); t = np.arange(n) / SR
    return hp(rng.standard_normal(n), 7000) * np.exp(-t * 60) * .5
def tom(f):
    n = int(.7 * SR); t = np.arange(n) / SR
    ff = f * (1 + .5 * np.exp(-t * 20))
    return np.sin(2 * np.pi * np.cumsum(ff) / SR) * np.exp(-t * 5)

KS, KE = SC["s5"]["start"] - .3, LOGO
for (t0, t1, ch, i) in bars:
    if t0 < KS: continue
    for k in range(16):
        t = t0 + k * BEAT / 4
        if t >= t1 or t >= KE: break
        it = intensity(t)
        if k in (0, 8) or (t0 >= CLIMAX and k in (6, 10)): add(kick(), t, .32)
        if k in (4, 12): add(snare(), t, .10 + .08 * it, .1)
        if k % 2 == 0: add(hat(), t, .05 + .04 * (k % 4 == 2), .35)
# s7 tom kreşendosu
s7 = SC["s7"]["start"]
for (t0, t1, ch, i) in bars:
    if s7 - .5 <= t0 < CLIMAX:
        for k in range(4):
            add(tom(70 if k % 2 else 95), t0 + k * BEAT, .22, -.3 if k % 2 else .3)
for k in range(8):   # finale doğru tom yağmuru
    t = CLIMAX - BAR / 2 + k * BEAT / 4
    add(tom(110 - k * 6), t, .12 + k * .03, (-1) ** k * .4)

# --- efektler ---
def riser(dur):
    n = int(dur * SR); t = np.arange(n) / SR
    noise = rng.standard_normal(n)
    out = np.zeros(n); seg = int(.05 * SR)
    for k in range(0, n, seg):
        c = 400 + 7000 * (k / n) ** 2
        out[k:k + seg] = bp(noise[max(0, k - 2000):k + seg], c * .7, min(c * 1.4, 20000))[-len(out[k:k + seg]):]
    tone = np.sin(2 * np.pi * np.cumsum(200 + 600 * (t / dur) ** 2) / SR) * .15
    return (out + tone) * (t / dur) ** 2.2
def impact(big=1.0):
    n = int(4 * SR); t = np.arange(n) / SR
    boom = np.sin(2 * np.pi * np.cumsum(30 + 70 * np.exp(-t * 8)) / SR) * np.exp(-t * 1.6)
    nz = lp(rng.standard_normal(n), 3000) * np.exp(-t * 4) * .4
    return (boom + nz) * big
def chime(t0):  # başarı zili
    for k, m in enumerate([86, 90, 93, 98]):
        n = int(3 * SR); t = np.arange(n) / SR
        s = (np.sin(2 * np.pi * hz(m) * t) + .4 * np.sin(2 * np.pi * hz(m) * 2.76 * t)) * np.exp(-t * 2.2)
        add(s, t0 + k * .07, .05, -.4 + k * .25)

add(riser(3.5), CLIMAX - 3.5, .18)
add(impact(1.0), CLIMAX, .55)
add(riser(2.2), LOGO - 2.2, .14)
add(impact(1.2), LOGO, .6)
add(riser(2.0), SC["s5"]["start"] - 2.0, .08)
add(impact(.5), SC["s5"]["start"], .3)
chime(SC["s5"]["start"] + .05)
chime(SC["s5"]["lines"][2]["start"] + .2)
# açılış: alçak drone + yükselen nefes
n = int(9 * SR); t = np.arange(n) / SR
drone = (np.sin(2 * np.pi * hz(35) * t) + .5 * np.sin(2 * np.pi * hz(47) * t)) * np.minimum(1, t / 3) * np.exp(-np.maximum(0, t - 6) * .8)
add(drone, 0, .08)

# --- son akor (logo) ---
n = int((DUR - LOGO + 1) * SR)
for side, pan in ((0, -.7), (1, .7)):
    sig = sum(pad_voice(hz(m + 12 * side), n, 1.0) for m in CH["Dhi"])
    sig = lp(sig, 4000) * env_adsr(n, .05, 1.0, .7, 2.5)
    add(sig, LOGO, .022, pan)
for j, m in enumerate([62, 66, 69, 74, 78]):
    add(piano(m + 12, 6, 1), LOGO + j * .05, .06, -.4 + .2 * j)
n2 = int((DUR - LOGO) * SR); tt = np.arange(n2) / SR
add(np.sin(2 * np.pi * hz(26) * tt) * np.exp(-tt * .5), LOGO, .25)

# --- reverb ---
def reverb(x, sec=2.8, seed=0):
    r = np.random.default_rng(seed); n = int(sec * SR); t = np.arange(n) / SR
    ir = r.standard_normal(n) * np.exp(-t * 6.9 / sec); ir = lp(ir, 6000); ir[0] = 0
    return fftconvolve(x, ir)[: len(x)] / np.sqrt(np.sum(ir ** 2)) * .35
L2 = L + reverb(L, seed=1); R2 = R + reverb(R, seed=2)
music = np.stack([L2, R2])[:, :N]

# --- seslendirme işleme (ffmpeg) ---
subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", "build/vo_track.wav", "-af",
    "highpass=f=90,lowpass=f=11000,equalizer=f=200:t=q:w=1:g=-2,equalizer=f=3200:t=q:w=1.2:g=3,"
    "acompressor=threshold=-20dB:ratio=3:attack=5:release=120:makeup=4,aecho=0.8:0.5:35|70:0.18|0.1",
    "-ar", str(SR), "-ac", "1", "-f", "f32le", "build/vo_proc.raw"], check=True)
vo = np.fromfile("build/vo_proc.raw", np.float32).astype(float)[:N]
vo = np.pad(vo, (0, N - len(vo)))
vo = vo / (np.max(np.abs(vo)) + 1e-9) * .8

# ducking
env = np.abs(vo); win = int(.25 * SR)
env = np.convolve(env, np.ones(win) / win, "same")
env = np.convolve((env > .01).astype(float), np.ones(int(.4 * SR)) / int(.4 * SR), "same")
duck = 1 - .55 * np.clip(env, 0, 1)
music *= duck
# genel fade
t = np.arange(N) / SR
music *= np.minimum(1, t / 1.0) * np.clip((DUR - t) / 1.8, 0, 1) ** 0.7
music = music / np.max(np.abs(music)) * .95

mix = music + np.stack([vo, vo]) * .9
mix = np.tanh(mix * 1.15) / np.tanh(1.15)
mix = mix / np.max(np.abs(mix)) * .95
import wave
with wave.open("build/mix.wav", "wb") as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR)
    w.writeframes((mix.T * 32767).astype(np.int16).tobytes())
with wave.open("build/music_only.wav", "wb") as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR)
    w.writeframes((np.clip(music.T, -1, 1) * 32767).astype(np.int16).tobytes())
print("ok", DUR, "climax", CLIMAX, "logo", LOGO, "grid offset", OFF)
