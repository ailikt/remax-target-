#!/usr/bin/env python3
"""Sahne bazlı Türkçe seslendirme üretir (Microsoft Neural TTS, tr-TR-EmelNeural).

Her sahne için:
  public/audio/vo/sceneN.mp3   -> ham TTS çıktısı
  public/audio/vo/sceneN.wav   -> 48 kHz mono WAV (sessizlik kırpılmış)
  src/vo-timing.json           -> gerçek süreler + kelime zamanlamaları (altyazı/animasyon senkronu)

`speak` alanı TTS'e giden telaffuz metnidir (ör. "RE/MAX Target" -> "Rimaks Targıt"),
`display` alanı ekranda/altyazıda görünen metindir.
"""
import asyncio, json, subprocess, sys, pathlib
import os, ssl
import edge_tts
import edge_tts.communicate as _ec

# Kurumsal/sandbox proxy arkasında çalışırken ek CA paketi kullanılabilsin.
if os.environ.get("SSL_CERT_FILE"):
    _ctx = ssl.create_default_context(cafile=os.environ["SSL_CERT_FILE"])
    _ec.SSL_CTX = _ctx

ROOT = pathlib.Path(__file__).resolve().parent.parent
VO = ROOT / "public" / "audio" / "vo"
VOICE = "tr-TR-EmelNeural"

SCENES = [
    {
        "id": "scene1",
        "rate": "-8%", "pitch": "-2Hz",
        "display": "Bugün 21 Aralık… Manifestler hazır, dilekler tutuldu, evrene mesajlar gönderildi.",
        "speak": "Bugün yirmi bir Aralık... Manifestler hazır, dilekler tutuldu, evrene mesajlar gönderildi.",
    },
    {
        "id": "scene2",
        "rate": "-6%", "pitch": "-1Hz",
        "display": "Daha özgür bir kariyer… Daha büyük hedefler… Yeni fırsatlar… Ve kendi başarı hikâyeni yazmak.",
        "speak": "Daha özgür bir kariyer... Daha büyük hedefler... Yeni fırsatlar... Ve, kendi başarı hikâyeni yazmak.",
    },
    {
        "id": "scene3",
        "rate": "-10%", "pitch": "-2Hz",
        "display": "Peki… Ya evrenden beklediğin o işaret, tam olarak buysa?",
        "speak": "Peki... Ya evrenden beklediğin o işaret, tam olarak buysa?",
    },
    {
        "id": "scene4",
        "rate": "-4%", "pitch": "+0Hz",
        "display": "Çünkü bazı dileklerin gerçekleşmesi için yıldızların değil, senin harekete geçmen gerekir.",
        "speak": "Çünkü bazı dileklerin gerçekleşmesi için, yıldızların değil, senin harekete geçmen gerekir.",
    },
    {
        "id": "scene5",
        "rate": "+0%", "pitch": "+0Hz",
        "display": "RE/MAX Target'ta eğitim, mentorluk ve güçlü bir ekiple 2027'de kendi başarı hikâyeni yazmaya başla.",
        "speak": "Rimaks Targıt'ta; eğitim, mentorluk ve güçlü bir ekiple, iki bin yirmi yedide, kendi başarı hikâyeni yazmaya başla.",
    },
    {
        "id": "scene6",
        "rate": "-4%", "pitch": "+1Hz",
        "display": "Evren mesajını aldı. Şimdi sıra sende.",
        "speak": "Evren mesajını aldı. Şimdi, sıra sende.",
    },
]

SR = 48000


async def synth(scene):
    mp3 = VO / f"{scene['id']}.mp3"
    comm = edge_tts.Communicate(scene["speak"], VOICE, rate=scene["rate"], pitch=scene["pitch"], boundary="WordBoundary")
    words = []
    with open(mp3, "wb") as f:
        async for chunk in comm.stream():
            if chunk["type"] == "audio":
                f.write(chunk["data"])
            elif chunk["type"] == "WordBoundary":
                words.append({
                    "text": chunk["text"],
                    "start": chunk["offset"] / 1e7,
                    "end": (chunk["offset"] + chunk["duration"]) / 1e7,
                })
    return mp3, words


def to_wav(mp3, wav, lead):
    # Baştaki sessizliği kırp (kelime zamanlarını buna göre kaydıracağız), sondakini temizle.
    af = (
        f"atrim=start={lead},asetpts=PTS-STARTPTS,"
        "areverse,silenceremove=start_periods=1:start_threshold=-50dB:start_silence=0.05,areverse,"
        "highpass=f=70,afade=t=in:d=0.01"
    )
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", str(mp3), "-af", af,
                    "-ar", str(SR), "-ac", "1", "-c:a", "pcm_s16le", str(wav)], check=True)
    out = subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration",
                          "-of", "csv=p=0", str(wav)], capture_output=True, text=True, check=True)
    return float(out.stdout.strip())


async def main():
    VO.mkdir(parents=True, exist_ok=True)
    timing = {"voice": VOICE, "scenes": []}
    for s in SCENES:
        mp3, words = await synth(s)
        lead = max(0.0, (words[0]["start"] if words else 0) - 0.04)
        wav = VO / f"{s['id']}.wav"
        dur = to_wav(mp3, wav, lead)
        for w in words:
            w["start"] = round(w["start"] - lead, 3)
            w["end"] = round(w["end"] - lead, 3)
        timing["scenes"].append({"id": s["id"], "display": s["display"], "speak": s["speak"],
                                 "duration": round(dur, 3), "words": words})
        print(f"{s['id']}: {dur:.2f}s  ({len(words)} kelime)")
    (ROOT / "src" / "vo-timing.json").write_text(json.dumps(timing, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    asyncio.run(main())
