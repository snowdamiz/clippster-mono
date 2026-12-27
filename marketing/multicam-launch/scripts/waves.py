"""Peaks of the four real camera recordings, aligned to event time, for the sync graphic."""
import json,subprocess,numpy as np,os
F=os.path.join(os.path.dirname(__file__),'../assets/footage/');st=json.load(open(F+'starts.json'));out={}
for c in ('host','guest','duo','reaction'):
    x=np.abs(np.frombuffer(subprocess.run(['ffmpeg','-v','error','-i',F+c+'.mp4','-ac','1','-ar','48000','-f','f32le','-'],capture_output=True).stdout,'f4'))
    n=int(48000*.05);p=x[:len(x)//n*n].reshape(-1,n).max(1)[:150];p=(p/p.max())**.6
    out[c]=dict(start=st[c]/30,peaks=[round(float(v),3) for v in p])
open(os.path.join(os.path.dirname(__file__),'../compositions/waves.js'),'w').write('window.WAVES='+json.dumps(out)+';\n')
