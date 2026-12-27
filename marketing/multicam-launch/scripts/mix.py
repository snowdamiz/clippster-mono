"""Edit the licensed track to picture (120 BPM, film 0 = track 27.02 s, straight cut on a 4-bar phrase at film 32 into the real ending), place effects, master to -14 LUFS / -1 dBTP."""
import numpy as np,subprocess as sp,json,os,re
R=os.path.abspath(os.path.join(os.path.dirname(__file__),'..'));SR=48000;D=40;N=D*SR
def load(f,ss=0,t=None):return np.frombuffer(sp.run(['ffmpeg','-v','error','-ss',str(ss),*(['-t',str(t)] if t else []),'-i',f,'-ac','2','-ar',str(SR),'-f','f32le','-'],capture_output=True).stdout,'f4').reshape(-1,2).astype('f8')
T=load(R+'/assets/music/track.mp3');B0=3.0186;P=.5
a0=B0+48*P;b0=B0+304*P  # beat 48 and beat 304
i=lambda t:int(round(t*SR));m=np.zeros((N,2));xf=i(.012)
s1=T[i(a0):i(a0)+i(32)+xf];m[:len(s1)]+=s1*np.r_[np.ones(len(s1)-xf),np.linspace(1,0,xf)][:,None]
s2=T[i(b0)-xf:i(b0)+N-i(32)];s2=s2*np.minimum(1,np.arange(len(s2))/xf)[:,None];m[i(32)-xf:i(32)-xf+len(s2)]+=s2[:N-i(32)+xf]
fade=np.ones(N);fade[i(39.2):]=np.linspace(1,0,N-i(39.2))**1.5;fade[:i(.004)]=np.linspace(0,1,i(.004));m*=fade[:,None]
fx=np.zeros((N,2));db=lambda x:10**(x/20);cache={}
def put(n,t,g,pan=0,rate=1):
    if n not in cache:
        x=load(f'{R}/assets/sfx/{n}.ogg');cache[n]=x/np.abs(x).max()
    x=cache[n]
    if rate!=1:
        k=np.arange(0,len(x)-1,rate);x=np.stack([np.interp(k,np.arange(len(x)),x[:,c]) for c in(0,1)],1)
    j=i(t);x=x[:max(0,N-j)]*db(g)*np.array([min(1,1-pan),min(1,1+pan)]);fx[j:j+len(x)]+=x
rng=np.random.default_rng(2)
def whoosh(t,d,g,lo=250,hi=2600,pan=(0,0)):
    """band-swept noise, peak at t"""
    n=i(d);x=rng.normal(size=(n,2));u=np.linspace(0,1,n);env=np.where(u<.62,(u/.62)**2.4,((1-u)/.38)**1.6);out=np.zeros((n,2));y1=np.zeros(2);y2=np.zeros(2);fc=lo*(hi/lo)**np.sin(np.pi*np.minimum(1,u*.95+.02))**1.0
    from scipy.signal import stft,istft
    f,tt,Z=stft(x.T,SR,nperseg=1024);c=np.interp(tt/d,u,fc);Z*=np.exp(-((np.log2(np.maximum(f,20))[:,None]-np.log2(c)[None])**2)/1.1)[None];_,y=istft(Z,SR,nperseg=1024);y=y.T[:n];y=np.pad(y,((0,n-len(y)),(0,0)));y=y/np.abs(y).max()*env[:,None];p=np.linspace(*pan,n);y*=np.stack([np.minimum(1,1-p),np.minimum(1,1+p)],1);j=i(t-d*.62);a=max(0,-j);fx[j+a:j+n]+=y[a:][:N-j-a]*db(g)
E=json.loads(re.search(r'window\.EVENTS=(\{.*?\});\n',open(R+'/compositions/data.js').read(),re.S).group(1))
for t,g in ((.5,-17),(1,-16),(1.5,-15),(2,-12)):put('impactSoft_medium_001',t,g,rate=1.05)
for k in range(16):put('rollover2',2+.02*k,-33,(k%4-1.5)/4,1+.03*k)
whoosh(4.2,1.1,-19,180,1700);put('impactSoft_heavy_003',4.62,-13)
for e in E['podcast']['events']:
    t=e['t']+6
    if e['kind']=='click':put('mouseclick1' if e['label'][:4]!='pick' else 'click_002',t,-19 if e['label'][:4]!='pick' else -17)
    if e['kind']=='key':put('switch7',t-.01,-17,rate=.92);put('impactPlate_light_001' if os.path.exists(R+'/assets/sfx/impactPlate_light_001.ogg') else 'click_005',t,-27)
for e in E['director']['events']:
    if e['kind']=='click':put('mouseclick1',e['t']+20,-19)
for e in E['sixteen']['events']:
    B=[x['t'] for x in E['sixteen']['events'] if x['kind']=='B'][0]
    if e['kind']=='key':put('switch7',e['t']-B+27,-20,rate=1)
whoosh(8.35,.7,-24,300,2000,(-.2,.4));whoosh(9.7,.8,-21,260,2400,(.3,-.2));put('impactSoft_medium_004',9.98,-13);put('click_005',9.99,-16);put('impactGeneric_light_002',10.5,-15)
whoosh(11.4,.8,-25,220,1500);put('impactSoft_heavy_001',12,-12);whoosh(16.1,.8,-23,240,1800,(-.3,.3));whoosh(20,.9,-21,240,2200,(-.3,.4));put('impactSoft_heavy_001',20.1,-12)
for t in (22,22.75,23.5):put('impactSoft_medium_001',t,-17)
put('click_003',23.0,-16);whoosh(25.0,.8,-23,240,1800,(.4,-.2));whoosh(27.05,.8,-21,220,2200);put('impactSoft_heavy_003',27.1,-14)
for k in range(10):put('rollover2',30+.09*k,-31,-.3+.06*k,.9+.02*k)
whoosh(32.6,1.1,-17,200,2600);put('impactSoft_heavy_001',33,-13)
whoosh(36.95,1.0,-17,220,3000);put('impactSoft_heavy_003',37,-10);put('impactBell_heavy_000',37.0,-23,rate=.94)
mixd=m*db(-1.5)+fx*db(1.5);w=R+'/assets/music/premaster.wav'
sp.run(['ffmpeg','-y','-v','error','-f','f64le','-ar',str(SR),'-ac','2','-i','-','-c:a','pcm_s24le',w],input=mixd.tobytes(),check=True)
def ln(extra):return sp.run(['ffmpeg','-hide_banner','-i',w,'-af','loudnorm=I=-14:TP=-1.3:LRA=11:print_format=json'+extra,'-f','null','-'],capture_output=True,text=True).stderr
j=json.loads(re.search(r'\{[^{}]*\}\s*$',ln('')).group(0));print(j)
G=-14-float(j['input_i'])
o=R+'/assets/music/clippster-multicam-mix.wav'
# static gain, then a 4x-oversampled look-ahead limiter: no loudness riding, so the music's own dynamics survive
for _ in range(4):
    sp.check_call(['ffmpeg','-y','-v','error','-i',w,'-af',f'volume={G}dB,aresample=192000,alimiter=limit={db(-1.4)}:attack=4:release=60:level=0,aresample=48000','-c:a','pcm_s24le','-ar','48000',o])
    r=sp.run(['ffmpeg','-hide_banner','-i',o,'-af','ebur128=peak=true','-f','null','-'],capture_output=True,text=True).stderr;I=float(re.findall(r'I:\s+(-?[\d.]+) LUFS',r)[-1]);TP=float(re.findall(r'Peak:\s+(-?[\d.]+) dBFS',r)[-1]);print('LUFS',I,'TP',TP);G+=-14-I
    if abs(I+14)<.15:break
