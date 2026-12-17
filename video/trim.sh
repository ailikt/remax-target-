set -e
mkdir -p build/vot
tot=0
for f in build/vo/*.mp3; do b=$(basename $f .mp3)
ffmpeg -v error -y -i $f -af "aresample=48000,silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.02,areverse,silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.05,areverse" build/vot/$b.wav
d=$(ffprobe -v error -show_entries format=duration -of csv=p=0 build/vot/$b.wav); echo "$b $d"; done
