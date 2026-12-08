import json, numpy as np, soundfile as sf
P = json.load(open("audio/phrases.json")); fx = json.load(open("fixture.json"))
sr = 24000; dur = fx["duration"]; buf = np.zeros(int(round(dur*sr))+sr//10, np.float32)
for i,(s,e) in enumerate(fx["phraseSpans"]):
    a,_ = sf.read(f"audio/phrase{i}.wav", dtype="float32"); o=int(round(s*sr)); buf[o:o+len(a)] += a
buf = buf[:int(round(dur*sr))]
# refine internal word boundaries to local energy minima (+-80 ms)
hop = int(.005*sr); rms = np.sqrt(np.convolve(buf**2, np.ones(hop*4)/(hop*4), "same"))
W = fx["words"]
for i in range(1, len(W)):
    if W[i]["start"] - W[i-1]["end"] > 0.05: continue  # phrase gap, keep
    b = W[i]["start"]; lo, hi = int((b-.08)*sr), int((b+.08)*sr)
    nb = (lo + int(np.argmin(rms[lo:hi]))) / sr
    nb = min(max(nb, W[i-1]["start"]+0.05), W[i]["end"]-0.05)
    W[i-1]["end"] = round(nb-0.005,3); W[i]["start"] = round(nb+0.005,3)
# tighten phrase edges to actual onset/offset
thr = 0.02*rms.max()
for i in range(len(W)):
    if i==0 or W[i]["start"]-W[i-1]["end"]>0.05:
        s=int(W[i]["start"]*sr); idx=np.where(rms[s-int(.1*sr):s+int(.15*sr)]>thr)[0]
        if len(idx): W[i]["start"]=round((s-int(.1*sr)+idx[0])/sr,3)
    if i==len(W)-1 or W[i+1]["start"]-W[i]["end"]>0.05:
        e=int(W[i]["end"]*sr); idx=np.where(rms[e-int(.15*sr):e+int(.15*sr)]>thr)[0]
        if len(idx): W[i]["end"]=round((e-int(.15*sr)+idx[-1])/sr,3)
fx["words"]=W; json.dump(fx, open("fixture.json","w"), indent=1)
sf.write("audio/take.wav", buf, sr)
for i,w in enumerate(W): print(i, w["word"], w["start"], w["end"])
