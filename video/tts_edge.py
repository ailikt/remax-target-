"""Ücretsiz Microsoft Neural Türkçe ses (tr-TR-AhmetNeural) ile sahne sahne seslendirme.
Her sahne tek parça okunur (doğal tonlama); kelime zamanları satır/altyazı senkronu için kaydedilir."""
import asyncio, os, ssl, json, sys, subprocess
import edge_tts, edge_tts.communicate as c
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from vo_lines import LINES
if os.path.exists("/root/.ccr/ca-bundle.crt"): c.SSL_CTX = ssl.create_default_context(cafile="/root/.ccr/ca-bundle.crt")
VOICE = os.environ.get("VOICE", "tr-TR-AhmetNeural"); RATE = os.environ.get("RATE", "+0%"); PITCH = os.environ.get("PITCH", "-3Hz")
PROXY = os.environ.get("HTTPS_PROXY") or os.environ.get("https_proxy")
os.makedirs("build/vo_e", exist_ok=True)
async def one(sid, parts):
    text = " ".join(parts)
    com = edge_tts.Communicate(text, VOICE, rate=RATE, pitch=PITCH, proxy=PROXY, boundary="WordBoundary")
    words = []
    with open(f"build/vo_e/{sid}.mp3", "wb") as f:
        async for m in com.stream():
            if m["type"] == "audio": f.write(m["data"])
            elif m["type"] == "WordBoundary": words.append({"t": m["offset"] / 1e7, "d": m["duration"] / 1e7, "w": m["text"]})
    json.dump(words, open(f"build/vo_e/{sid}.json", "w"), ensure_ascii=False)
    d = subprocess.run(["ffprobe","-v","error","-show_entries","format=duration","-of","csv=p=0",f"build/vo_e/{sid}.mp3"],capture_output=True,text=True).stdout.strip()
    print(sid, d, len(words), "kelime")
async def main():
    for sid, parts in LINES: await one(sid, parts)
asyncio.run(main())
