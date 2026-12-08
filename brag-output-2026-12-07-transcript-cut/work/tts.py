import sys, json, numpy as np, soundfile as sf
from kokoro_onnx import Kokoro
k = Kokoro("/home/claude/clip/models/kokoro.onnx", "/home/claude/clip/models/voices.bin")
VOICE, SPEED = sys.argv[1], float(sys.argv[2])
phrases = ["The final round came down to one shot,", "and honestly I was sort of panicking,", "and I hit it."]
def trim(a, sr, thr=0.012):
    idx = np.where(np.abs(a) > thr)[0]
    return a[max(0, idx[0]-int(.01*sr)): idx[-1]+int(.03*sr)] if len(idx) else a
out = {}
for i, p in enumerate(phrases):
    a, sr = k.create(p, voice=VOICE, speed=SPEED, lang="en-us")
    a = trim(a, sr); sf.write(f"phrase{i}.wav", a, sr)
    ws = p.split(); ends = []
    for j in range(1, len(ws)+1):
        b, _ = k.create(" ".join(ws[:j]), voice=VOICE, speed=SPEED, lang="en-us")
        ends.append(len(trim(b, sr))/sr)
    out[i] = {"dur": len(a)/sr, "words": ws, "prefix_ends": ends}
    print(i, round(len(a)/sr,3), [round(e,2) for e in ends])
json.dump(out, open("phrases.json","w"), indent=1)
