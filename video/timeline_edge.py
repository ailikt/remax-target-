"""tts_edge.py çıktısından sahne zamanlaması + VO izi (kelime düzeyinde senkron)."""
import json, subprocess, os, sys, wave, numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from vo_lines import LINES
SR = 48000; INTER, START, END_HOLD, PRE, POST = 0.36, 0.6, 2.5, 0.06, 0.25
def load(p):
    raw = subprocess.run(["ffmpeg","-v","error","-i",p,"-f","f32le","-ac","1","-ar",str(SR),"-"],capture_output=True).stdout
    return np.frombuffer(raw, np.float32)
t = START; scenes = []; clips = []
for sid, parts in LINES:
    words = json.load(open(f"build/vo_e/{sid}.json")); a = load(f"build/vo_e/{sid}.mp3")
    c0 = max(0, words[0]["t"] - PRE); c1 = min(len(a)/SR, words[-1]["t"] + words[-1]["d"] + POST)
    seg = a[int(c0*SR):int(c1*SR)].copy(); fade = int(.02*SR); seg[:fade] *= np.linspace(0,1,fade); seg[-fade:] *= np.linspace(1,0,fade)
    clips.append((t, seg)); off = t - c0
    toks = [p.split() for p in parts]; n = sum(len(x) for x in toks)
    if n != len(words): print("UYARI kelime sayısı", sid, n, len(words))
    lines = []; k = 0
    for p, tk in zip(parts, toks):
        ws = []
        for tok in tk:
            w = words[min(k, len(words)-1)]; ws.append([round(w["t"]+off,3), round(w["t"]+w["d"]+off,3), tok]); k += 1
        lines.append({"start": ws[0][0], "end": ws[-1][1], "text": p, "words": ws})
    scenes.append({"id": sid, "voStart": lines[0]["start"], "voEnd": lines[-1]["end"], "lines": lines})
    t += len(seg)/SR + INTER
total = scenes[-1]["voEnd"] + END_HOLD
for i, s in enumerate(scenes):
    s["start"] = 0.0 if i == 0 else round((scenes[i-1]["voEnd"] + s["voStart"]) / 2 - .05, 3)
for i, s in enumerate(scenes):
    s["end"] = scenes[i+1]["start"] if i+1 < len(scenes) else round(total, 3)
vo = np.zeros(int(total*SR)+SR, np.float32)
for st, a in clips: k = int(st*SR); vo[k:k+len(a)] += a
vo = vo[:int(total*SR)]
with wave.open("build/vo_track.wav","wb") as w:
    w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes((np.clip(vo,-1,1)*32767).astype(np.int16).tobytes())
d = {"duration": round(total,3), "scenes": scenes}
json.dump(d, open("build/timeline.json","w"), ensure_ascii=False, indent=1)
open("build/timeline.js","w").write("window.TL="+json.dumps(d, ensure_ascii=False)+";")
for s in scenes: print(s["id"], s["start"], s["end"], "vo", s["voStart"], s["voEnd"])
print("TOTAL", round(total,2))
