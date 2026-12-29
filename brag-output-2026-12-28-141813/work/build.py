# Writes the plain, editable Hyperframes files. Re-run only to regenerate; the output HTML can be edited directly.
import os,json
C='composition/'
FONT="".join("@font-face{font-family:'Film Inter';src:url('assets/fonts/inter-latin-%d-normal.woff2') format('woff2');font-weight:%d}"%(w,w) for w in (400,500,600,700))
BASE=FONT+"""
#root{position:absolute;inset:0;overflow:hidden;background:#0a0c10;font-family:'Film Inter',sans-serif;color:#fff;-webkit-font-smoothing:antialiased}
.cam{position:absolute;left:0;top:0;width:1920px;height:1080px;transform-origin:0 0}
.cam video,.cam .plate{position:absolute;left:0;top:0;width:1920px;height:1080px;object-fit:fill}
.scrim{position:absolute;left:0;right:0;bottom:0;height:400px;background:linear-gradient(to top,#07090d 0%,#07090df5 34%,#07090dbb 62%,#07090d00 100%)}
.cap{position:absolute;left:104px;bottom:92px;margin:0;font-weight:600;font-size:82px;line-height:1;letter-spacing:-.036em;white-space:nowrap}
.cap span{display:inline-block;margin-right:.24em}
.sub{position:absolute;left:108px;bottom:48px;margin:0;font-weight:500;font-size:32px;line-height:1;color:#c3cad8;letter-spacing:-.01em}
.br{color:#6fd3ff}.mint{color:#5ff0b4}
"""
HELP="""
    // Camera: put UI point (u,v), in the app's 1440x810 space, at (ax,ay) on screen at scale s.
    const pose=(u,v,s,ax=960,ay=540)=>{const k=1920/1440;let x=ax-u*k*s,y=ay-v*k*s;if(s>=1){x=Math.min(0,Math.max(1920-1920*s,x));y=Math.min(0,Math.max(1080-1080*s,y));}return{x,y,scale:s}};
    const free=(u,v,s,ax,ay)=>{const k=1920/1440;return{x:ax-u*k*s,y:ay-v*k*s,scale:s}};
    // Titles: words resolve in place, then hold still. Exits are shorter than entrances.
    const words=(tl,sel,at,step=.07)=>tl.fromTo(sel+' span',{opacity:0,filter:'blur(9px)'},{opacity:1,filter:'blur(0px)',duration:.2,stagger:step,ease:'power2.out'},at);
    const out=(tl,sel,at)=>tl.to(sel,{opacity:0,filter:'blur(8px)',duration:.16,ease:'power2.in'},at);
"""
def cap(id,text,cls=''):
    return f'<p id="{id}" class="cap {cls}">'+"".join('<span class="%s">%s</span>'%(w[1:].split('|')[0],w.split('|')[1]) if w.startswith('@') else f'<span>{w}</span>' for w in text.split(' '))+'</p>'
def vid(id,src,st,dur,ms=0,style='',cls='clip'):
    return f'<video id="{id}" class="{cls}" src="assets/video/{src}" data-start="{st:g}" data-duration="{dur:g}" data-media-start="{ms:g}" data-track-index="1" data-hf-media-start-basis="local" muted playsinline'+(f' style="{style}"' if style else '')+'></video>'
def rect(x,y,w,h): k=1920/1440; return f'left:{x*k:.2f}px;top:{y*k:.2f}px;width:{w*k:.2f}px;height:{h*k:.2f}px'
def scene(id,css,body,js):
    open(C+f'compositions/{id}.html','w').write(f'''<template>
  <style>{BASE}{css}
  </style>
  <div id="root" data-composition-id="{id}" data-width="1920" data-height="1080">
{body}
  </div>
  <script src="assets/gsap.min.js"></script>
  <script>
  (() => {{{HELP}
    const tl=gsap.timeline({{paused:true}});
{js}
    window.__timelines=window.__timelines||{{}};window.__timelines["{id}"]=tl;
  }})();
  </script>
</template>
''')
F=lambda n:n/30
# 1 Hook ------------------------------------------------------------------
st=(311.34,149.3,800.7,450.4)
scene('hook','''
#root{background:transparent}
#hook-win{position:absolute;inset:0;border-radius:10px;overflow:hidden}
#hook-frame{position:absolute;inset:0;border-radius:10px;border:1.5px solid #2b3340;opacity:0}
#hook-live{position:absolute;overflow:hidden}
#hook-live video{width:100%;height:100%}
#hook-edge{position:absolute;top:0;bottom:0;width:5px;background:#5ff0b4;opacity:0}
#hook-title{position:absolute;left:104px;top:372px}
#hook-lock{display:flex;align-items:center;gap:20px;margin-bottom:44px}
#hook-lock img:first-child{height:60px}#hook-lock img:last-child{height:58px;margin-top:9px;filter:brightness(0) invert(1)}
#hook-name{margin:0;font-weight:600;font-size:136px;line-height:.98;letter-spacing:-.045em}
#hook-name span{display:block}
''',f'''    <div id="hook-cam" class="cam">
      <div id="hook-win">{vid('hook-ui','s1.mp4',1.1,2.3)}
        <div id="hook-live" style="{rect(*st)}">{vid('hook-clean','clean.mp4',0,2.4,176/30,'','clip')}</div>
        <div id="hook-edgebox" style="position:absolute;{rect(*st)}"><div id="hook-edge"></div></div>
      </div><div id="hook-frame"></div>
    </div>
    <div id="hook-title"><div id="hook-lock"><img src="assets/img/clippster-icon.svg" alt=""><img src="assets/img/clippster-wordmark.svg" alt="Clippster"></div>
      <h1 id="hook-name"><span>Overlay</span><span>Creator</span></h1></div>''',f'''
    const cx={st[0]+st[2]/2:.2f},cy={st[1]+st[3]/2:.2f};
    tl.fromTo('#hook-cam',free(cx,cy,1.862,960,540),{{...free(cx,cy,1.799,960,540),duration:1.05,ease:'power1.out'}},0);
    tl.to('#hook-cam',{{...free(0,0,.76,716,130),duration:.95,ease:'power3.inOut'}},1.05);
    tl.to('#hook-frame',{{opacity:1,duration:.3}},1.5);
    // The finished frame peels back: feeds leave behind the mint border, the same artwork stays editable underneath.
    tl.fromTo('#hook-live',{{clipPath:'inset(0% 0% 0% 0%)'}},{{clipPath:'inset(0% 0% 0% 100%)',duration:.78,ease:'power2.inOut'}},1.42);
    tl.fromTo('#hook-edge',{{x:-6}},{{x:{st[2]*4/3:.1f},duration:.78,ease:'power2.inOut'}},1.42);
    tl.to('#hook-edge',{{opacity:1,duration:.08}},1.42);tl.to('#hook-edge',{{opacity:0,duration:.1}},2.12);
    tl.fromTo('#hook-lock',{{opacity:0,filter:'blur(8px)'}},{{opacity:1,filter:'blur(0px)',duration:.24}},1.62);
    tl.fromTo('#hook-name span',{{opacity:0,filter:'blur(12px)'}},{{opacity:1,filter:'blur(0px)',duration:.24,stagger:.09}},1.7);
    tl.to('#hook-title',{{x:-1100,filter:'blur(14px)',duration:.34,ease:'power3.in'}},2.8);
    tl.to('#hook-cam',{{x:-900,filter:'blur(16px)',duration:.34,ease:'power3.in'}},2.8);''')
# 2 Pick ------------------------------------------------------------------
scene('pick','',f'''    <div id="pick-cam" class="cam">{vid('pick-ui','s2.mp4',.1,5)}</div>
    <div id="pick-scrim" class="scrim"></div>
    {cap('pick-a','Start from scratch,')}{cap('pick-b','describe it to @br|AI,')}{cap('pick-c','or choose from @br|25 design kits')}{cap('pick-d','@br|5 of them animated')}''','''
    const c=(p,at,d,e='power2.inOut')=>tl.to('#pick-cam',{...p,duration:d,ease:e},at);
    tl.fromTo('#pick-cam',{...pose(900,300,1.12),x:760,filter:'blur(16px)'},{...pose(900,250,1.12),filter:'blur(0px)',duration:.42,ease:'expo.out'},0);
    c(pose(735,400,1.62),.52,.5);
    c(pose(720,360,1.36,960,470),1.28,.42);
    c(pose(720,400,1.08),2.5,.45);
    c(pose(560,410,1.16),3.75,.45);
    c(pose(289,440,2.05,960,560),4.32,.6,'power2.inOut');
    tl.fromTo('#pick-scrim',{opacity:0},{opacity:1,duration:.3},1.3);
    words(tl,'#pick-a',1.36);out(tl,'#pick-a',2.02);
    words(tl,'#pick-b',2.14);out(tl,'#pick-b',2.76);
    words(tl,'#pick-c',2.9,.06);out(tl,'#pick-c',4.06);
    words(tl,'#pick-d',4.18,.05);
    tl.to('#pick-cam',{filter:'blur(10px)',duration:.12},4.98);''')
# 3 Make ------------------------------------------------------------------
t=[0,F(50),F(50+19),F(50+19+25),F(50+19+25+32),5.0]
scene('make','',f'''    <div id="make-cam" class="cam">{vid('make-a','s3a.mp4',0,F(50),F(6))}{vid('make-b','s3b.mp4',t[1],F(19))}{vid('make-c','s3c.mp4',t[2],F(25))}{vid('make-d','s3d.mp4',t[3],F(32))}{vid('make-e','s3e.mp4',t[4],F(24)+.1,F(2))}</div>
    <div id="make-scrim" class="scrim"></div>
    {cap('make-t1','Resize the layers')}{cap('make-t2','Change the colors')}{cap('make-t3','Save your own kit')}''',f'''
    const set=(p,at)=>tl.set('#make-cam',p,at), c=(p,at,d,e='power2.inOut')=>tl.to('#make-cam',{{...p,duration:d,ease:e}},at);
    tl.fromTo('#make-cam',{{...pose(711,300,2.1,960,470),filter:'blur(10px)'}},{{...pose(745,268,1.72,960,440),filter:'blur(0px)',duration:.5,ease:'expo.out'}},0);
    // accent: start on the swatches with the artwork in frame, border: same framing so the frames thicken in place
    set(pose(900,330,1.42,960,500),{t[1]:.4f});c(pose(880,345,1.36,960,500),{t[1]:.4f},.63,'power1.out');
    set(pose(900,390,1.42,960,470),{t[2]:.4f});c(pose(820,385,1.36,960,470),{t[2]:.4f},.83,'power1.out');
    set(pose(900,250,1.24),{t[3]:.4f});c(pose(720,390,1.3,960,352),{t[3]+.3:.4f},.45);
    set(pose(330,470,1.4,760,470),{t[4]:.4f});c(pose(320,470,1.5,760,470),{t[4]:.4f},.8,'power1.out');
    tl.fromTo('#make-scrim',{{opacity:0}},{{opacity:1,duration:.3}},.3);
    words(tl,'#make-t1',.36);out(tl,'#make-t1',{t[1]-.17:.3f});
    words(tl,'#make-t2',{t[1]:.3f},.05);out(tl,'#make-t2',{t[3]-.17:.3f});
    words(tl,'#make-t3',{t[3]:.3f},.05);''')
# 4 AI --------------------------------------------------------------------
scene('ai','''
#ai-big{bottom:138px;font-size:88px}
#ai-big2{bottom:140px;font-size:78px}
#ai-l2{position:absolute;left:108px;bottom:76px;margin:0;font-size:44px;font-weight:500;color:#dfe4ee;letter-spacing:-.02em}
''',f'''    <div id="ai-cam" class="cam">{vid('ai-ui','s4.mp4',0,6.1,F(2))}</div>
    <div id="ai-scrim" class="scrim"></div>
    {cap('ai-big','Ask @br|AI for changes')}{cap('ai-big2','AI generation and revisions use @mint|no @mint|credits')}
    <p id="ai-l2">Included in the Creator subscription.</p>''','''
    const c=(p,at,d,e='power2.inOut')=>tl.to('#ai-cam',{...p,duration:d,ease:e},at);
    tl.fromTo('#ai-cam',pose(960,170,1.55,960,420),{...pose(880,230,1.3,960,440),duration:.45,ease:'power2.out'},0);
    // Creator plan / Included · No credits stays in frame while the request is typed
    c(pose(221,140,2.15,900,300),.36,.42);
    c(pose(300,650,1.75,760,470),1.42,.5);
    c(pose(300,470,1.78,760,500),2.62,.55);
    c(pose(470,470,1.42,860,500),3.85,.45);
    c(pose(650,330,1.5,960,440),4.35,.75);
    tl.fromTo('#ai-scrim',{opacity:0},{opacity:1,duration:.3},.2);
    words(tl,'#ai-big',.3);out(tl,'#ai-big',1.38);tl.to('#ai-scrim',{opacity:0,duration:.2},1.38);
    tl.to('#ai-scrim',{opacity:1,duration:.3},4.2);
    words(tl,'#ai-big2',4.25,.045);
    tl.fromTo('#ai-l2',{opacity:0},{opacity:1,duration:.2},4.3);''')
# 5 Record ----------------------------------------------------------------
E=(311.34,161.8,800.7,450.4);S5=(296,197.7,848,477)
scene('record','''
#root{background:transparent}
#rec-play{position:absolute;inset:0;overflow:hidden}#rec-play video{position:absolute;inset:0;width:1920px;height:1080px}
#rec-play .scrim{height:300px}
''',f'''    <div id="rec-cam" class="cam">{vid('rec-ui','s5.mp4',0,F(163))}</div>
    <div id="rec-scrim" class="scrim"></div>
    {cap('rec-a','Open it in @br|Recording @br|Studio')}{cap('rec-b','Camera + screen + overlay')}
    <div id="rec-play">{vid('rec-clean','clean.mp4',F(163),2.75,F(8))}<div class="scrim"></div></div>
    {cap('rec-c','Recorded together')}''',f'''
    const c=(p,at,d,e='power2.inOut')=>tl.to('#rec-cam',{{...p,duration:d,ease:e}},at);
    // The canvas keeps its place on screen while the app changes around it.
    const s0=1.34,A={{x:900,y:410}},ed=pose({E[0]+E[2]/2:.1f}+60,{E[1]+E[3]/2:.1f}-60,s0,A.x,A.y),k=4/3;
    const sx=ed.x+{E[0]}*k*s0,sy=ed.y+{E[1]}*k*s0,sw={E[2]}*k*s0,s1=sw/({S5[2]}*k);
    tl.fromTo('#rec-cam',pose(650,330,1.5,960,440),{{...ed,duration:.42,ease:'power2.inOut'}},0);
    tl.set('#rec-cam',{{x:Math.min(0,sx-{S5[0]}*k*s1),y:Math.min(0,sy-{S5[1]}*k*s1),scale:s1}},{F(13):.4f});
    c(pose(560,330,1.3,960,470),{F(16):.4f},.55);
    c(pose(930,330,1.3,960,470),1.55,.55);
    c(pose(1100,330,1.52,1130,480),2.2,.4);
    c(pose(930,800,1.3,960,1000),2.95,.6);
    c(pose(720,436.2,{1440/848:.4f},960,540),4.35,1.02,'power3.inOut');
    tl.fromTo('#rec-scrim',{{opacity:0}},{{opacity:1,duration:.3}},.1);
    words(tl,'#rec-a',.18,.06);out(tl,'#rec-a',1.6);
    words(tl,'#rec-b',2.0,.07);out(tl,'#rec-b',3.2);tl.to('#rec-scrim',{{opacity:0,duration:.25}},3.15);
    tl.fromTo('#rec-play .scrim',{{opacity:0}},{{opacity:1,duration:.3}},{F(163):.3f});
    words(tl,'#rec-c',5.6);out(tl,'#rec-c',7.62);tl.to('#rec-play .scrim',{{opacity:0,duration:.2}},7.62);
    // Carry the finished frame into its saved project tile.
    tl.fromTo('#rec-play',{{x:0,y:0,scale:1}},{{x:{254*4/3*1.25-0:.1f},y:{195*4/3*1.25-0:.1f},scale:{220*4/3*1.25/1920:.4f},transformOrigin:'0 0',borderRadius:'60px',duration:.42,ease:'power3.inOut'}},7.72);
    tl.to('#rec-cam',{{opacity:0,duration:.01}},7.7);''')
# 6 OBS -------------------------------------------------------------------
jt=open('/home/nova/Videos/Silk/OBS Scene Collection.json').read().split('\n')[:19]
O=(727/2,57/2,1429/2,804/2)
cur='<svg id="obs-cur" width="50" height="62" viewBox="0 0 24 30"><path d="M3 2 L3 23.5 L8.3 18.6 L11.9 27 L15.8 25.3 L12.2 17.1 L19.6 17.1 Z" fill="#fff" stroke="#0a0c10" stroke-width="1.7" stroke-linejoin="round"/></svg>'
plate=lambda i,s,d:f'<img id="obs-p{i}" class="plate clip" src="assets/img/obs-{i}.jpg" alt="" data-start="{s:g}" data-duration="{d:g}" data-track-index="2">'
scene('obs',f'''
#root{{background:transparent}}
#obs-app{{position:absolute;inset:0;background:#0a0c10}}
#obs-zip{{position:absolute;inset:0;background:#0a0c10;overflow:hidden}}
#zip-head{{position:absolute;left:104px;top:112px;display:flex;align-items:baseline;gap:34px;margin:0}}
#zip-name{{font-weight:600;font-size:104px;letter-spacing:-.04em;line-height:1}}
#zip-count{{font-weight:500;font-size:46px;letter-spacing:-.02em;color:#c9d0dd}}
.file{{position:absolute;top:318px;width:548px;height:560px}}
.file .pic{{position:absolute;left:0;top:0;width:548px;height:420px;overflow:hidden;background:repeating-conic-gradient(#1d212a 0 25%,#262c37 0 50%) 0/32px 32px}}
.file video,.file img{{position:absolute;left:-100px;top:0;width:747px;height:420px}}
.file p{{position:absolute;left:0;top:448px;margin:0;font-weight:500;font-size:34px;letter-spacing:-.015em;white-space:nowrap}}
.file pre{{position:absolute;inset:0;margin:0;padding:22px 26px;background:#11161f;font:400 22px/1.42 'Film Mono',monospace;color:#b9c6dc;overflow:hidden}}
@font-face{{font-family:'Film Mono';src:url('assets/fonts/inconsolata-latin-400-normal.woff2') format('woff2')}}
#obs-screen{{position:absolute;{rect(*O)};overflow:hidden;background:#000}}#obs-screen video{{position:absolute;inset:0;width:100%;height:100%}}
#obs-start-w,#obs-live-w{{position:absolute;inset:0}}
#obs-curbox{{position:absolute;left:0;top:0;width:1px;height:1px}}#obs-cur{{position:absolute;left:-6px;top:-4px;transform-origin:6px 4px;filter:drop-shadow(0 4px 8px #0009)}}
#exp-note{{bottom:52px}}
''',f'''    <div id="obs-app"><div id="exp-cam" class="cam">{vid('exp-ui','s6.mp4',0,2.75)}</div>
    <div id="exp-scrim" class="scrim"></div>{cap('exp-a','Export the whole pack')}<p id="exp-note" class="sub">Export time shortened</p></div>
    <div id="obs-zip">
      <h2 id="zip-head"><span id="zip-name">Silk.zip</span><span id="zip-count">9 WebMs + 9 PNGs</span></h2>
      <div class="file" id="f1" style="left:104px"><div class="pic">{vid('zip-webm','zip-split-view.webm',2.68,1.6)}</div><p>05-Split view.webm</p></div>
      <div class="file" id="f2" style="left:686px"><div class="pic"><img src="assets/img/zip-split-view.png" alt=""></div><p>05-Split view.png</p></div>
      <div class="file" id="f3" style="left:1268px"><div class="pic"><pre id="zip-json" data-layout-ignore>{chr(10).join(l.replace('<','&lt;') for l in jt)}</pre></div><p>OBS Scene Collection.json</p></div>
    </div>
    <div id="obs-obs" style="position:absolute;inset:0;overflow:hidden;background:#0a0c10"><div id="obs-cam" class="cam">
      {plate('q0',4.1,.32)}{plate('q1',4.42,.4)}{plate('q3a',4.82,.4)}{plate('q3',5.22,.14)}{plate('q0',5.36,.14).replace('obs-pq0','obs-pq0b')}{plate('q4',5.5,.26)}{plate('q5',5.76,.84)}{plate('q6',6.6,1.8)}
      <div id="obs-screen"><div id="obs-start-w">{vid('obs-start','obs_start.mp4',5.76,1.2)}</div><div id="obs-live-w">{vid('obs-live','obs_live.mp4',6.6,1.8)}</div></div>
      <div id="obs-curbox">{cur}</div></div>
      <div id="obs-scrim" class="scrim"></div>
      {cap('obs-a','Import the scene collection')}{cap('obs-b','Animations loop automatically')}<p id="obs-note" class="sub">Camera and chat: your own sources</p></div>''',f'''
    const c=(id,p,at,d,e='power2.inOut')=>tl.to(id,{{...p,duration:d,ease:e}},at);
    gsap.set('#obs-zip,#obs-obs,#obs-screen',{{autoAlpha:0}});
    // saved project -> reopen -> export
    tl.fromTo('#obs-app',{{opacity:0}},{{opacity:1,duration:.16,ease:'none'}},.02);
    tl.fromTo('#exp-cam',pose(0,0,1.25,0,0),{{...pose(420,240,1.42,900,430),duration:.45,ease:'power2.out'}},.02);
    c('#exp-cam',pose(900,240,1.24,960,440),.47,.5);
    c('#exp-cam',pose(720,350,1.72,960,440),1.2,.5);
    tl.fromTo('#exp-scrim',{{opacity:0}},{{opacity:1,duration:.3}},.9);
    words(tl,'#exp-a',1.05,.06);tl.fromTo('#exp-note',{{opacity:0}},{{opacity:1,duration:.2}},1.7);
    // the archive opens
    tl.set('#obs-zip',{{autoAlpha:1}},2.7);
    tl.fromTo('#obs-zip',{{clipPath:'inset(50% 0% 50% 0%)'}},{{clipPath:'inset(0% 0% 0% 0%)',duration:.36,ease:'power3.inOut'}},2.66);
    tl.fromTo('#zip-name',{{y:270,scale:1.5,transformOrigin:'0 50%'}},{{y:0,scale:1,duration:.5,ease:'power3.inOut'}},2.84);
    tl.fromTo('.file .pic',{{clipPath:'inset(0% 0% 100% 0%)',y:-26}},{{clipPath:'inset(0% 0% 0% 0%)',y:0,duration:.44,stagger:.08,ease:'power3.out'}},3.08);
    tl.fromTo('.file p',{{opacity:0}},{{opacity:1,duration:.15,stagger:.05}},3.16);
    tl.fromTo('#zip-count',{{opacity:0,filter:'blur(6px)'}},{{opacity:1,filter:'blur(0px)',duration:.2}},3.02);
    // the scene collection file carries us into OBS
    tl.to('#f1,#f2,#zip-head',{{opacity:0,filter:'blur(8px)',duration:.2,ease:'power2.in'}},4.08);
    tl.to('#f3',{{scale:3.6,x:-900,y:-160,transformOrigin:'50% 40%',opacity:0,filter:'blur(12px)',duration:.32,ease:'power3.in'}},4.0);
    tl.set('#obs-obs',{{autoAlpha:1}},4.2);
    tl.fromTo('#obs-cam',{{...pose(330,150,1.5,760,430),filter:'blur(10px)'}},{{...pose(330,150,1.72,760,430),filter:'blur(0px)',duration:.3,ease:'power3.out'}},4.2);
    c('#obs-cam',pose(720,577,1.32,960,690),4.72,.34);
    c('#obs-cam',pose(330,200,1.6,760,430),5.36,.3);
    c('#obs-cam',pose(0,0,1.22,0,0),5.68,.4);
    c('#obs-cam',pose({O[0]+O[2]/2:.2f},{O[1]+O[3]/2:.2f},{1440/O[2]:.4f},960,540),6.86,1.0,'power3.inOut');
    const u=4/3,at=(x,y)=>({{x:x*u,y:y*u}}),m=(p,s,d)=>tl.to('#obs-curbox',{{...p,duration:d,ease:'power2.inOut'}},s),press=s=>tl.to('#obs-cur',{{scale:.84,duration:.05,yoyo:true,repeat:1}},s);
    gsap.set('#obs-curbox',at(420,200));
    m(at(280,14),4.2,.2);press(4.4);m(at(280,154),4.48,.24);press(4.74);m(at(906,577),4.92,.32);press(5.3);m(at(280,14),5.36,.13);m(at(280,247),5.5,.16);press(5.66);m(at(70,532),5.86,.6);press(6.52);m(at(150,600),6.8,.4);
    tl.set('#obs-screen',{{autoAlpha:1}},5.76);
    tl.fromTo('#obs-start-w',{{opacity:0}},{{opacity:1,duration:.1}},5.76);
    tl.fromTo('#obs-live-w',{{opacity:0}},{{opacity:1,duration:.3,ease:'none'}},6.6);   // the collection's own 300 ms Fade
    tl.fromTo('#obs-scrim',{{opacity:0}},{{opacity:1,duration:.25}},4.3);
    words(tl,'#obs-a',4.32,.05);out(tl,'#obs-a',5.56);tl.to('#obs-scrim',{{opacity:0,duration:.2}},5.6);tl.to('#obs-scrim',{{opacity:1,duration:.25}},6.62);
    words(tl,'#obs-b',6.66,.05);out(tl,'#obs-b',7.7);
    tl.fromTo('#obs-note',{{opacity:0}},{{opacity:1,duration:.15}},6.62);tl.to('#obs-note',{{opacity:0,duration:.15}},7.7);tl.to('#obs-scrim',{{opacity:0,duration:.2}},7.84);
    tl.to('#obs-curbox',{{opacity:0,duration:.2}},7.0);''')
# 7 End -------------------------------------------------------------------
scene('end','''
#root{background:transparent}
#end-bg{position:absolute;inset:0;background:#0a0c10}#end-bg video{position:absolute;inset:0;width:1920px;height:1080px}
#end-shade{position:absolute;inset:0;background:radial-gradient(ellipse 62% 56% at 50% 50%,#060a18d9 0%,#060a18a6 62%,#060a1833 100%)}
#end-svg{position:absolute;inset:0;width:1920px;height:1080px}
#end-lock{position:absolute;left:0;right:0;top:246px;display:flex;justify-content:center;align-items:center;gap:20px}
#end-lock img:first-child{height:66px}#end-lock img:last-child{height:64px;margin-top:10px;filter:brightness(0) invert(1)}
#end-name{position:absolute;left:0;right:0;top:372px;margin:0;text-align:center;font-weight:600;font-size:158px;line-height:1;letter-spacing:-.05em}
#end-name span{display:inline-block;margin:0 .11em}
.end-l{position:absolute;left:0;right:0;margin:0;text-align:center;font-weight:600;font-size:62px;line-height:1.1;letter-spacing:-.03em}
.end-l span{display:inline-block;margin:0 .12em}
#end-l1{top:598px}#end-l2{top:692px;color:#5ff0b4}
''',f'''    <div id="end-bg">{vid('end-wave','bg.mp4',0,5.2)}<div id="end-shade"></div></div>
    <svg id="end-svg" viewBox="0 0 1920 1080" fill="none"><rect id="end-r" x="98" y="167" width="1152" height="648" stroke="#5ff0b4" stroke-width="12"/><rect id="end-s" x="98" y="167" width="1152" height="648" stroke="#fff" stroke-width="4" pathLength="1000" stroke-dasharray="116 384" stroke-dashoffset="0"/></svg>
    <div id="end-lock"><img src="assets/img/clippster-icon.svg" alt=""><img src="assets/img/clippster-wordmark.svg" alt="Clippster"></div>
    <h1 id="end-name"><span>Overlay</span><span>Creator</span></h1>
    <p id="end-l1" class="end-l"><span>Included</span><span>in</span><span>the</span><span>Creator</span><span>subscription</span></p>
    <p id="end-l2" class="end-l"><span>AI</span><span>generation</span><span>and</span><span>revisions</span><span>use</span><span>no</span><span>credits</span></p>''','''
    // The webcam border from the live layout lets go of the footage and becomes the lockup frame.
    tl.fromTo('#end-bg',{opacity:0},{opacity:1,duration:.3,ease:'power1.inOut'},.02);
    tl.fromTo('#end-svg rect',{attr:{x:98,y:167,width:1152,height:648}},{attr:{x:200,y:176,width:1520,height:660},duration:.62,ease:'power3.inOut'},.02);
    tl.fromTo('#end-r',{attr:{'stroke-width':12}},{attr:{'stroke-width':8},duration:.62},.02);
    tl.fromTo('#end-s',{strokeDashoffset:40},{strokeDashoffset:-480,duration:5.2,ease:'none'},0);
    tl.fromTo('#end-lock',{opacity:0,filter:'blur(8px)'},{opacity:1,filter:'blur(0px)',duration:.25},.3);
    tl.fromTo('#end-name span',{opacity:0,filter:'blur(12px)'},{opacity:1,filter:'blur(0px)',duration:.25,stagger:.07},.38);
    tl.fromTo('#end-l1 span',{opacity:0,filter:'blur(7px)'},{opacity:1,filter:'blur(0px)',duration:.2,stagger:.04},.56);
    tl.fromTo('#end-l2 span',{opacity:0,filter:'blur(7px)'},{opacity:1,filter:'blur(0px)',duration:.2,stagger:.03},.72);''')
# root --------------------------------------------------------------------
hosts=[('hook',0,3.16,2),('pick',2.98,5.06,1),('make',8,5,2),('ai',13,6,1),('record',19,8.16,3),('obs',26.94,8.36,2),('end',34.9,5.1,4)]
A=json.load(open('audio_clips.json')) if os.path.exists('audio_clips.json') else []
au="".join(f'\n      <audio id="{a["id"]}" class="clip" src="assets/audio/{a["src"]}" data-start="{a["t"]:g}" data-duration="{a["d"]:g}" data-track-index="{a["tr"]}" data-volume="{a["v"]:g}"></audio>' for a in A)
hs="".join(f'\n      <div id="{i}" class="clip" data-composition-id="{i}" data-composition-src="compositions/{i}.html" data-start="{s:g}" data-duration="{d:g}" data-track-index="{1+n%2}" data-track-kind="graphics" data-width="1920" data-height="1080" style="z-index:{z}"></div>' for n,(i,s,d,z) in enumerate(hosts))
open(C+'index.html','w').write(f'''<!doctype html>
<html lang="en">
  <head><meta charset="utf-8"><title>Clippster Overlay Creator</title>
    <script src="assets/gsap.min.js"></script>
    <style>html,body{{margin:0;background:#0a0c10}}#main{{position:relative;width:1920px;height:1080px;overflow:hidden;background:#0a0c10}}</style></head>
  <body>
    <!-- LOOK: near-black app canvas #0a0c10, white Inter 600, app cyan for the product, Silk mint #5ff0b4 for the design; the border is the only recurring graphic. -->
    <div id="main" data-composition-id="main" data-start="0" data-duration="40" data-width="1920" data-height="1080">{hs}{au}
    </div>
    <script>window.__timelines=window.__timelines||{{}};window.__timelines["main"]=gsap.timeline({{paused:true}});</script>
  </body>
</html>
''')
