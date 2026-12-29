import math, subprocess, json, os, sys, time
from playwright.sync_api import sync_playwright
W,H,DPR,FPS=1440,900,2,30
ease=lambda p: 4*p*p*p if p<.5 else 1-(-2*p+2)**3/2
class Film:
    def __init__(s,name,to='/ai-video',db=None,t0='2026-12-28T17:26:00',live=False,feeds=False):
        s.name=name; s.pw=sync_playwright().start()
        s.b=s.pw.chromium.launch(args=['--autoplay-policy=no-user-gesture-required','--force-color-profile=srgb','--hide-scrollbars'])
        s.ctx=s.b.new_context(viewport={'width':W,'height':H},device_scale_factor=DPR,color_scheme='dark',timezone_id='America/Los_Angeles')
        s.p=s.ctx.new_page(); s.p.on('pageerror',lambda e:print('PAGEERR',str(e)[:300])); s.p.on('console',lambda m: print('CON',m.text[:240]) if m.type=='error' and '404' not in m.text else None)
        s.p.clock.install(time=t0)
        s.p.add_init_script('''if(!%s){const q=new Map();let id=0;window.requestAnimationFrame=f=>(q.set(++id,f),id);window.cancelAnimationFrame=i=>q.delete(i);
          window.__raf=()=>{const n=performance.now(),l=[...q.entries()];q.clear();for(const[,f]of l)f(n)}}else window.__raf=()=>{}''' % ('true' if live else 'false'))
        if db is not None: s.p.add_init_script("localStorage.setItem('film_state',%s)"%json.dumps(json.dumps(db)))
        s.p.goto('http://localhost:1420/film2.html'+('?to='+__import__('urllib.parse').parse.quote(to)))
        for _ in range(200):
            s.p.clock.run_for(50); s.p.evaluate('window.__raf&&window.__raf()'); time.sleep(.03)
            if s.p.evaluate('!!window.__ready'): break
        else: raise SystemExit('not ready '+str(s.p.evaluate('window.__errors')))
        if not live: s.p.clock.pause_at(s.p.evaluate('Date.now()')/1000+3)
        s.n=0; s.t=0.; s.x=s.y=-60.; s.press=0; s.ring=0; s.show=0; s.ff=None; s.log=[]; s.feeds=feeds; s.feed0=0; s.hold=None; s.rects={}
        s.settle(20)
    def ev(s,js,a=None): return s.p.evaluate(js,a)
    def settle(s,n=10,ms=33):
        for _ in range(n): s.p.clock.run_for(ms); s.t+=ms; s.ev('async t=>{window.__raf();window.__anim(t);await window.__pending}',s.t); 
    def rec(s):
        s.ff=subprocess.Popen(['ffmpeg','-y','-v','error','-f','image2pipe','-c:v','mjpeg','-framerate','30','-i','-','-vf','scale=out_color_matrix=bt709:out_range=tv,format=yuv420p','-c:v','libx264','-crf','14','-preset','veryfast','-g','15','-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709',f'shots/{s.name}.tmp.mp4'],stdin=subprocess.PIPE)
        s.n=0
    def paintfeeds(s):
        f=(s.feed0+s.n)%300
        s.ev("async f=>{await Promise.all([window.__paintFeed('camera','/feed/cam/'+f+'.jpg'),window.__paintFeed('screen','/feed/scr/'+f+'.jpg')]);}","%04d"%f); time.sleep(.05)
    def frame(s,k=1):
        for _ in range(k):
            if s.feeds: s.paintfeeds()
            ms=[33,33,34][s.n%3]; s.p.clock.run_for(ms); s.t+=ms
            if s.ring==.01: s.rx,s.ry=s.x,s.y
            if s.ring>0: s.ring=min(1,s.ring+.075)
            if s.press and s.hold is None: s.press=max(0,s.press-.2)
            s.ev('async a=>{window.__raf();window.__anim(a[0]);window.__cursor(...a.slice(1));await window.__pending}',[s.t,s.x,s.y,s.press,s.ring,s.show,getattr(s,'rx',0)-s.x,getattr(s,'ry',0)-s.y])
            if s.ff: s.ff.stdin.write(s.p.screenshot(type='jpeg',quality=94)); s.log.append([round(s.x,1),round(s.y,1)])
            s.n+=1
    def rect(s,sel,text=None,i=0):
        l=s.p.locator(sel) if text is None else s.p.locator(sel).filter(has_text=text)
        return l.nth(i).bounding_box()
    def mark(s,k,sel): s.rects[k]=[s.n,s.p.locator(sel).first.bounding_box()]
    def move(s,x,y,f,fn=None,arc=.06):
        x0,y0=s.x,s.y
        if s.show==0: s.show=1; 
        dx,dy=x-x0,y-y0
        for i in range(1,f+1):
            q=ease(i/f); b=math.sin(math.pi*q)*arc
            s.x=x0+dx*q-dy*b; s.y=y0+dy*q+dx*b; s.p.mouse.move(s.x,s.y)
            if fn: fn(i)
            s.frame()
    def place(s,x,y): s.x,s.y,s.show=x,y,1; s.p.mouse.move(x,y)
    def to(s,b,f,ax=.5,ay=.5): s.move(b['x']+b['width']*ax,b['y']+b['height']*ay,f)
    def click(s,after=0): s.clicks=getattr(s,'clicks',[])+[s.n]; s.p.mouse.down(); s.press=1; s.ring=.01; s.frame(); s.p.mouse.up(); s.frame(max(0,after))
    def type(s,txt,per=1,fr=1):
        for i in range(0,len(txt),per): s.p.keyboard.type(txt[i:i+per]); s.frame(fr)
    def shot(s,f): s.p.screenshot(path=f)
    def db(s): return s.ev('window.__db')
    def wait(s,js,n=200):
        for _ in range(n):
            if s.ev(js): return
            s.settle(1); time.sleep(.01)
        raise SystemExit('timeout '+js+' '+str(s.ev('window.__errors')))
    def cut(s,nm):
        s.ff.stdin.close(); assert s.ff.wait()==0; os.replace(f'shots/{s.name}.tmp.mp4',f'shots/{nm}.mp4'); json.dump({'frames':s.n,'cursor':s.log,'rects':s.rects,'clicks':getattr(s,'clicks',[])},open(f'shots/{nm}.json','w')); print(nm,s.n); s.ff=None; s.log=[]; s.rects={}; s.clicks=[]
    def done(s):
        if s.ff: s.ff.stdin.close(); assert s.ff.wait()==0; os.replace(f'shots/{s.name}.tmp.mp4',f'shots/{s.name}.mp4'); json.dump({'frames':s.n,'cursor':s.log,'rects':s.rects,'clicks':getattr(s,'clicks',[])},open(f'shots/{s.name}.json','w'))
        e=s.ev('window.__errors'); print(s.name,'frames',s.n,'errors',e); s.b.close(); s.pw.stop()
