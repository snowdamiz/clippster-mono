import json
P = json.load(open("audio/phrases.json"))
LEAD, GAP, TAIL = 0.40, 0.18, 0.50
words, t, segs = [], LEAD, []
for i in range(3):
    p = P[str(i)]; ends = p["prefix_ends"]; scale = p["dur"]/ends[-1]
    prev = 0.0; m = 0.0
    for w, e in zip(p["words"], ends):
        e = max(e*scale, m+0.06); m = e
        words.append({"word": w, "start": round(t+prev+0.01,3), "end": round(t+e,3), "confidence": 0.98}); prev = e
    segs.append((t, t+p["dur"])); t += p["dur"] + (GAP if i < 2 else TAIL)
fx = {"sentence": " ".join(w["word"] for w in words), "duration": round(t,3), "lead": LEAD, "gap": GAP,
      "phraseSpans": segs, "words": words,
      "tracks": [{"id":"track-main","name":"Main Video","type":"video","isMain":True,"hidden":False,"muted":False,
         "elements":[{"id":"el-take","type":"video","name":"final-round.mp4","mediaId":"media-final-round","startTime":0,
                      "duration":round(t,3),"trimStart":0,"trimEnd":0,"muted":False,"hidden":False,"opacity":1}]}]}
json.dump(fx, open("fixture.json","w"), indent=1)
for i,w in enumerate(words): print(i, w)
print("duration", fx["duration"])
