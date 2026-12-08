import json, math, numpy as np, subprocess
from PIL import Image, ImageDraw, ImageFont, ImageFilter
fx=json.load(open("fixture.json")); D=fx["duration"]; FPS=30; W,H=1920,1080
F="mono/client/public/fonts/"; mont=lambda s,w="Black": ImageFont.truetype(F+f"Montserrat-{w}.ttf",s)
mono=ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSansMono.ttf",26)
CUT0,CUT1=fx["words"][8]["start"],fx["words"][14]["end"]; HIT=5.60
TX,TY=1240,520
# static background
yy,xx=np.mgrid[0:H,0:W]; r=np.hypot(xx-TX,yy-TY)/1400
bg=np.stack([18+30*(1-r),20+26*(1-r),34+40*(1-r)],-1).clip(0,255)
grid=((xx%120<2)|(yy%120<2)); bg[grid]+=10
bg=Image.fromarray(bg.astype(np.uint8))
d=ImageDraw.Draw(bg)
d.polygon([(0,H),(W,H),(W,780),(0,860)],fill=(26,28,44))
for i in range(0,W,160): d.line([(i,H),(TX+(i-TX)*0.35,780)],fill=(38,40,60),width=2)
def ease(x): x=max(0,min(1,x)); return x*x*(3-2*x)
rng=np.random.default_rng(7); jit=rng.normal(size=(int(D*FPS)+2,2))
p=subprocess.Popen(["ffmpeg","-y","-loglevel","error","-f","rawvideo","-pix_fmt","rgb24","-s",f"{W}x{H}","-r",str(FPS),"-i","-","-i","audio/take.wav",
  "-c:v","libx264","-preset","medium","-crf","18","-pix_fmt","yuv420p","-c:a","aac","-b:a","192k","-ar","48000","-shortest","-movflags","+faststart","footage/final-round.mp4"],stdin=subprocess.PIPE)
n=int(round(D*FPS))
for f in range(n):
    t=f/FPS; im=bg.copy(); dr=ImageDraw.Draw(im,"RGBA")
    # target
    hit=t>=HIT; k=ease((t-HIT)/0.35) if hit else 0
    for rr,c in [(150,(235,236,245)),(112,(255,92,64)),(74,(235,236,245)),(36,(255,92,64))]:
        if hit: rr=int(rr*(1+0.25*k)); c=c+(int(255*(1-k*0.85)),)
        else: c=c+(255,)
        dr.ellipse([TX-rr,TY-rr,TX+rr,TY+rr],fill=c)
    if hit:
        for a in range(12):
            ang=a*math.pi/6; L=180+260*k
            dr.line([(TX+math.cos(ang)*160*k,TY+math.sin(ang)*160*k),(TX+math.cos(ang)*L,TY+math.sin(ang)*L)],fill=(255,210,90,int(255*(1-k))),width=6)
    # crosshair path
    if t<CUT0: s=ease((t-0.2)/2.2); cx,cy=380+(TX-120-380)*s, 700+(TY+60-700)*s
    elif t<CUT1:
        amp=50+60*math.sin((t-CUT0)/(CUT1-CUT0)*math.pi); cx,cy=TX-120+jit[f,0]*amp, TY+60+jit[f,1]*amp
    else: s=ease((t-CUT1)/0.55); cx,cy=TX-120+120*s, TY+60-60*s
    shake=(jit[f]*14).astype(int) if CUT0<=t<CUT1 else np.array([0,0])
    if CUT0<=t<CUT1:
        dr.rectangle([0,0,W,H],fill=(200,30,40,int(40+30*math.sin(t*18))))
    col=(255,255,255,235)
    dr.ellipse([cx-46,cy-46,cx+46,cy+46],outline=col,width=4)
    for dx,dy in [(1,0),(-1,0),(0,1),(0,-1)]:
        dr.line([(cx+dx*16,cy+dy*16),(cx+dx*70,cy+dy*70)],fill=col,width=4)
    dr.ellipse([cx-4,cy-4,cx+4,cy+4],fill=col)
    if hit and t<HIT+0.12: dr.rectangle([0,0,W,H],fill=(255,240,200,int(140*(1-(t-HIT)/0.12))))
    # HUD
    dr.text((72,64),"ROUND 5",font=mont(40),fill=(235,236,245,230))
    dr.text((72,112),"1 SHOT LEFT" if not hit else "0 SHOTS LEFT",font=mont(28,"SemiBold"),fill=(200,205,225,210))
    if hit:
        kk=ease((t-HIT-0.05)/0.25); fnt=mont(int(150+30*(1-kk)))
        dr.text((TX,TY-260),"HIT",font=fnt,anchor="mm",fill=(255,214,90,int(255*kk)))
    dr.text((W-60,H-50),f"SRC {int(t//60):02d}:{t%60:05.2f}",font=mono,anchor="rs",fill=(235,236,245,170))
    if shake.any(): im=im.transform(im.size,Image.AFFINE,(1,0,shake[0],0,1,shake[1]),resample=Image.BILINEAR)
    p.stdin.write(im.tobytes())
p.stdin.close(); p.wait()
print(subprocess.run(["ffprobe","-v","error","-show_entries","stream=codec_name,width,height,nb_frames,duration","-of","compact","footage/final-round.mp4"],capture_output=True,text=True).stdout)
