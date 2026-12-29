# Places narration, UI sounds and the ducked score on the 40 s timeline, writes stems + audio_clips.json, prints premix loudness.
import numpy as np, soundfile as sf, subprocess, json, glob, scipy.signal as sg
SR=48000;N=40*SR; A='composition/assets/audio/'; VO='/home/claude/work/vo/'; SFX='/home/claude/latent-spaces/brag/skills/brag/assets/sfx/'
def load(p):
    r=subprocess.run(['ffmpeg','-nostdin','-v','error','-i',p,'-f','f32le','-ac','1','-ar',str(SR),'-'],capture_output=True).stdout; return np.frombuffer(r,np.float32).astype(float)
v={i:load(VO+f'v{i}.wav') for i in (1,2,3,4,5,'6b',7)}
cut=lambda x,a,b=None:x[int(a*SR):None if b is None else int(b*SR)]
L=[('1',v[1],.72),('2',v[2],3.3),('3',v[3],8.3),('4',v[4],13.2),('5',v[5],19.3),('6a',cut(v['6b'],0,3.33),27.15),('6b',cut(v['6b'],3.38,4.95),30.9),('6c',cut(v['6b'],5.26),32.84),('7a',cut(v[7],0,1.86),34.95),('7b',cut(v[7],2.24),37.02)]
# one gentle chain for every line: high-pass, light compression, presence
def chain(x):
    x=sg.sosfilt(sg.butter(2,85,'high',fs=SR,output='sos'),x); b=sg.sosfilt(sg.butter(1,[2800,6500],'band',fs=SR,output='sos'),x); x=x+.16*b
    e=np.sqrt(sg.lfilter([.0015],[1,-.9985],x**2))+1e-6; g=np.minimum(1,(.085/e))**.38; g=sg.lfilter([.002],[1,-.998],g); return x*g
ref=np.concatenate([chain(x) for _,x,_ in L]); act=np.abs(ref)>.01; G=.165/np.sqrt((ref[act]**2).mean())
clips=[];bus=np.zeros(N)
for id,x,t in L:
    y=chain(x)*G; y=np.tanh(y*1.05)/1.05; f=int(.006*SR); y[:f]*=np.linspace(0,1,f); y[-f*3:]*=np.linspace(1,0,f*3); sf.write(A+f'vo-{id}.wav',y,SR,subtype='PCM_16'); i=int(t*SR); y=y[:N-i]; bus[i:i+len(y)]+=y
    clips.append(dict(id=f'vo-{id}',src=f'vo-{id}.wav',t=t,d=round(len(y)/SR,3),tr=3,v=1)); print(id,t,round(t+len(y)/SR,2))
# UI sounds on the frames where they happen
ui=np.zeros((N,2)); S={k:load(glob.glob(SFX+p+'.*')[0]) for k,p in dict(click='interface/click_003',mouse='ui/click2',drop='interface/drop_001',soft='interface/drop_002',slide='casino/card-slide-1',place='casino/card-place-1').items()}
K=[load(f'{SFX}keyboard/keypress-{i:03d}.wav') for i in range(1,17)]
def add(x,t,g,pan=0):
    x=x/np.abs(x).max(); i=int(t*SR); x=x[:N-i]; ui[i:i+len(x),0]+=x*g*np.sqrt((1-pan)/2)*1.4; ui[i:i+len(x),1]+=x*g*np.sqrt((1+pan)/2)*1.4
for t in (3.48,4.21,5.71,6.95,7.68,8.10,9.97,10.53,11.40,11.87,12.37,13.27,13.77,17.17,19.37,20.30,21.17,21.93,22.77,27.34,27.97,28.54,31.34,31.68,32.24,32.62,33.46): add(S['mouse'],t,.30); add(S['click'],t+.004,.10)
rng=np.random.default_rng(3)
for t in [3.55,3.62,3.68,3.75]+[8.17+i*.07 for i in range(4)]+[10.57,10.67,10.77]+list(np.arange(13.83,15.40,.079)): add(K[rng.integers(16)],t+rng.uniform(-.008,.008),.13+.05*rng.random(),.2*rng.uniform(-1,1))
add(K[2],15.47,.24)
for t,k,g in ((8.73,'soft',.16),(9.53,'drop',.2),(11.95,'drop',.2),(15.96,'drop',.2),(20.36,'soft',.18),(29.32,'drop',.24),(33.54,'soft',.18)): add(S[k],t,g)
for t,p in ((30.02,-.5),(30.10,0),(30.18,.5)): add(sg.sosfilt(sg.butter(2,7000,'low',fs=SR,output='sos'),S['slide']),t,.2,p)
sf.write(A+'ui-sounds.wav',ui,SR,subtype='PCM_16')
m,_=sf.read('/home/claude/work/audio/music.wav'); fx,_=sf.read('/home/claude/work/audio/fx.wav')
e=np.sqrt(sg.filtfilt([1/4800]*4800,[1],bus**2)); on=np.clip(e/.05,0,1); on=sg.filtfilt(*sg.butter(1,2.2,'low',fs=SR),on); on=np.clip(on,0,1); duck=1-.52*on
# carve a little room for the voice
n=sg.sosfilt(sg.butter(1,[900,3600],'band',fs=SR,output='sos'),m,axis=0); m2=(m-.34*n*on[:,None])*duck[:,None]
sf.write(A+'score-ducked.wav',m2,SR,subtype='PCM_16'); sf.write(A+'score-original.wav',m,SR,subtype='PCM_16'); sf.write(A+'transitions.wav',fx,SR,subtype='PCM_16')
gm,gf,gu=.46,.42,.62
mix=bus[:,None]+gm*m2+gf*fx+gu*ui; pk=np.abs(mix).max(); print('peak',pk)
for id,s,t,g,tr in (('score','score-ducked.wav',0,gm,10),('transitions','transitions.wav',0,gf,11),('ui-sounds','ui-sounds.wav',0,gu,12)): clips.append(dict(id=id,src=s,t=0,d=40,tr=tr,v=g))
json.dump(clips,open('audio_clips.json','w'),indent=1); sf.write('/home/claude/work/audio/premix.wav',mix/max(1,pk),SR)
def lu(p): return [l.strip() for l in subprocess.run(['ffmpeg','-nostdin','-hide_banner','-i',p,'-af','ebur128=peak=true','-f','null','-'],capture_output=True,text=True).stderr.split('\n') if l.strip().startswith(('I:','Peak:','LRA:'))]
print('mix',lu('/home/claude/work/audio/premix.wav')); sf.write('/tmp/v.wav',bus,SR); sf.write('/tmp/m.wav',gm*m2,SR); print('vo',lu('/tmp/v.wav'),'music',lu('/tmp/m.wav'))
