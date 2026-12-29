import numpy as np, scipy.signal as sg, soundfile as sf, subprocess, glob
SR=48000; D=40.0; N=int(SR*D); rng=np.random.default_rng(7); BEAT=.5
mix={k:np.zeros((N+SR*4,2)) for k in('pad','pluck','bass','drum','fx')}
def add(b,t,x,g=1,pan=0):
    i=int(t*SR); 
    if i<0: x=x[-i:]; i=0
    x=x if x.ndim==2 else np.stack([x*np.cos((pan+1)*np.pi/4)*1.414,x*np.sin((pan+1)*np.pi/4)*1.414],1)
    e=min(i+len(x),len(mix[b])); mix[b][i:e]+=g*x[:e-i]
hz=lambda m:440*2**((m-69)/12)
def lp(x,f,o=2): return sg.sosfilt(sg.butter(o,f,'low',fs=SR,output='sos'),x,axis=0)
def hp(x,f,o=2): return sg.sosfilt(sg.butter(o,f,'high',fs=SR,output='sos'),x,axis=0)
def bp(x,a,b): return sg.sosfilt(sg.butter(2,[a,b],'band',fs=SR,output='sos'),x,axis=0)
def pad(notes,dur,bright=1.):
    n=int((dur+1.2)*SR); t=np.arange(n)/SR; out=np.zeros((n,2))
    env=np.minimum(1,t/.55)*np.minimum(1,np.maximum(0,(dur+1.2-t)/1.2))**1.5
    for m in notes:
        for c in (0,1):
            for det in (-.06,.045,.0):
                f=hz(m+det*(1 if c else -1)); ph=rng.random()*6.28; vib=.0016*np.sin(2*np.pi*(.23+.1*c)*t+ph)
                p=2*np.pi*f*(t+vib/2)+ph
                for h in range(1,9): 
                    if f*h<7000: out[:,c]+=np.sin(p*h)/(h**(1.75-.25*bright))/3
    return out*env[:,None]/len(notes)
def pluck(m,dur=1.1,b=1.):
    t=np.arange(int(dur*SR))/SR; f=hz(m); e=np.exp(-t*5.2); 
    x=np.sin(2*np.pi*f*t+1.5*b*np.exp(-t*16)*np.sin(2*np.pi*f*2*t))*e+.22*np.sin(2*np.pi*f*3*t)*np.exp(-t*15)
    return x*np.minimum(1,t/.004)
def bass(m,dur):
    t=np.arange(int(dur*SR))/SR; f=hz(m); x=np.sin(2*np.pi*f*t)+.32*np.sin(4*np.pi*f*t)+.1*np.sin(6*np.pi*f*t)
    return np.tanh(1.3*x)*np.minimum(1,t/.012)*np.minimum(1,(dur-t)/.07)*np.exp(-t*.7)
def kick(): t=np.arange(int(.34*SR))/SR; return np.sin(2*np.pi*(46*t+ (105/34)*(1-np.exp(-34*t))))*np.exp(-t*9.5)+.12*hp(rng.standard_normal(len(t)),2500)*np.exp(-t*220)
def hat(d=.05): t=np.arange(int(.18*SR))/SR; return hp(rng.standard_normal(len(t)),7800)*np.exp(-t/d*1.4)
def clap(): 
    t=np.arange(int(.3*SR))/SR; n=bp(rng.standard_normal(len(t)),900,4200); return n*(sum(np.exp(-np.maximum(0,t-o)*95)*(t>=o) for o in(0,.012,.024))*.4+np.exp(-t*19)*.55)
# D major / B minor colour, 2 s per chord
CH=[(38,[62,66,69,73]),(35,[59,66,69,74]),(43,[62,66,71,74]),(45,[61,64,69,76])]
sec=lambda t: 'hook' if t<3 else 'pick' if t<8 else 'make' if t<13 else 'ai' if t<19 else 'rec' if t<27 else 'obs' if t<35 else 'end'
t=0.;i=0
while t<35:
    b,c=CH[i%4]; s=sec(t+.01); mix_g={'hook':.5,'pick':.36,'make':.4,'ai':.46,'rec':.46,'obs':.42}[s]
    add('pad',t,pad([x-12 if s=='ai' and k==0 else x for k,x in enumerate(c)],2.0,1.0 if s in('rec','hook') else .3),mix_g)
    if s!='hook':
        if s=='ai': add('bass',t,bass(b,1.8),.3)
        else:
            for q,dd in ((0,.7),(.75,.22),(1.0,.45),(1.5,.4)): add('bass',t+q,bass(b+(12 if q==1.5 else 0),dd),.34)
    t+=2;i+=1
arp=[0,2,1,3,2,1,3,2]
for k in range(int(3/.25),int(35/.25)):
    tt=k*.25; s=sec(tt+.01); c=CH[int(tt//2)%4][1]; n=c[arp[k%8]]+12
    if s=='ai' and k%2: continue
    g={'pick':.15,'make':.17,'ai':.17,'rec':.2,'obs':.17}[s]*(1 if k%4==0 else .7)
    add('pluck',tt,pluck(n,b=.7 if s=='ai' else 1.),g,pan=.5*np.sin(k*1.7))
for k in range(int(3/.5),int(35/.5)):
    tt=k*.5; s=sec(tt+.01)
    if s=='ai':
        if k%4==0: add('drum',tt,kick(),.34)
        continue
    add('drum',tt,kick(),.62)
    add('drum',tt+.25,hat(.05),.055,.25)
    if s!='pick' : 
        add('drum',tt+.125,hat(.028),.026,-.3); add('drum',tt+.375,hat(.028),.03,-.2)
        if k%2: add('drum',tt,clap(),.15)
# final resolve
add('pad',35,pad([50,57,62,66,69,74],3.6,.8),.72); add('bass',35,bass(38,3.4),.42); add('drum',35,kick(),.8)
for j,(n,q) in enumerate(((74,0),(78,.25),(81,.5),(86,.75),(81,1.5),(78,2),(86,2.5))): add('pluck',35+q,pluck(n,1.6,.6),.2*(1-.07*j),pan=(-1)**j*.4)
# fx: sub hits, whooshes, risers
def whoosh(d,f0,f1,pk=.6):
    n=int(d*SR); x=rng.standard_normal((n,2)); t=np.linspace(0,1,n); out=np.zeros((n,2)); K=24
    for a in range(K):
        u=(a+.5)/K; f=f0*(f1/f0)**u; w=np.maximum(0,1-np.abs(t*K-a-.5)); out+=bp(x,f*.7,min(20000,f*1.45))*w[:,None]
    e=np.where(t<pk,(t/pk)**2.2,((1-t)/(1-pk))**1.6); return out*e[:,None]
def sub(d=1.2): t=np.arange(int(d*SR))/SR; return np.sin(2*np.pi*(38*t+ (40/9)*(1-np.exp(-9*t))))*np.exp(-t*3.4)
def shimmer(root=86): 
    t=np.arange(int(1.6*SR))/SR; return sum(np.sin(2*np.pi*hz(m)*t+rng.random()*6)*np.exp(-t*(3+k))*np.minimum(1,t/.01) for k,m in enumerate((root,root+7,root+12)))/3
add('fx',0,sub(1.4),.5); add('fx',1.0,whoosh(1.0,350,3800,.55),.2); 
for T in (3.0,8.0,13.0,19.0,27.0): add('fx',T-.42,whoosh(.75,300,4200,.56),.17); add('fx',T,sub(.8),.3)
for T in (9.75,11.3,24.4,29.7,31.0): add('fx',T-.26,whoosh(.45,500,5200,.56),.11)
add('fx',24.4,sub(1.2),.42); add('fx',15.95,shimmer(86),.075); add('fx',17.2,shimmer(81),.11); add('fx',17.2,sub(.7),.26); add('fx',29.65,shimmer(81),.07)
add('fx',34.0,whoosh(1.05,250,6500,.95),.17); add('fx',35,sub(1.8),.6); add('fx',35.05,shimmer(86),.1)
# reverb
n=int(2.4*SR); tt=np.arange(n)/SR; ir=hp(lp(rng.standard_normal((n,2)),6500),260)*np.exp(-tt*2.7)[:,None]; ir/=np.sqrt((ir**2).sum(0))
rev=lambda x: np.stack([sg.fftconvolve(x[:,c],ir[:,c])[:len(x)] for c in(0,1)],1)
pl=mix['pluck'].copy(); d1,d2=int(.375*SR),int(.75*SR); pl[d1:]+=.34*mix['pluck'][:-d1][:,::-1]; pl[d2:]+=.16*mix['pluck'][:-d2]
duck=np.ones(len(pl)); 
for k in range(6,70):
    if sec(k*.5+.01)=='ai' and k%4: continue
    a=int(k*.5*SR); m=int(.3*SR); duck[a:a+m]=np.minimum(duck[a:a+m],.45+.55*np.linspace(0,1,m)**.7)
bed=(lp(mix['pad'],5200)*duck[:,None]+mix['bass']*(.35+.65*duck[:,None])+pl*(.6+.4*duck[:,None])+mix['drum']+.3*rev(mix['pad']*.5+pl)+.05*rev(mix['drum']))[:N]
fx=(mix['fx']+.3*rev(mix['fx']))[:N]
fade=np.ones(N); a=int(38.3*SR); fade[a:]=np.linspace(1,0,N-a)**1.6
for nm,x in (('music',bed),('fx',fx)):
    x=hp(x,28)*fade[:,None]; x/=np.abs(x).max()/.8; x=np.tanh(x*1.15)/np.tanh(1.15)*.86; sf.write(f'../audio/{nm}.wav',x,SR,subtype='PCM_16'); print(nm,np.sqrt((x**2).mean()),np.abs(x).max())
