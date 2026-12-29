# Original in-game sound for the three fictional clips, placed from the same motion data that drew them.
import numpy as np, soundfile as sf, scipy.signal as sg, json, math
SR=48000; rng=np.random.default_rng(11)
M=json.load(open('meta.json')); TAU=2*math.pi
def bp(x,a,b,o=2): return sg.sosfilt(sg.butter(o,[a,b],'band',fs=SR,output='sos'),x)
def lp(x,a,o=2): return sg.sosfilt(sg.butter(o,a,'low',fs=SR,output='sos'),x)
def env(n,a,d): t=np.arange(n)/SR; return np.minimum(1,t/a)*np.exp(-t/d)
def rev(x,T=1.6,mix=.25):
    n=int(T*SR); out=[]
    for c in range(2):
        ir=rng.normal(size=n)*np.exp(-np.arange(n)/SR/(T/5)); ir=lp(ir,4200); ir/=np.sqrt((ir**2).sum()); out.append(sg.fftconvolve(x,ir)[:len(x)])
    return np.stack([x+mix*out[0],x+mix*out[1]],1)
def step(g=1):
    n=int(.14*SR); x=bp(rng.normal(size=n),500,2600)*env(n,.002,.022)*.5+np.sin(TAU*95*np.arange(n)/SR)*env(n,.002,.03)*.5; return x*g
def whoosh(d,g=1):
    n=int(d*SR); t=np.linspace(0,1,n); x=rng.normal(size=n); y=bp(x,350,1500)*np.sin(np.pi*t)**2; return y*g
def bell(f,d,g):
    n=int(d*SR); t=np.arange(n)/SR; y=sum(a*np.sin(TAU*f*r*t+p)*np.exp(-t/(d*q)) for r,a,q,p in ((1,1,.33,0),(2.0,.45,.22,1),(2.76,.4,.16,2),(4.07,.22,.1,.5),(5.4,.14,.07,1.3))); return y*g*np.minimum(1,t/.002)
def thud(g=1):
    n=int(.7*SR); t=np.arange(n)/SR; f=46+90*np.exp(-t/.03); y=np.sin(TAU*np.cumsum(f)/SR)*np.exp(-t/.13)*1.0+bp(rng.normal(size=n),180,1800)*np.exp(-t/.045)*.9+lp(rng.normal(size=n),300)*np.exp(-t/.16)*1.3
    cr=np.zeros(n); 
    for _ in range(26):
        i=int(rng.uniform(.03,.5)*SR); m=int(.006*SR); cr[i:i+m]+=bp(rng.normal(size=m),1800,7000,1)*rng.uniform(.1,.5)
    return np.tanh((y+cr*.5)*1.4)*g
for name,c in M['CLIPS'].items():
    N=int(c['dur']*SR); dry=np.zeros(N); wet=np.zeros(N)
    def put(b,x,t):
        i=int(t*SR)
        if i<0: return
        x=x[:max(0,N-i)]; b[i:i+len(x)]+=x
    # footsteps: contact each time a foot passes the front of its stride
    X=np.array(M['x'][name]); T=np.arange(len(X))/120; q=X/62/TAU*1.15*2; k=np.floor(q)
    for i in np.where(np.diff(k)>0)[0]:
        s=[s for s in c['S'] if s['t']<=T[i]<s['t']+s['d']]
        if s and s[0]['k']=='run': put(dry,step(.34+.1*rng.random()),T[i])
    for s in c['S']:
        e=s['t']+s['d']
        if s['k'] in('jump','leap','miss'): put(wet,whoosh(s['d']*.9,.5 if s['k']!='leap' else .9),s['t'])
        if s['k']=='jump': put(dry,step(.9),e); put(wet,step(.35),e)
        if s['k']=='hang':
            for a in (0,.06,.13): put(wet,step(1.1),s['t']+a)
            for a in np.arange(.05,.85,.17): put(wet,bell(1500+rng.uniform(-90,90),.16,.05),s['t']+a)   # lantern ring rattles
            for a in rng.uniform(.0,.9,14): put(dry,step(.16),s['t']+a)
        if s['k']=='climb': put(dry,step(.8),s['t']+.1); put(dry,step(.7),s['t']+.36)
        if s['k']=='leap' and name=='miss': put(dry,thud(1.0),e); put(wet,thud(.35),e)
        if s['k']=='leap' and name=='finish': put(dry,step(1.1),e)
    if name=='finish':
        g=M['GATE']['t']; put(wet,thud(.35),g)
        for i,f in enumerate((587.33,880,1174.66,1479.98)): put(wet,bell(f,3.2,.26-.035*i),g+i*.045)
        n=int(2.2*SR); sh=bp(rng.normal(size=n),5000,11000)*env(n,.12,.55); put(wet,sh*.10,g)
    st=rev(wet,2.2,.55)+rev(dry,.7,.12)
    t=np.arange(N)/SR; wind=np.stack([lp(bp(rng.normal(size=N),140,700),900)*(.5+.3*np.sin(TAU*.13*t+p)) for p in (0,1.4)],1)*.10
    y=st+wind; y=np.tanh(y*.9)*.8; f=int(.02*SR); y[:f]*=np.linspace(0,1,f)[:,None]; y[-f:]*=np.linspace(1,0,f)[:,None]
    sf.write(f'clips/{name}.wav',y,SR,subtype='PCM_16'); print(name,np.abs(y).max(),np.sqrt((y**2).mean()))
