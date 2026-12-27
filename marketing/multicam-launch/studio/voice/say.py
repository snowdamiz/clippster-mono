import os;D0=os.environ['STUDIO_WORK']+'/voice';os.makedirs(D0,exist_ok=True);os.chdir(D0)
import numpy as np,soundfile as sf,json,librosa
from kokoro_onnx import Kokoro
k=Kokoro('kokoro.onnx','voices.bin')
L=[('host',1.8,"Welcome back to After Hours! The grand final is running right behind us."),
('guest',6.5,"And honestly? I did not expect it to be this close. Look at the gap on that corner."),
('host',11.1,"Wait, wait. Here he comes!"),
('guest',14.4,"No way! He took it on the line!"),
('host',16.7,"Oh, that is the clip of the night. Roll that back.")]
D=21.0;R=48000
tr={'host':np.zeros(int(D*R)),'guest':np.zeros(int(D*R))}
info=[]
for who,t,txt in L:
    a,sr=k.create(txt,voice='am_michael' if who=='host' else 'af_heart',speed=1.12,lang='en-us')
    a=librosa.resample(a,orig_sr=sr,target_sr=R); a=a/np.abs(a).max()*.8
    i=int(t*R);tr[who][i:i+len(a)]+=a[:len(tr[who])-i]; info.append((who,t,t+len(a)/R,txt)); print(who,t,round(t+len(a)/R,2))
rng=np.random.default_rng(3)
# hand-clap: broadband burst with a short room tail
n=int(.35*R);e=np.exp(-np.arange(n)/R/.018)+.12*np.exp(-np.arange(n)/R/.09)
c=np.convolve(rng.normal(size=n)*e,[1,-.8],'same');c/=np.abs(c).max()
i=int(1.0*R);tr['host'][i:i+n]+=c*.95;tr['guest'][i:i+n]+=c*.35
# visemes from band energies
for w,a in tr.items():
    sf.write(f'{w}.wav',a.astype('f4'),R)
json.dump(info,open('lines.json','w'))
