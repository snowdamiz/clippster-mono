import os;W=os.environ['STUDIO_WORK'].rstrip('/')+'/'
import numpy as np,soundfile as sf,json
from scipy.ndimage import gaussian_filter1d as g
N=630;R=48000;out={}
def sm(t,a,b,e=.25):
    x=np.clip((t-a)/e,0,1)*np.clip((b-t)/e,0,1);return x*x*(3-2*x)
t=np.arange(N)/30
def blink(seed,avoid=()):
    r=np.random.default_rng(seed);b=np.zeros(N);x=r.uniform(.6,2.5)
    while x<21:
        i=int(x*30);b[max(0,i-1):i+4]=np.maximum(b[max(0,i-1):i+4],np.array([.55,1,1,.6,.2])[:len(b[max(0,i-1):i+4])]);x+=r.uniform(1.8,4.6)
    return b
def speech(w,skip=(.8,1.5)):
    a,_=sf.read(f'{W}voice/{w}.wav');a=a.copy();a[int(skip[0]*R):int(skip[1]*R)]=0
    F=[]
    for f in range(N):
        s=a[max(0,int((f/30-.012)*R)):int((f/30+.03)*R)];s=np.pad(s,(0,2048))[:2048];S=np.abs(np.fft.rfft(s*np.hanning(2048)));fr=np.fft.rfftfreq(2048,1/R)
        e=lambda lo,hi:S[(fr>=lo)&(fr<hi)].sum();tot=e(80,9000)+1e-6
        F.append([np.sqrt((s**2).mean()),e(80,450)/tot,e(450,1000)/tot,e(1000,3200)/tot,e(3800,9000)/tot])
    F=np.array(F);r=np.clip(F[:,0]/np.percentile(F[F[:,0]>.01,0],85),0,1.15);v=dict(aa=r*np.clip(F[:,2]*2.6,0,1),E=r*np.clip(F[:,3]*1.7,0,1)*.8,O=r*np.clip(F[:,1]*1.6,0,1)*.75,SS=np.clip(F[:,4]*2.2-.35,0,1)*np.clip(r*2,0,1)*.8)
    v['PP']=np.clip(.35-r,0,.35)*2*(g(r,4)>.15)*.7
    return {k:g(x,.7) for k,x in v.items()},g(r,5)
for w,sd in (('host',5),('guest',8),('p1',11),('p2',14)):
    d={}
    if w in('host','guest'):
        v,r=speech(w);d.update(AA_VI_10_aa=v['aa'],AA_VI_11_E=v['E'],AA_VI_13_O=v['O'],AA_VI_07_SS=v['SS'],AA_VI_01_PP=v['PP'],AK_03_BrowInnerUp=.12+.35*g(r,6))
    else:d['AK_03_BrowInnerUp']=.1+.5*sm(t,12.6,14.5)
    L={'host':sm(t,12.9,16.6,.5),'guest':sm(t,12.9,14.3,.4)+sm(t,16.3,20.8,.6),'p1':sm(t,12.8,18.5,.3),'p2':sm(t,12.9,18.3,.3)}[w]
    ex={'host':sm(t,10.9,13.2),'guest':sm(t,11.5,13.4)*.8,'p1':sm(t,10.6,13.2),'p2':sm(t,11,13.2)}[w]
    base={'host':.75,'guest':.8,'p1':.35,'p2':.4}[w]
    talk=d.get('AA_VI_10_aa',0*t)+d.get('AA_VI_11_E',0*t)
    smile=np.clip(base+1.15*L-.15*talk+.15*np.sin(t*.7+sd),0,2);bl=blink(sd)
    d.update(AK_44_MouthSmileLeft=smile,AK_45_MouthSmileRight=smile*.94,AK_07_CheekSquintLeft=.15+.6*L,AK_08_CheekSquintRight=.15+.6*L,AK_19_EyeSquintLeft=.08+.35*L,AK_20_EyeSquintRight=.08+.35*L,AK_48_MouthUpperUpLeft=.10+.55*L,AK_49_MouthUpperUpRight=.10+.55*L,AK_25_JawOpen=.0*t+L*(.22+.14*np.abs(np.sin(t*8)))*(1-np.clip(talk*2,0,1))+ex*.06,AK_21_EyeWideLeft=ex*.4,AK_22_EyeWideRight=ex*.4,AK_09_EyeBlinkLeft=np.maximum(bl,.0),AK_10_EyeBlinkRight=bl,AK_04_BrowOuterUpLeft=.05+.35*ex,AK_05_BrowOuterUpRight=.05+.35*ex)
    out[w]={k:[round(float(x),3) for x in np.clip(a,0,2)] for k,a in d.items()}
json.dump(out,open(W+'out/face.json','w'))
ns={};src=open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'cams.py')).read();exec(src[src.index('CAMS={'):src.index('}\n',src.index('CAMS={'))+1],ns);json.dump({k:dict(p=v[0],t=v[1],lens=v[2],f=v[3]) for k,v in ns['CAMS'].items()},open(W+'out/lens.json','w'))
