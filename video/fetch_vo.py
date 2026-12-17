import urllib.parse, urllib.request, subprocess, os, time, sys
sys.path.insert(0, os.path.dirname(__file__))
from vo_lines import LINES
out = os.path.join(os.path.dirname(__file__), "build", "vo")
for sid, parts in LINES:
    for i, p in enumerate(parts):
        f = f"{out}/{sid}_{i}.mp3"
        if os.path.exists(f): continue
        url = "https://translate.googleapis.com/translate_tts?client=gtx&ie=UTF-8&tl=tr&q=" + urllib.parse.quote(p)
        req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"})
        open(f, "wb").write(urllib.request.urlopen(req).read()); time.sleep(0.4)
        d = subprocess.run(["ffprobe","-v","error","-show_entries","format=duration","-of","csv=p=0",f],capture_output=True,text=True).stdout.strip()
        print(sid, i, d, p)
