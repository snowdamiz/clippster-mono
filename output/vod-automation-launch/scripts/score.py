"""Original score + effects for the film. 120 BPM, A minor. Everything musical here is synthesised in this file; the short UI sounds are Kenney (CC0).
Masters to -14 LUFS, true peak below -1 dBTP."""
import numpy as np,subprocess as sp,json,os,re
from scipy.signal import butter,sosfilt,stft,istft,fftconvolve
R=os.path.abspath(os.path.join(os.path.dirname(__file__),'..'));SR=48000;D=39;N=D*SR;rng=np.random.default_rng(5)
i=lambda t:int(round(t*SR));db=lambda x:10**(x/20);mf=lambda m:440*2**((m-69)/12)
def filt(x,f,kind='low',o=2):return sosfilt(butter(o,f,kind,fs=SR,output='sos'),x,axis=0)
def bus():return np.zeros((N,2))
def add(b,x,t,g=1,pan=0):
    j=i(t);x=x if x.ndim==2 else np.stack([x,x],1);k=max(0,-j);n=min(len(x)-k,N-j-k)
    if n>0:b[j+k:j+k+n]+=x[k:k+n]*g*np.array([np.cos((pan+1)*np.pi/4),np.sin((pan+1)*np.pi/4)])*1.414
def T(d):return np.arange(i(d))/SR
def saw(f,d,det=(0,)):
    t=T(d);o=0
    for c in det:
        ff=f*2**(c/1200);K=int(min(24,9000//ff));ph=rng.random()*6.28
        o=o+sum(np.sin(2*np.pi*ff*k*t+ph*k)/k for k in range(1,K+1))
    return o/len(det)
def kick():
    t=T(.42);f=46+120*np.exp(-t*34);return np.tanh(1.7*np.sin(2*np.pi*np.cumsum(f)/SR)*np.exp(-t*7.5))*.9+.12*rng.normal(size=len(t))*np.exp(-t*420)
def clap():
    t=T(.26);n=filt(rng.normal(size=len(t)),(900,6500),'band');e=sum(np.exp(-np.maximum(t-a,0)*(130 if a<.02 else 19))*(t>=a) for a in(0,.011,.022));return n*e*.34
def hat(d=.05,g=1):
    t=T(d*3);return filt(rng.normal(size=len(t)),7800,'high')*np.exp(-t/d*1.6)*.34*g
def pluck(m,d=.5,br=2600):
    t=T(d);x=saw(mf(m),d,(-7,6));e=np.exp(-t*7);lo=filt(x,650);hi=filt(x,br);w=np.exp(-t*17);return(lo*(1-w)+hi*w)*e*.4*np.minimum(1,t/.003)
def bell(m,d=1.4):
    t=T(d);f=mf(m);return(np.sin(2*np.pi*f*t+1.1*np.exp(-t*6)*np.sin(2*np.pi*f*3.5*t))*np.exp(-t*4.2))*.3
def bass(m,d):
    t=T(d);f=mf(m);x=np.sin(2*np.pi*f*t)+.42*filt(saw(f,d),420);return np.tanh(1.3*x)*np.minimum(1,t/.006)*np.minimum(1,(d-t)/.03)*.21
def pad(ms,d,br=1500,a=.35,r=.5):
    t=T(d);L=np.zeros((len(t),2))
    for m in ms:
        L[:,0]+=saw(mf(m),d,(-9,4));L[:,1]+=saw(mf(m),d,(-4,9))
    return filt(L,br)*(np.minimum(1,t/a)*np.minimum(1,(d-t)/r))[:,None]*.075
B=.5;K=kick();CL=clap()
mus,drm,sfx=bus(),bus(),bus();duck=np.ones(N);kicks=[]
def KK(t,g=1):
    add(drm,K,t,.56*g);kicks.append(t)
# chords, one a bar from 4 s:  Am9  Fmaj9  C(add9)  G6
CH=[([57,64,67,71,72],33),([53,60,64,67,72],29),([55,60,62,64,72],36),([55,59,62,64,71],31)]
# 0-4  the clock runs away: ticks accelerate with the counter, a low swell under them
for k in range(64):
    t=2*((k+.15)/64)**(1/2.3) if k else 0
    add(mus,pluck(69+[0,3,7,10,12][k%5],.18,3800),t,.17+.2*k/64,(-.5,.5,0)[k%3]);
add(mus,pad([45,52,57],4.2,700,2.2,.25),0,1.1)
t=T(1.9);r=filt(rng.normal(size=(len(t),2)),(700,9000),'band');add(sfx,r*(t/1.9)[:,None]**3*.12,2.05)
for q in(2,2.5,3,3.25,3.5):add(drm,K,q,.4 if q<3 else .5)
def groove(a,b,hats=1,claps=True,ks=1,arp=0,br=2600,bassg=1,padg=1,pl=1):
    n=int(round((b-a)/B))
    for k in range(n):
        t=a+k*B;ab=int(round((t-4)/B));bar=(ab//4)%4;q=ab%4;ms,bs=CH[bar]
        if ks:KK(t,ks)
        if claps and q in(1,3):add(drm,CL,t,1.05)
        if hats:
            add(drm,hat(.05,.9),t+.25,hats,.2)
            for s in(.125,.375):add(drm,hat(.028,.5),t+s,hats*.8,-.25)
        if bassg:
            for s,l in(((.0,.21),(.25,.2)) if q!=3 else((.0,.2),(.125,.1),(.25,.2))):add(mus,bass(bs+(12 if(q==3 and s==.25) else 0),l),t+s,bassg)
        if q==0:add(mus,pad([m for m in ms],min(2,b-t)+.12,1300,.05,.2),t,padg)
        if pl:
            for s in((0,.375) if q%2==0 else(.25,)):
                for j,m in enumerate(ms[1:]):add(mus,pluck(m,.55,br),t+s,.34*pl,(-.5,-.15,.2,.5)[j])
        if arp:
            for s in range(4):add(mus,bell(ms[(k*4+s*2)%5]+12,.7),t+s*.125,arp*(.5 if s%2 else .8),.6*np.sin(k+s))
groove(4,12,hats=.55,claps=False,br=2200,padg=.9);groove(8,12,hats=.35,claps=True,ks=0,bassg=0,padg=0,pl=0)
groove(12,16.5,hats=.8,arp=.3,br=2900)
groove(16.5,19.5,hats=.3,claps=False,ks=0,bassg=.55,padg=1.2,pl=.55,br=1100)
for q in(17.5,18.25):add(drm,K,q,.6)
t=T(1.5);r=filt(rng.normal(size=(len(t),2)),(900,10000),'band');add(sfx,r*(t/1.5)[:,None]**2.6*.13,18.45)
groove(20,25,hats=1,arp=.36,br=3200,pl=1.1)
groove(25,28.5,hats=.25,claps=False,ks=0,bassg=.6,padg=1.25,pl=.5,br=1200)
groove(28.5,31,hats=.7,claps=False,ks=.8,arp=.25,br=2200,pl=.7)
t=T(1.2);r=filt(rng.normal(size=(len(t),2)),(900,10000),'band');add(sfx,r*(t/1.2)[:,None]**2.6*.12,29.8)
groove(31,35,hats=1.05,arp=.42,br=3600,pl=1.2)
# 35.4 landing: held chord, bells walk down to the root
add(mus,pad([45,52,57,60,64,71],3.7,1900,.02,2.2),35.38,1.9);add(mus,bass(33,1.6)*np.exp(-T(1.6)*1.6),35.38,1.3)
for k,(m,q) in enumerate(((76,35.38),(83,35.75),(81,36.0),(76,36.5),(72,37.0),(69,37.5))):add(mus,bell(m,2.2),q,.6-.05*k,(-.4,.4,-.2,.2,0,0)[k])
for q in kicks:
    j=i(q);n=i(.3);e=1-.55*np.exp(-np.arange(n)/SR/.085);k=min(n,N-j);duck[j:j+k]=np.minimum(duck[j:j+k],e[:k])
mus*=duck[:,None]
# small bright room on the music only
n=i(1.6);ir=rng.normal(size=(n,2))*np.exp(-np.arange(n)/SR*4.2)[:,None];ir=filt(filt(ir,250,'high'),6000);ir/=np.sqrt((ir**2).sum(0));wet=np.stack([fftconvolve(mus[:,c],ir[:,c])[:N] for c in(0,1)],1);mus=mus+wet*.2
# ---- effects, on the edit's own times
cache={}
def load(f):return np.frombuffer(sp.run(['ffmpeg','-v','error','-i',f,'-ac','2','-ar',str(SR),'-f','f32le','-'],capture_output=True,check=True).stdout,'f4').reshape(-1,2).astype('f8')
def put(nm,t,g,pan=0,rate=1):
    if nm not in cache:x=load(f'{R}/assets/sfx/{nm}.ogg');cache[nm]=x/np.abs(x).max()
    x=cache[nm]
    if rate!=1:k=np.arange(0,len(x)-1,rate);x=np.stack([np.interp(k,np.arange(len(x)),x[:,c]) for c in(0,1)],1)
    add(sfx,x,t,db(g),pan)
def whoosh(t,d,g,lo=250,hi=2600,pan=(0,0)):
    n=i(d);x=rng.normal(size=(n,2));u=np.linspace(0,1,n);env=np.where(u<.62,(u/.62)**2.4,((1-u)/.38)**1.6);fc=lo*(hi/lo)**np.sin(np.pi*np.minimum(1,u*.95+.02))
    f,tt,Z=stft(x.T,SR,nperseg=1024);c=np.interp(tt/d,u,fc);Z*=np.exp(-((np.log2(np.maximum(f,20))[:,None]-np.log2(c)[None])**2)/1.1)[None];_,y=istft(Z,SR,nperseg=1024);y=y.T[:n];y=np.pad(y,((0,n-len(y)),(0,0)));y=y/np.abs(y).max()*env[:,None];p=np.linspace(*pan,n);y*=np.stack([np.minimum(1,1-p),np.minimum(1,1+p)],1);add(sfx,y,t-d*.62,db(g))
def click(t,g=-16):put('mouseclick1',t,g)
def tog(t):click(t,-19);put('switch7',t+.01,-15)
def menu(t):click(t,-18);put('rollover2',t+.05,-20,0,1.1)
def sel(t):click(t,-18);put('select_008',t+.03,-20)
put('impactSoft_heavy_001',2.0,-13);whoosh(3.86,.9,-17,200,2400)
put('impactSoft_heavy_003',4.0,-8);put('impactSoft_medium_004',4.4,-15);whoosh(6.05,.9,-20,220,1800,(.2,-.3))
click(6.75,-13);whoosh(6.95,.5,-21,400,2800);put('drop_002',6.86,-14);whoosh(7.75,.7,-24,260,1600,(-.2,.4))
menu(8.25);sel(9.0);tog(9.75);put('card-place-1',9.95,-15,-.5)
for k in range(12):put('rollover2',10.2+.11*k,-32,-.5,.9+.035*k)
put('click_005',11.5,-16,-.5,1.1);whoosh(12.05,.8,-21,240,2000,(.4,-.4))
tog(12.75);put('card-slide-1',12.8,-18,-.3);menu(13.75);sel(14.5);put('drop_001',15.12,-17,.4)
for k in range(8):put('rollover2',15.2+.06*k,-31,.4,1+.04*k)
whoosh(17.0,.8,-22,240,1700,(-.4,.1));menu(17.5);sel(18.25);put('card-slide-1',18.3,-18);put('impactGeneric_light_002',18.64,-19)
whoosh(19.8,.8,-17,220,3000);put('impactSoft_heavy_003',19.98,-9)
put('impactSoft_heavy_001',20.38,-13);put('switch2',20.4,-18)
for k in range(12):put('rollover2',20.38+.045*k,-28,.5,1.5-.05*k)
t=T(.95);add(sfx,np.sin(2*np.pi*np.cumsum(300+620*(t/.95)**1.4)/SR)*np.minimum(1,t/.1)*np.minimum(1,(.95-t)/.05)*.028,20.68)
put('impactSoft_medium_001',21.6,-8);put('impactPlate_light_001',21.6,-23)
put('drop_002',22.08,-18);click(22.62,-18);put('click_003',22.72,-17);put('impactSoft_medium_004',23.04,-18)
tog(23.45);tog(24.2);put('impactSoft_medium_001',24.62,-13)
whoosh(25.0,.8,-20,240,1900);put('drop_001',25.4,-19);click(26.5,-12);put('click_005',26.52,-15);whoosh(26.75,.6,-22,300,2200);put('impactPlate_light_001',26.95,-24)
whoosh(28.5,.9,-17,1800,200);put('impactSoft_medium_004',28.68,-13)
for k,(q,m) in enumerate(((28.75,69),(29.25,72),(29.75,76),(30.25,81))):put('click_002',q,-20,-.6+.4*k);add(sfx,bell(m,1.2),q,.42,-.6+.4*k)
whoosh(31.1,.7,-18,220,2400);put('impactSoft_heavy_001',31.0,-9)
for k in range(5):put('click_003',31.5+.125*k,-17,-.6+.13*k,.95+.06*k);add(sfx,bell(76+[0,3,5,7,12][k],.8),31.5+.125*k,.3,-.6+.13*k)
whoosh(32.5,.8,-18,260,2600,(-.4,.4));whoosh(33.35,.8,-18,260,2800,(-.3,.5))
for k in range(4):put('card-place-1',33.72+.06*k,-15,.4,1+.05*k)
put('impactSoft_medium_004',33.0,-12)
whoosh(35.35,.9,-15,200,3000);put('impactSoft_heavy_003',35.38,-6);put('impactBell_heavy_000',35.38,-23,0,.94)
hp=lambda x:filt(x,28,'high');lift=lambda x:x+filt(x,1800,'high',1)*.7
x=lift(hp(mus))*db(-3)+hp(drm)*db(-4)+hp(sfx)*db(3)
f=np.ones(N);f[i(37.6):]=np.linspace(1,0,N-i(37.6))**1.6;f[:i(.004)]=np.linspace(0,1,i(.004));x=np.tanh(x*f[:,None]*.8)
w='/tmp/premaster.wav';sp.run(['ffmpeg','-y','-v','error','-f','f64le','-ar',str(SR),'-ac','2','-i','-','-c:a','pcm_s24le',w],input=x.tobytes(),check=True)
for n,b in(('music',mus),('drums',drm),('sfx',sfx)):print(n,round(20*np.log10(np.sqrt((b**2).mean())),1))
o=R+'/assets/music/clippster-vod-automation-mix.wav';G=-2
for _ in range(6):
    sp.check_call(['ffmpeg','-y','-v','error','-i',w,'-af',f'volume={G}dB,aresample=192000,alimiter=limit={db(-1.5)}:attack=4:release=60:level=0,aresample=48000','-c:a','pcm_s24le','-ar','48000',o])
    r=sp.run(['ffmpeg','-hide_banner','-i',o,'-af','ebur128=peak=true','-f','null','-'],capture_output=True,text=True).stderr;I=float(re.findall(r'I:\s+(-?[\d.]+) LUFS',r)[-1]);TP=float(re.findall(r'Peak:\s+(-?[\d.]+) dBFS',r)[-1]);print('LUFS',I,'TP',TP)
    if abs(I+14)<.15:break
    G+=-14-I
