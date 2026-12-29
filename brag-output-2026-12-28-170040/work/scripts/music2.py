# "Under Ten" - original score for this film. 120 BPM, D major / B minor pentatonic. Synthesised from scratch, no samples.
import numpy as np, soundfile as sf, scipy.signal as sg
SR=48000; D=42; N=D*SR; B=.5; TAU=2*np.pi; rng=np.random.default_rng(77)
mix={k:np.zeros((N+SR*4,2)) for k in('pluck','bass','pad','tick','drum','bell','lead')}
f=lambda m:440*2**((m-69)/12)
def put(b,x,t,g=1,pan=0):
    i=int(t*SR); x=np.asarray(x); x=np.stack([x*np.sqrt((1-pan)/2),x*np.sqrt((1+pan)/2)],1)*1.414 if x.ndim==1 else x
    n=min(len(x),len(mix[b])-i); mix[b][i:i+n]+=x[:n]*g
def lp(x,c,o=2): return sg.sosfilt(sg.butter(o,min(c,SR*.45),'low',fs=SR,output='sos'),x,axis=0)
def hp(x,c,o=2): return sg.sosfilt(sg.butter(o,c,'high',fs=SR,output='sos'),x,axis=0)
def pluck(m,d=1.1,br=.5):          # koto-like string: Karplus-Strong through lfilter
    p=int(round(SR/f(m))); n=int(d*SR); e=np.zeros(n); b=rng.uniform(-1,1,p); b=lp(b,1800+5200*br); e[:p]=b
    g=.9965 if m<62 else .994; y=sg.lfilter([1],np.r_[1,np.zeros(p-1),-g*.5,-g*.5],e); return y*np.exp(-np.arange(n)/SR/(d*.55))/(np.abs(y).max()+1e-9)
def bass(m,d):
    n=int(d*SR); t=np.arange(n)/SR; y=np.sin(TAU*f(m)*t)+.38*np.sin(TAU*2*f(m)*t)+.13*sg.sawtooth(TAU*f(m)*t); return lp(y,620)*np.minimum(1,t/.008)*np.minimum(1,(d-t)/.05)*np.exp(-t/(d*1.6))
def pad(ms,d,c):
    n=int(d*SR); t=np.arange(n)/SR; o=np.zeros((n,2))
    for m in ms:
        for k,det in enumerate((-.07,.06,.0)): o+=np.stack([sg.sawtooth(TAU*f(m+det)*t+rng.uniform(0,6)),sg.sawtooth(TAU*f(m-det)*t+rng.uniform(0,6))],1)*.2
    return lp(o,c)*(np.minimum(1,t/.45)*np.minimum(1,(d-t)/.5))[:,None]
def tick(hi=True,g=1):
    n=int(.05*SR); t=np.arange(n)/SR; fr=3150 if hi else 2300; return (np.sin(TAU*fr*t)*np.exp(-t/.0045)+.35*hp(rng.normal(size=n),5000)*np.exp(-t/.0025))*g
def kick(): n=int(.32*SR); t=np.arange(n)/SR; return np.sin(TAU*np.cumsum(47+95*np.exp(-t/.028))/SR)*np.exp(-t/.11)
def clap(): n=int(.22*SR); t=np.arange(n)/SR; x=sg.sosfilt(sg.butter(2,[900,4200],'band',fs=SR,output='sos'),rng.normal(size=n)); return x*(np.exp(-t/.05)+.6*np.exp(-np.abs(t-.012)/.003))
def shaker(): n=int(.07*SR); t=np.arange(n)/SR; return hp(rng.normal(size=n),7000)*np.minimum(1,t/.012)*np.exp(-t/.018)
def bell(m,d=3): n=int(d*SR); t=np.arange(n)/SR; return sum(a*np.sin(TAU*f(m)*r*t)*np.exp(-t/(d*q)) for r,a,q in((1,1,.3),(2.76,.32,.13),(5.4,.12,.05),(2,.3,.18)))
Bm,G,DD,A=(47,(59,62,66,69)),(43,(59,62,67,71)),(50,(57,62,66,69)),(45,(57,61,64,69))
# bars are 2 s; a chord may change on any second
prog=[(0,DD),(1.5,G),(3,Bm),(5,G),(7,DD),(9,Bm),(11,G),(13,DD),(14.5,A),(16,Bm),(18,G),(20,DD),(21,A),(22,Bm),(24,G),(26,DD),(27.5,A),(29,Bm),(32.8,DD),(34,G),(36,A),(37.5,A),(39,DD)]
def ch(t): return [c for s,c in prog if s<=t+1e-6][-1]
for i,(s,c) in enumerate(prog):
    e=prog[i+1][0] if i+1<len(prog) else 42; q=900 if s<9 else 1250 if s<16 else 1700
    if 29<=s<32.8: q=520
    put('pad',pad(c[1],e-s+.45,q),s,.20 if not(29<=s<32.8) else .13)
# plucked figure: sparse, then sixteenth-note drive for build / replay / delivery
pat=[0,2,1,3,2,0,3,1]; k=0
for t in np.arange(.5,41.0,.25):
    if .5<=t<1.0 or 29<=t<32.7: continue
    c=ch(t)[1]; dense=16.9<=t<22 or 32.8<=t<39 or 20<=t<22
    if not dense and k%2: k+=1; continue
    if t>=39 and t>39.8: break
    m=c[pat[(k//(1 if dense else 2))%8]]+12*(1 if k%8 in(3,6) else 0); put('pluck',pluck(m,1.0,.35+.4*dense),t+rng.uniform(0,.004),.23 if dense else .27,.45*np.sin(k*1.3)); k+=1
# motif D-F#-A-B, answered later one step higher: the "timer" theme
for t0,ns in((1.5,(74,78,81)),(9,(71,74,78)),(13,(74,78,81,83)),(20,(78,81,83,86)),(27.2,(74,78,81)),(37.5,(76,81,85)),(39,(74,78,81,86))):
    for j,m in enumerate(ns): put('lead',pluck(m,1.9,.8),t0+j*.25,.30,-.2+.15*j)
for t in np.arange(.5,39,.5):
    if 29<=t<32.75:                     # suspense: only the clock
        put('tick',tick(int(t*2)%2==0),t,.55,.1); put('tick',tick(False),t+.25,.22,-.1); continue
    put('tick',tick(int(t*2)%2==0),t,.20 if t<16 else .16,.25)
def on(t): return (3<=t<29) or (32.8<=t<39)
for t in np.arange(3,39,.5):
    if not on(t): continue
    r=ch(t)[0]
    if t>=9 or int(t*2)%2==0: put('bass',bass(r if t<16 else r-0,.44),t,.36)
    if t>=16.9 or t>=32.8:
        if int(t*2)%2==0: put('drum',kick(),t,.55)
        else: put('drum',clap(),t,.11,.05)
    elif t>=9 and int(t*2)%4==0: put('drum',kick(),t,.38)
    if t>=9:
        for s in(.25,): put('drum',shaker(),t+s,.10,.35)
    if 16.9<=t<22 or t>=32.8:
        for s in(0,.125,.375): put('drum',shaker(),t+s,.05,-.3)
put('drum',kick(),32.8,.8); put('bass',bass(38,1.0),32.8,.5)
# riser into the landing, then the drop
n=int(3.2*SR); t=np.arange(n)/SR; r=hp(rng.normal(size=n),1500)*(t/3.2)**3; put('pad',lp(r,7000),29.5,.10)
for t0,m,g in((3,74,.10),(9,71,.09),(16,74,.08),(22,71,.09),(34,74,.09),(39,74,.20),(39.02,81,.12)): put('bell',bell(m),t0,g)
put('bass',bass(38,2.6),39,.42); put('drum',kick(),39,.6)
def rev(x,T,w):
    n=int(T*SR); o=np.zeros_like(x)
    for c in range(2): ir=lp(rng.normal(size=n)*np.exp(-np.arange(n)/SR/(T/6)),5200); ir/=np.sqrt((ir**2).sum()); o[:,c]=sg.fftconvolve(x[:,c],ir)[:len(x)]
    return x+w*o
out=rev(mix['pluck'],1.8,.30)+rev(mix['lead'],2.4,.45)+mix['bass']+rev(mix['pad'],2,.25)+rev(mix['tick'],.9,.22)+rev(mix['drum'],.6,.08)+rev(mix['bell'],3,.5)
out=out[:N]; out=hp(out,32); fd=int(1.1*SR); out[-fd:]*=(np.cos(np.linspace(0,np.pi,fd))*.5+.5)[:,None]; out[:240]*=np.linspace(0,1,240)[:,None]
out=np.tanh(out/np.abs(out).max()*1.5)*.82; sf.write('/home/claude/work/audio2/score.wav',out,SR); print('peak',np.abs(out).max())
for a in range(0,42,3): print(a,round(20*np.log10(np.sqrt((out[a*SR:(a+3)*SR]**2).mean())+1e-9),1),end=' | ')
