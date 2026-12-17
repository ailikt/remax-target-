"""Google Cloud Text-to-Speech (Chirp 3 HD) ile sahne sahne Türkçe seslendirme.
Anahtar, ortamın ağ sırrı olarak (X-Goog-Api-Key) proxy tarafından eklenir; burada anahtar tutulmaz.
Kullanım: python3 tts_google.py [SES_ADI]   (varsayılan: tr-TR-Chirp3-HD-Charon)"""
import json, sys, os, base64, urllib.request
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from vo_lines import LINES
VOICE = sys.argv[1] if len(sys.argv) > 1 else "tr-TR-Chirp3-HD-Charon"
os.makedirs("build/vo_g", exist_ok=True)
def call(path, body=None):
    req = urllib.request.Request("https://texttospeech.googleapis.com/v1/" + path,
        data=json.dumps(body).encode() if body else None, headers={"Content-Type": "application/json"})
    return json.load(urllib.request.urlopen(req))
if VOICE == "list":
    for v in call("voices?languageCode=tr-TR")["voices"]: print(v["name"], v["ssmlGender"])
    sys.exit()
for sid, parts in LINES:
    text = " ".join(parts).replace("Rimeks Targıt'ta", "RE/MAX Target'ta")
    r = call("text:synthesize", {"input": {"text": text},
        "voice": {"languageCode": "tr-TR", "name": VOICE},
        "audioConfig": {"audioEncoding": "LINEAR16", "sampleRateHertz": 48000}})
    open(f"build/vo_g/{sid}.wav", "wb").write(base64.b64decode(r["audioContent"]))
    print(sid, "ok")
