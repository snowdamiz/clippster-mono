import subprocess,json,numpy as np
s=json.load(open('shots/s1.json'))['rects']['stage'][1]; print(s)
def fr(p,vf,n):
    o=subprocess.run(['ffmpeg','-nostdin','-v','error','-i',p,'-vf',vf+',scale=480:270,format=rgb24','-frames:v',str(n),'-f','rawvideo','-'],capture_output=True).stdout
    return np.frombuffer(o,np.uint8).reshape(-1,270,480,3).astype(float)
c=fr('shots/clean.mp4','null',300); a=fr('shots/s1.mp4','crop=%d:%d:%d:%d'%(s['width']*2,s['height']*2,s['x']*2,s['y']*2),75)
for k in (0,40):
    d=[np.abs(c[i][222:]-a[k][222:]).mean() for i in range(300)]; print(k,int(np.argmin(d)),min(d),np.mean(d))
