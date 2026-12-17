"""Seslendirme parçalarını hızlandırır, sahne zamanlarını hesaplar, VO izini birleştirir."""
import json, subprocess, os, numpy as np, wave, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from vo_lines import LINES
TEMPO = 1.23
SR = 48000
INTRA, INTER, START, END_HOLD = 0.10, 0.36, 0.6, 2.6
os.makedirs("build/vof", exist_ok=True)
def load(p):
    raw = subprocess.run(["ffmpeg","-v","error","-i",p,"-f","f32le","-ac","1","-ar",str(SR),"-"],capture_output=True).stdout
    return np.frombuffer(raw, np.float32)
t = START; scenes = []; clips = []
for si,(sid, parts) in enumerate(LINES):
    s0 = t; lines = []
    for i,_ in enumerate(parts):
        src = f"build/vot/{sid}_{i}.wav"; dst = f"build/vof/{sid}_{i}.wav"
        subprocess.run(["ffmpeg","-v","error","-y","-i",src,"-af",f"atempo={TEMPO}",dst],check=True)
        a = load(dst); d = len(a)/SR
        lines.append({"start": round(t,3), "end": round(t+d,3), "text": parts[i]})
        clips.append((t,a)); t += d + INTRA
    t -= INTRA
    scenes.append({"id": sid, "voStart": s0, "voEnd": t, "lines": lines}); t += INTER
total = scenes[-1]["voEnd"] + END_HOLD
# sahne sınırları: her sahne, kendi VO'sunun biraz öncesinde başlar
for i,s in enumerate(scenes):
    s["start"] = 0.0 if i==0 else round(scenes[i-1]["voEnd"] + INTER*0.5, 3)
for i,s in enumerate(scenes):
    s["end"] = scenes[i+1]["start"] if i+1 < len(scenes) else round(total,3)
vo = np.zeros(int(total*SR)+SR, np.float32)
for st,a in clips:
    k=int(st*SR); vo[k:k+len(a)] += a
vo = vo[:int(total*SR)]
with wave.open("build/vo_track.wav","wb") as w:
    w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR)
    w.writeframes((np.clip(vo,-1,1)*32767).astype(np.int16).tobytes())
json.dump({"duration": round(total,3), "scenes": scenes}, open("build/timeline.json","w"), ensure_ascii=False, indent=1)
for s in scenes: print(s["id"], round(s["start"],2), round(s["end"],2), "vo", round(s["voStart"],2), round(s["voEnd"],2))
print("TOTAL", round(total,2))
