# Places narration, demo clip sound, UI sounds and the ducked score on the 42 s timeline. Writes stems + audio_clips.json.
import numpy as np, soundfile as sf, subprocess, json, glob, scipy.signal as sg
SR=48000;D=42;N=D*SR; A='composition/assets/audio/'; SFX='/home/claude/latent-spaces/brag/skills/brag/assets/sfx/'
def load(p,st=False):
    r=subprocess.run(['ffmpeg','-nostdin','-v','error','-i',p,'-f','f32le','-ac','2' if st else '1','-ar',str(SR),'-'],capture_output=True).stdout; x=np.frombuffer(r,np.float32).astype(float); return x.reshape(-1,2) if st else x
VO=[('1',1.3),('2a',3.35),('2b',6.75),('3a',9.35),('3b',11.75),('3c',14.1),('4',16.15),('5a',22.3),('5b',23.95),('5c',25.35),('6',28.98),('7',34.3),('8a',39.35),('8b',40.5)]
def chain(x):
    x=sg.sosfilt(sg.butter(2,85,'high',fs=SR,output='sos'),x); b=sg.sosfilt(sg.butter(1,[2800,6500],'band',fs=SR,output='sos'),x); x=x+.16*b
    e=np.sqrt(sg.lfilter([.0015],[1,-.9985],x**2))+1e-6; g=np.minimum(1,(.085/e))**.38; g=sg.lfilter([.002],[1,-.998],g); return x*g
V={i:load(f'/home/claude/work/vo2/{i}.wav') for i,_ in VO}
ref=np.concatenate([chain(x) for x in V.values()]); act=np.abs(ref)>.01; G=.158/np.sqrt((ref[act]**2).mean())
clips=[];bus=np.zeros(N);times=[]
for id,t in VO:
    y=np.tanh(chain(V[id])*G*1.05)/1.05; f=int(.006*SR); y[:f]*=np.linspace(0,1,f); y[-f*3:]*=np.linspace(1,0,f*3)
    sf.write(A+f'vo-{id}.wav',y,SR,subtype='PCM_16'); i=int(t*SR); y=y[:N-i]; bus[i:i+len(y)]+=y; d=len(y)/SR
    a=np.where(np.abs(y)>.012)[0]; times.append((id,round(t+a[0]/SR,3),round(t+a[-1]/SR,3))); clips.append(dict(id=f'vo-{id}',src=f'vo-{id}.wav',t=t,d=round(d,3),tr=3,v=1))
print(times); json.dump(times,open('vo_times.json','w'))
def env_on(b,c): e=np.sqrt(sg.filtfilt([1/4800]*4800,[1],b**2)); on=np.clip(e/.05,0,1); return np.clip(sg.filtfilt(*sg.butter(1,2.2,'low',fs=SR),on),0,1)
on=env_on(bus,0)
# sound of the demo edit itself, taken from the rendered recap
demo=np.zeros((N,2))
def dclip(p,a,d,t,g,fi=.03,fo=.12):
    x=load(p,True)[int(a*SR):int((a+d)*SR)].copy(); n=len(x); i=int(fi*SR);o=int(fo*SR); x[:i]*=np.linspace(0,1,i)[:,None]; x[-o:]*=np.linspace(1,0,o)[:,None]; k=int(t*SR); demo[k:k+n]+=x*g
W='/home/claude/work/ws/'
dclip(W+'v3.mp4',1.8,2.9,0,.85,.01,1.0); dclip(W+'v1.mp4',1.95,1.17,19.6,.6,.25,.08); dclip(W+'media/start.mp4',1.12,1.9,20.73,.55,.03,.3)
dclip(W+'v1.mp4',6.7,.65,27.35,.5,.05,.05); dclip(W+'v2.mp4',7.35,1.0,28.0,.5,.02,.2); dclip(W+'v3.mp4',16.6,1.85,32.05,1.0,.05,.3); dclip(W+'v3.mp4',6.0,1.2,37.77,.35,.05,.3)
# interface sounds, on the frames where each click happens
ui=np.zeros((N,2)); S={k:load(glob.glob(SFX+p+'.*')[0]) for k,p in dict(click='interface/click_003',mouse='ui/click2',drop='interface/drop_001',soft='interface/drop_002',slide='casino/card-slide-1',place='casino/card-place-1').items()}
K=[load(f'{SFX}keyboard/keypress-{i:03d}.wav') for i in range(1,17)]; rng=np.random.default_rng(5)
def add(x,t,g,pan=0):
    x=x/np.abs(x).max(); i=int(t*SR); x=x[:N-i]; ui[i:i+len(x),0]+=x*g*np.sqrt((1-pan)/2)*1.4; ui[i:i+len(x),1]+=x*g*np.sqrt((1+pan)/2)*1.4
for t in (3.67,4.43,5.17,5.73,6.0,6.27,6.77,7.33,7.77,8.73,9.07,10.4,12.1,12.9,17.0,23.77,25.03,30.27,34.3,34.8,35.37,36.0,36.2,37.7): add(S['mouse'],t,.30); add(S['click'],t+.004,.10)
def typing(a,b,step):
    for t in np.arange(a,b,step): add(K[rng.integers(16)],t+rng.uniform(-.008,.008),.12+.05*rng.random(),.2*rng.uniform(-1,1))
typing(9.12,9.92,.072); typing(12.16,12.6,.072); typing(23.98,24.72,.072)
def tone(f,d,g,dec): n=int(d*SR); t=np.arange(n)/SR; return (np.sin(2*np.pi*f*t)+.3*np.sin(2*np.pi*2.76*f*t))*np.exp(-t/dec)*np.minimum(1,t/.002)*g
def sweep(t,g,d=.5):
    n=int(d*SR); q=np.linspace(0,1,n); x=rng.normal(size=n); lo=sg.sosfilt(sg.butter(2,[300,1400],'band',fs=SR,output='sos'),x); hi=sg.sosfilt(sg.butter(2,[1400,5200],'band',fs=SR,output='sos'),x); y=(lo*(1-q)+hi*q*.8)*np.sin(np.pi*q)**1.6; i=int(t*SR); p=q*1.4-.7; ui[i:i+n,0]+=y*g*np.sqrt((1-p)/2); ui[i:i+n,1]+=y*g*np.sqrt((1+p)/2)
for t in (2.76,8.76,33.76,38.76): sweep(t,.55)
sweep(21.18,.40,.44); sweep(1.2,.22,.8); sweep(19.6,.2,.5); sweep(26.95,.2,.42)
ti=lambda t,g=.2,f=2350: add(tone(f,.12,1,.012),t,g)
ti(5.72,.34,2640)                                   # timecode lands in the tile
for i in range(5): ti(11.05+i*.09,.12)
add(S['slide'],13.34,.16,.4); add(S['place'],13.9,.24,.4)
for i in range(3): ti(13.55+i*.07,.13)
for i in range(5): ti(18.98+i*.09,.30,2100+i*90); add(S['drop'],18.98+i*.09,.10,-.5+.25*i)
add(S['drop'],10.8,.18);add(S['drop'],26.07,.24);ti(28.0,.26,2640)
for k,t in enumerate(np.linspace(30.36,31.55,9)): ti(t,.05+.012*k,1900)
# the cut snaps onto the landing
n=int(.6*SR);t=np.arange(n)/SR; th=np.sin(2*np.pi*np.cumsum(48+85*np.exp(-t/.03))/SR)*np.exp(-t/.12)+.5*sg.sosfilt(sg.butter(2,[250,1900],'band',fs=SR,output='sos'),rng.normal(size=n))*np.exp(-t/.035); add(th,31.7,.62); add(S['place'],31.7,.35)
add(S['soft'],36.0,.16); add(S['drop'],36.77,.2); add(S['drop'],37.77,.3); ti(39.32,.14,2350)
m,_=sf.read('/home/claude/work/audio2/score.wav')
dem=np.clip(sg.filtfilt(*sg.butter(1,3,'low',fs=SR),(np.abs(demo).max(1)>.05).astype(float)),0,1)
n_=sg.sosfilt(sg.butter(1,[900,3600],'band',fs=SR,output='sos'),m,axis=0); m2=(m-.34*n_*on[:,None])*(1-.5*on)[:,None]*(1-.22*dem)[:,None]; d2=demo*(1-.62*on)[:,None]
for nm,x in (('score-original',m),('score-ducked',m2),('demo-clip-sound',np.clip(d2,-1,1)),('ui-sounds',np.clip(ui,-1,1))): sf.write(A+nm+'.wav',x,SR,subtype='PCM_16')
sf.write('narration-stem.wav',bus,SR,subtype='PCM_16')
gm,gd,gu=.50,.60,.78; mix=bus[:,None]+gm*m2+gd*d2+gu*ui
for id,g,tr in(('score-ducked',gm,10),('demo-clip-sound',gd,11),('ui-sounds',gu,12)): clips.append(dict(id=id,src=id+'.wav',t=0,d=D,tr=tr,v=g))
json.dump(clips,open('audio_clips.json','w'),indent=1); pk=np.abs(mix).max(); sf.write('premix.wav',mix/max(1,pk),SR); print('peak',pk)
def lu(p): return [l.strip() for l in subprocess.run(['ffmpeg','-nostdin','-hide_banner','-i',p,'-af','ebur128=peak=true','-f','null','-'],capture_output=True,text=True).stderr.split('\n') if l.strip().startswith(('I:','Peak:','LRA:'))][-3:]
print('mix',lu('premix.wav'))
for nm,x in(('vo',bus),('music',gm*m2),('demo',gd*d2),('ui',gu*ui)): sf.write('/tmp/q.wav',np.clip(x,-1,1),SR); print(nm,lu('/tmp/q.wav'))
# voice clearance over everything else while speaking
o=gm*m2+gd*d2+gu*ui; a=on>.8; r=lambda x:20*np.log10(np.sqrt((x**2).mean())+1e-9); band=lambda x:sg.sosfilt(sg.butter(2,[300,4000],'band',fs=SR,output='sos'),x,axis=0)
for id,s,e in times: i,j=int(s*SR),int(e*SR); print(id,'voice over bed %.1f dB'%(r(band(bus)[i:j])-r(band(o.mean(1))[i:j])),end=' | ')
