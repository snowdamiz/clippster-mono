import sys,time;sys.path.insert(0,'.')
from filmlib2 import *
def real(f,n=15):
    for _ in range(n): f.settle(1); time.sleep(.02)
which=sys.argv[1]
if which=='a':
    f=Film('a','/ai-video/session?session=7',json.load(open('state3.json'))); real(f); f.ev('window.__player.seek(61/30)'); real(f,6)
    f.show=0; f.rec(); f.mark('preview','hyperframes-player'); f.ev('window.__player.play()'); f.frame(100); f.cut('a')
if which=='e':
    f=Film('e','/ai-video/session?session=7',json.load(open('state1.json'))); p=f.p; real(f); f.ev('window.__player.seek(6.0)'); real(f,6)
    A=22.0;T=lambda t:round((t-A)*30)
    def until(t):
        n=T(t)-f.n
        if n>0: f.frame(n)
        elif n<0: print('LATE',t,n)
    ta=p.locator('#ai-chat-panel textarea'); tb=ta.bounding_box(); f.place(620,470); f.settle(3); f.rec(); f.mark('preview','hyperframes-player'); f.rects['composer']=[0,tb]; f.mark('note','#ai-chat-panel .h-9')
    # play into the long title, then pause on it with the transport button
    pl=p.locator('button[aria-label="Play"],button[title="Play"]').first.bounding_box(); 
    f.ev('window.__player.play()'); f.frame(20); f.ev('window.__player.pause()'); until(23.1)
    f.move(tb['x']+140,tb['y']+16,T(23.72)-f.n); until(23.78); f.click(); until(23.95)
    for i,ch in enumerate('Shorten the title to BEAT THE CLOCK.'):
        p.keyboard.type(ch)
        if i%3!=2: f.frame()
    print('typed',f.n/30+A); sb=f.rect('button[title=Send]'); f.move(sb['x']+sb['width']/2,sb['y']+sb['height']/2,8); f.ev('window.__turnMs=[330,260,260]'); f.frame(1); f.click(); print('send',f.n/30+A)
    for _ in range(60):
        f.frame()
        if f.ev("window.__player.ver==='v2'"): break
    print('v2 at',f.n/30+A, 't',f.ev('window.__player.t')); until(29.2); f.cut('e'); json.dump(f.ev('__S'),open('stateE.json','w'))
if which=='g':
    f=Film('g','/ai-video/session?session=7',json.load(open('state2.json'))); p=f.p; real(f); f.ev('window.__player.seek(17.5)'); real(f,6)
    f.ev("(()=>{const s=document.querySelector('#ai-video-timeline section .overflow-y-auto');s.scrollTop=9999})()"); real(f,4)
    bk=p.locator('button[aria-label="Video: Near miss"]').bounding_box(); h=p.locator('[aria-label="Trim end: Near miss"]').bounding_box(); pps=(bk['width']+2)/8; print(bk,h,pps)
    x,y=h['x']+4,h['y']+44
    p.mouse.move(x,y); p.mouse.down(); good=[]
    for k in range(0,73):
        p.mouse.move(x-k/30*pps,y); f.settle(1)
        if abs(p.locator('button[aria-label="Video: Near miss"]').bounding_box()['y']-bk['y'])<1: good.append(k)
    f.ev("(()=>{const h=document.querySelector('[aria-label=\"Trim end: Near miss\"]');h.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true}))})()"); p.mouse.up(); f.ev("document.activeElement?.blur()"); real(f,4); print('stable drag frames',len(good),'of 73',good[-6:]); print(f.ev("__S.sessions[7].document.shots.map(s=>s.duration)"))
    f.place(x-250,y-95); f.settle(3); f.rec(); f.rects.update(block=[0,bk],handle=[0,h],pps=pps); f.mark('timeline','#ai-video-timeline')
    A=29.0;T=lambda t:round((t-A)*30)
    f.move(x,y,T(30.15)-f.n); f.frame(4); p.mouse.down(); f.press=1; f.hold=1; f.frame(3)
    # slow into the landing: overshoot is avoided, the cut settles on the frame after impact
    n=T(31.7)-f.n; x0=x; x1=x-2.4*pps
    for i in range(1,n+1):
        q=i/n; q=1-(1-q)**2.6 if q<1 else 1; q=q if q<.985 else 1; k=q*72; k=min(good,key=lambda g:abs(g-k)); f.x=x0-k/30*pps; p.mouse.move(f.x,y); f.frame()
    f.x=x1; p.mouse.move(x1,y); p.mouse.up(); f.hold=None; print('release',f.n/30+A); f.frame(1)
    d=f.ev("__S.sessions[7].document.shots.map(s=>s.duration)"); print(d); 
    for _ in range(30): f.frame()
    print('ver',f.ev('window.__player.ver'),f.ev('window.__player.t'),p.locator('button[aria-label="Video: Near miss"]').bounding_box()); f.mark('block2','button[aria-label="Video: Near miss"]'); f.cut('g')
f.done()
