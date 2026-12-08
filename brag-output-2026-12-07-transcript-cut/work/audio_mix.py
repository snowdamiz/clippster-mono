import json, numpy as np, soundfile as sf
from scipy.signal import resample_poly, butter, sosfilt
SR=48000; D=25.0; n=int(D*SR)
M=json.load(open("cap/meta.json")); S=M["states"]
take,tsr=sf.read("audio/take.wav",dtype="float64"); take=resample_poly(take,SR,tsr); take/=np.abs(take).max(); take*=0.70
speech=np.zeros(n)
def place(buf,start,sig): o=int(round(start*SR)); buf[o:o+len(sig)]+=sig[:max(0,n-o)]
# 1) original take, full source range, at 2.5 s
place(speech,2.5,take[:int(M["dur0"]*SR)])
# 2) edited take rebuilt from the timeline the real command produced (later element wins overlaps)
els=sorted(S["after_cut"]["model"]["tracks"][0]["elements"],key=lambda e:e["startTime"])
edit=np.zeros(int(M["dur1"]*SR)+10)
for e in els:
    a=int(round(e["trimStart"]*SR)); L=int(round(e["duration"]*SR)); o=int(round(e["startTime"]*SR))
    seg=take[a:a+L]; edit[o:o+len(seg)]=seg
place(speech,15.6,edit)
sf.write("film/speech_stem.wav",speech,SR)
# music: 120 BPM, A minor, pad + quiet plucks
t=np.arange(n)/SR; beat=0.5
def note(m): return 440*2**((m-69)/12)
chords=[[57,60,64,67,71],[53,57,60,64],[48,55,60,64],[55,59,62,67]]
pad=np.zeros(n)
for ci in range(int(D/4)+1):
    c=chords[ci%4]; s0=ci*4.0; idx=(t>=s0)&(t<s0+4.4); tt=t[idx]-s0
    env=np.minimum(1,tt/0.8)*np.minimum(1,np.maximum(0,(4.4-tt)/0.6))
    for m in c:
        f=note(m-12); pad[idx]+=env*(np.sin(2*np.pi*f*tt)+0.3*np.sin(2*np.pi*2.003*f*tt)+0.15*np.sin(2*np.pi*f*0.5*tt))
pad=sosfilt(butter(2,1800,fs=SR,output="sos"),pad); pad/=np.abs(pad).max()
pl=np.zeros(n); arp=[69,72,76,79,76,72,71,67]
for k in range(int(D/0.25)):
    s0=k*0.25; m=arp[k%8]+(0 if (k//16)%4 in (0,3) else -4); i0=int(s0*SR); L=int(0.35*SR); tt=np.arange(L)/SR
    pl[i0:i0+L][:n-i0]+= (np.sin(2*np.pi*note(m)*tt)*np.exp(-tt*9))[:max(0,n-i0)]*(0.6 if k%2==0 else 0.35)
kick=np.zeros(n)
for k in range(int(D/beat)):
    s0=k*beat
    if s0<2.5 or s0>=23.0:
        i0=int(s0*SR); L=int(0.25*SR); tt=np.arange(L)/SR; f=55+60*np.exp(-tt*30)
        kick[i0:i0+L]+=np.sin(2*np.pi*np.cumsum(f)/SR)*np.exp(-tt*14)
music=0.55*pad+0.22*pl+0.5*kick
gk=[(0,0.50),(2.3,0.50),(2.5,0.06),(8.9,0.06),(9.2,0.24),(15.4,0.24),(15.6,0.06),(19.9,0.06),(20.1,0.24),(22.9,0.24),(23.1,0.55),(24.2,0.55),(25,0.0)]
g=np.interp(t,[a for a,_ in gk],[b for _,b in gk]); music*=g*0.5
# sfx in the same space: soft clicks (band-passed), whoosh + low A on the ripple
sfx=np.zeros(n); rng=np.random.default_rng(3)
bp=butter(2,[1800,5200],btype="band",fs=SR,output="sos")
for s0,amp in [(9.6,.16),(10.6,.08),(11.95,.16),(13.25,.18),(20.45,.13),(21.75,.13)]:
    L=int(0.03*SR); c=sosfilt(bp,rng.normal(size=L))*np.exp(-np.arange(L)/SR*180); place(sfx,s0,amp*c/np.abs(c).max())
L=int(1.3*SR); tt=np.arange(L)/SR; w=rng.normal(size=L)
w=sosfilt(butter(2,[300,2400],btype="band",fs=SR,output="sos"),w)*np.sin(np.pi*tt/1.3)**2; place(sfx,13.35,0.05*w/np.abs(w).max())
L=int(0.9*SR); tt=np.arange(L)/SR; place(sfx,14.05,0.10*np.sin(2*np.pi*110*tt)*np.exp(-tt*5))
mix=speech+music+sfx
mix=np.tanh(mix*1.05)/np.tanh(1.05); mix*=0.89/np.abs(mix).max()
st=np.stack([mix,mix],1); st[:,0]+=0.02*np.roll(music,240); st[:,1]+=0.02*np.roll(music,-240)
sf.write("film/soundtrack.wav",st,SR,subtype="PCM_16")
print("peak",np.abs(st).max(),"edit segs",[(round(e["startTime"],3),round(e["duration"],3),round(e["trimStart"],3)) for e in els])
