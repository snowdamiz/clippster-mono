"""Per-camera production audio: each recorder hears its own talent plus bleed, starts at a different moment."""
import os;D0=os.environ['STUDIO_WORK']+'/voice';os.makedirs(D0,exist_ok=True);os.chdir(D0)
import numpy as np,soundfile as sf,librosa,json,os
from kokoro_onnx import Kokoro
from scipy.signal import fftconvolve,butter,sosfilt
R=48000;D=21;k=Kokoro('kokoro.onnx','voices.bin');g=lambda w:sf.read(w+'.wav')[0][:D*R]
h,u=g('host'),g('guest')
def say(L,v):
    x=np.zeros(D*R)
    for t,s,sp in L:
        a,sr=k.create(s,voice=v,speed=sp,lang='en-us');a=librosa.resample(a,orig_sr=sr,target_sr=R);a=a/np.abs(a).max()*.85;i=int(t*R);x[i:i+len(a)]+=a[:len(x)-i]
    return x
p1=say([(12.85,'Yes!',1.0),(13.6,"Let's go!",1.0),(14.7,'Come on!',1.0),(16.2,'What a finish!',1.0)],'am_adam');p2=say([(12.95,'No way!',1.0),(14.0,'Oh my god!',1.0),(15.4,'Yes, yes!',1.0)],'af_bella')
r=np.random.default_rng(1);n=r.normal(size=D*R);tt=np.arange(D*R)/R
eng=sosfilt(butter(2,[90,700],'band',fs=R,output='sos'),n)*.5*(.6+.4*np.clip((tt-10.7)/1,0,1)*(tt<13.4));ir=r.normal(size=int(.35*R))*np.exp(-np.arange(int(.35*R))/R/.07);ir/=np.sqrt((ir**2).sum());room=lambda x:fftconvolve(x,ir)[:len(x)]*.55
clap=np.zeros(D*R);i=int(R);c=h[i:i+int(.3*R)];clap[i:i+len(c)]=c
P=dict(host=.9*h+.34*u+.12*room(h+u)+.05*p1,guest=.9*u+.42*h+.12*room(h+u)+.05*p2+.4*clap,duo=.45*room(h+u)+.1*(p1+p2),reaction=.62*u+.4*h+.2*room(h+u)+.3*clap+.06*p1,gameplay=.55*eng+.32*(h+u),facecam=.9*p1+.2*p2+.3*(h+u)+.15*room(h+u)+.35*clap,facecam2=.9*p2+.2*p1+.3*(h+u)+.15*room(h+u)+.35*clap)
far=.35*room(h+u)+.3*room(p1+p2)
starts=dict(host=9,guest=20,duo=0,reaction=28,gameplay=5,facecam=14,facecam2=23,left=3,right=17,overhead=11,jib=26,profile=7,wide=1,desk=19,backstage=30,detail=13)
os.makedirs('cam',exist_ok=True)
for j,(c,s) in enumerate(starts.items()):
    x=P.get(c,far*(.8+.05*j))+np.random.default_rng(50+j).normal(size=D*R)*.0012;x=x[int(s*R/30):];sf.write(f'cam/{c}.wav',np.clip(x,-.98,.98),R,subtype='PCM_16')
m=.9*(h+u)+.35*(p1+p2)+.10*eng;sf.write('cam/mix.wav',np.clip(m,-.98,.98),R,subtype='PCM_16')
json.dump(starts,open('cam/starts.json','w'))

# separate speaker microphones, cut to the start of the six-camera sequence (the latest recorder start)
o=int(max(starts[c] for c in ('host','guest','duo','reaction','gameplay','facecam'))*R/30)
for nm,x in (('mic_host',h),('mic_guest',u),('mic_player',p1)):sf.write(f'cam/{nm}.wav',np.clip(x+np.random.default_rng(9).normal(size=D*R)*.0008,-.98,.98)[o:],R,subtype='PCM_16')
