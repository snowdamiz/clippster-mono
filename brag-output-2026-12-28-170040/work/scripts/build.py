# Writes the plain, editable Hyperframes files. Re-run only to regenerate; the output HTML can be edited directly.
import json
C='composition/'; F=lambda n:n/30
FONT="".join("@font-face{font-family:'Film Inter';src:url('assets/fonts/inter-latin-%d-normal.woff2') format('woff2');font-weight:%d}"%(w,w) for w in (400,500,600,700))+"@font-face{font-family:'Film Timer';src:url('assets/fonts/jetbrains-mono-700.woff2') format('woff2');font-weight:700}"
BASE=FONT+"""
#root{position:absolute;inset:0;overflow:hidden;font-family:'Film Inter',sans-serif;color:#fff;-webkit-font-smoothing:antialiased}
.wipe{position:absolute;inset:0;overflow:hidden;background:#0a0c10}
.cam{position:absolute;left:0;top:0;width:1920px;height:1200px;transform-origin:0 0}
.cam .ui{position:absolute;left:0;top:0;width:1920px;height:1200px}
.full{position:absolute;left:0;top:0;width:1920px;height:1080px}
.cap{position:absolute;margin:0;font-weight:600;font-size:80px;line-height:1.04;letter-spacing:-.036em}
.cap span{display:block}
.sub{position:absolute;margin:0;font-weight:500;font-size:34px;line-height:1.2;color:#c3cad8;letter-spacing:-.01em}
.pill{position:absolute;padding:12px 22px;border-radius:10px;background:#0a0c10e6;font-weight:600;font-size:32px;line-height:1;color:#fff}
.demo{position:absolute;right:40px;bottom:22px;padding:9px 16px;border-radius:8px;background:#0a0c10e0;font-weight:500;font-size:28px;line-height:1.1;color:#b7c0cf}
.am{color:#ffb74d}.cy{color:#6fd3ff}
.tc{font-family:'Film Timer',monospace;font-weight:700;color:#ffb74d;letter-spacing:-.02em}
"""
HELP="""
    // Camera: put UI point (u,v), in the app's 1440x900 space, at (ax,ay) on screen at scale s. pose() also keeps the app covering the frame.
    const k=1920/1440,free=(u,v,s,ax=960,ay=540)=>({x:ax-u*k*s,y:ay-v*k*s,scale:s});
    const pose=(u,v,s,ax,ay)=>{const p=free(u,v,s,ax,ay);p.x=Math.min(0,Math.max(1920-1920*s,p.x));p.y=Math.min(0,Math.max(1080-1200*s,p.y));return p};
    const show=(tl,sel,at,d=.24)=>tl.fromTo(sel,{opacity:0,filter:'blur(8px)'},{opacity:1,filter:'blur(0px)',duration:d,stagger:.07,ease:'power2.out'},at);
    const hide=(tl,sel,at)=>tl.to(sel,{opacity:0,filter:'blur(8px)',duration:.16,ease:'power2.in'},at);
"""
def vid(id,src,st,dur,ms=0,cls='ui',style=''):
    return f'<video id="{id}" class="clip {cls}" src="assets/video/{src}.mp4" data-start="{st:.4f}" data-duration="{dur:.4f}" data-media-start="{ms:.4f}" data-track-index="1" data-hf-media-start-basis="local" muted playsinline'+(f' style="{style}"' if style else '')+'></video>'
def cap(id,lines,x,y,size=80): return f'<p id="{id}" class="cap" style="left:{x}px;top:{y}px;font-size:{size}px">'+''.join(f'<span>{l}</span>' for l in lines)+'</p>'
PV=(360,133.75,840,472.5)
prect=f'left:{PV[0]*4/3:.2f}px;top:{PV[1]*4/3:.2f}px;width:{PV[2]*4/3:.2f}px;height:{PV[3]*4/3:.2f}px'
FULL='free(780,370,1440/840,960,540)'
W=.42 # scrub wipe length
hosts=[]
def scene(id,t0,t1,z,css,body,js,wipe=False):
    hosts.append((id,t0,t1,z))
    w=f"tl.fromTo('#{id}-wipe',{{clipPath:'inset(0% 100% 0% 0%)'}},{{clipPath:'inset(0% 0% 0% 0%)',duration:{W},ease:'power2.inOut'}},0);" if wipe else ''
    open(C+f'compositions/{id}.html','w').write(f'''<template>
  <style>{BASE}{css}
  </style>
  <div id="root" data-composition-id="{id}" data-width="1920" data-height="1080">
  <div id="{id}-wipe" class="wipe">
{body}
  </div>
  </div>
  <script src="assets/gsap.min.js"></script>
  <script>
  (() => {{{HELP}
    const tl=gsap.timeline({{paused:true}}), T=t=>Math.max(0,t-{t0:.4f}-.005); // T(film seconds); 5 ms early so a set always lands on its own frame
    const cam=(p,a,b,e='power2.inOut')=>tl.to('#{id}-cam',{{...p,duration:b-a,ease:e}},T(a));
    {w}
{js}
    window.__timelines=window.__timelines||{{}};window.__timelines["{id}"]=tl;
  }})();
  </script>
</template>
''')
# 1 Finish line ------------------------------------------------------------------------------------------------
scene('open',0,3.24,1,'''
#open-win{position:absolute;inset:0;overflow:hidden;border-radius:12px}
#open-edge{position:absolute;inset:0;border-radius:12px;border:2px solid #2b3340;opacity:0}
#open-lock{position:absolute;left:96px;top:300px;display:flex;align-items:center;gap:18px}
#open-lock img:first-child{height:54px}#open-lock img:last-child{height:52px;margin-top:8px;filter:brightness(0) invert(1)}
''',f'''    <div id="open-cam" class="cam"><div id="open-win">{vid('open-ui','ui-a',0,3.24)}{vid('open-clip','recap-open',0,3.24,0,'',prect+';position:absolute')}</div><div id="open-edge"></div></div>
    <div id="open-lock"><img src="assets/img/clippster-icon.svg" alt=""><img src="assets/img/clippster-wordmark.svg" alt="Clippster"></div>
    {cap('open-name',['AI Video','Editor'],90,480,128)}''',f'''
    const f0={FULL};
    tl.fromTo('#open-cam',{{...f0}},{{...free(780,370,1440/840*1.035,960,540),duration:1.2,ease:'none'}},0);
    cam(free(0,0,.78,650,72),1.2,2.05,'power3.inOut');
    tl.to('#open-edge',{{opacity:1,duration:.3}},1.6);
    show(tl,'#open-lock',1.72);show(tl,'#open-name span',1.8);
    hide(tl,['#open-lock','#open-name'],2.86);''')
# 2 Give it footage ----------------------------------------------------------------------------------------------
scene('footage',2.8,9.24,2,'',f'''    <div id="footage-cam" class="cam"><img class="ui" src="assets/img/plate-b.jpg" alt="">{vid('footage-ui','ui-b',.2,6.1)}</div>
    {cap('footage-a',['Bring your','own footage'],96,430)}{cap('footage-b',['Choose','animated','graphics'],96,400)}''','''
    tl.set('#footage-cam',pose(900,300,1.1,960,500),0);
    cam(pose(1350,62,1.62,1330,300),3.12,3.62);
    cam(free(720,360,1.6,1290,540),3.72,4.14);
    cam(free(720,250,1.62,1290,500),4.5,4.95);
    cam(free(700,470,1.62,960,560),5.18,5.56);
    cam(free(760,500,1.62,960,560),6.35,6.75);
    cam(free(720,719,1.95,1290,610),6.84,7.24);
    show(tl,'#footage-a span',T(3.95));hide(tl,'#footage-a',T(5.1));
    show(tl,'#footage-b span',T(7.1));hide(tl,'#footage-b',T(8.78));''',True)
# 3 Direct the plan ----------------------------------------------------------------------------------------------
HX,HY,HW,HH=980,112,844,475; q=200/HW; slots=[(HX,HY,1)]+[(HX+i*(200+14.66),650,q) for i in range(4)]
tiles=['near','start','sprint','gate','end']; order2=['gate','start','near','sprint','end']
raw={'start':(980,300),'near':(1268,300),'gate':(1556,300)}; rq=268/HW
tj=lambda n,s,extra='':f"tl.{extra}('#p-{n}',{{x:{s[0]:.1f},y:{s[1]:.1f},scale:{s[2]:.4f}"
js=''
for n in tiles:
    s=slots[tiles.index(n)]; r=raw.get(n,raw['gate'])
    js+=f"    tl.set('#p-{n}',{{x:{r[0]},y:{r[1]},scale:{rq:.4f},opacity:0}},0);\n"
for i,n in enumerate(['start','near','gate']): js+=f"    tl.to('#p-{n}',{{opacity:1,duration:.2}},T({9.3+i*.1:.2f}));\n"
for i,n in enumerate(tiles):
    s=slots[i]
    if n in('sprint','end'): js+=f"    tl.set('#p-{n}',{{opacity:1}},T(10.84));\n" if n=='sprint' else f"    tl.fromTo('#p-end',{{x:{s[0]:.1f},y:{s[1]+40:.1f},scale:{s[2]:.4f},opacity:0}},{{y:{s[1]:.1f},opacity:1,duration:.3,ease:'power3.out',immediateRender:false}},T(11.1));\n"
    if n!='end': js+=f"    tl.to('#p-{n}',{{x:{s[0]:.1f},y:{s[1]:.1f},scale:{s[2]:.4f},duration:.5,ease:'power3.inOut'}},T(10.84));\n"
for i,n in enumerate(order2):
    s=slots[i]
    if tiles.index(n)!=i: js+=f"    tl.to('#p-{n}',{{x:{s[0]:.1f},y:{s[1]:.1f},scale:{s[2]:.4f},duration:.62,ease:'power3.inOut'}},T(13.32));\n"
tcs=[('0:00.0','0:00.0'),('0:08.0','0:05.0'),('0:15.0','0:12.0'),('0:21.0','0:20.0'),('0:26.0','0:26.0')]
tch=''.join(f'<div class="tc p-tc" id="p-tc{i}" style="left:{slots[i][0]+ (0 if i else 24):.0f}px;top:{(780 if i else HY+HH-88)}px;font-size:{34 if i else 56}px"><span class="a">{a}</span><span class="b">{b}</span></div>' for i,(a,b) in enumerate(tcs))
scene('plan',8.8,17.0,3,f'''
#plan-right{{position:absolute;left:890px;top:0;width:1030px;height:1080px;background:#0a0c10}}
.p-tile{{position:absolute;left:0;top:0;width:{HW}px;height:{HH}px;transform-origin:0 0;border-radius:14px;overflow:hidden}}
.p-tile img{{width:100%;height:100%;display:block}}
#p-gate{{z-index:5}}#p-near{{z-index:4}}
.p-tc{{position:absolute;z-index:8;opacity:0}}#p-tc0{{padding:6px 14px;background:#0a0c10d9;border-radius:9px}}
.p-tc span{{display:block}}.p-tc .b{{position:absolute;left:0;top:0;opacity:0}}#p-tc0 .b{{left:14px;top:6px}}
#p-play{{position:absolute;left:980px;top:626px;width:844px;height:4px;background:#ffb74d;transform-origin:0 50%}}
''',f'''    <div id="plan-cam" class="cam"><img class="ui" src="assets/img/plate-c.jpg" alt="">{vid('plan-ui','ui-c',.2,8.0)}</div>
    <div id="plan-right">
    </div>
    <div id="plan-strip">{''.join(f'<div class="p-tile" id="p-{n}"><img src="assets/img/t-{n}.jpg" alt=""></div>' for n in tiles)}{tch}<div id="p-play"></div></div>
    {cap('plan-a',['Your raw clips'],978,190,60)}{cap('plan-b',['Talk through the plan'],978,872,64)}{cap('plan-c',['Change the opening'],978,872,64)}{cap('plan-d',['Planning is free'],978,858,64)}
    <p id="plan-e" class="sub" style="left:981px;top:932px;font-size:38px">Credit balance required</p>
    <p id="plan-demo" class="demo">Demo project. AI replies are simulated.</p>''',f'''
    tl.set('#plan-cam',free(0,143,1.72,60,14),0);
{js}
    show(tl,'#plan-a span',T(9.25));hide(tl,'#plan-a',T(10.8));
    tl.fromTo('#p-play',{{scaleX:0}},{{scaleX:1,duration:.55,ease:'power2.inOut'}},T(11.0));
    tl.to('.p-tc',{{opacity:1,duration:.2,stagger:.09}},T(11.05));
    // the plan updates: every start time after the opening rolls to its new value
    [1,2,3].forEach((i)=>{{tl.to('#p-tc'+i+' .a',{{y:-22,opacity:0,duration:.18,ease:'power2.in'}},T(13.42+i*.07));tl.fromTo('#p-tc'+i+' .b',{{y:22,opacity:0}},{{y:0,opacity:1,duration:.22,ease:'power2.out'}},T(13.58+i*.07));}});
    show(tl,'#plan-b span',T(9.5));hide(tl,'#plan-b',T(11.95));show(tl,'#plan-c span',T(12.15));hide(tl,'#plan-c',T(13.95));
    show(tl,'#plan-d span',T(14.15));show(tl,'#plan-e',T(14.3));
    tl.fromTo('#plan-demo',{{opacity:0}},{{opacity:1,duration:.3}},T(9.3));
    // over to the build button
    tl.to(['#plan-right','#plan-strip','#plan-d','#plan-e'],{{x:1000,opacity:0,duration:.5,ease:'power2.in'}},T(15.72));
    cam(free(180,470,2.6,960,470),15.78,16.42);''',True)
# 4 Build ----------------------------------------------------------------------------------------------------------
bx=[176,382.7,672,1002.6,1250.6]; tt=['0:00.0','0:05.0','0:12.0','0:20.0','0:26.0']; chips=''.join(f'<div class="b-chip" id="b-c{i}" style="left:{96+u*1.2:.1f}px"><b class="tc">{t}</b><i></i></div>' for i,(u,t) in enumerate(zip(bx,tt)))
scene('build',17.0,22.0,4,f'''
.b-chip{{position:absolute;top:700px;width:0}}.b-chip b{{position:absolute;left:0;top:0;padding:8px 12px;border-radius:8px 8px 8px 0;background:#ffb74d;color:#1b1206;font-size:30px;line-height:1}}
.b-chip i{{position:absolute;left:0;top:46px;width:4px;height:340px;background:#ffb74d}}
#build-edited{{position:absolute;inset:0;overflow:hidden}}
#build-rawtag{{opacity:0}}
#build-split{{position:absolute;top:0;left:-6px;width:8px;height:1080px;background:#ffb74d;opacity:0}}
''',f'''    <div id="build-cam" class="cam">{vid('build-u1','ui-d',0,.5,0)}{vid('build-u2','ui-d',.5,.5,F(23))}{vid('build-u3','ui-d',1.0,.5,F(40))}{vid('build-u4','ui-d',1.5,1.5,F(66))}
      <div style="position:absolute;{prect}">{vid('build-hook','cut1-hook',2.6,1.14,0,'','position:absolute;left:0;top:0;width:100%;height:100%')}</div></div>
    <div id="build-chips">{chips}</div>
    {vid('build-raw','raw-start',3.7333,1.2667,0,'full')}
    <div id="build-edited">{vid('build-title','cut1-title',3.7333,1.2667,0,'full')}</div><div id="build-split"></div>
    <p id="build-tag" class="pill" style="left:auto;right:64px;top:64px"><span class="am">Time cut</span></p>
    <p id="build-rawtag" class="pill" style="left:64px;bottom:60px">Raw clip</p><p id="build-cuttag" class="pill" style="right:64px;bottom:60px"><span class="am">First cut</span></p>
    <p id="build-demo" class="demo">Demo project. AI replies are simulated.</p>''',f'''
    tl.set('#build-cam',free(180,470,2.6,960,470),0);
    cam(pose(715,205,2.05,960,420),17.1,17.48,'power3.inOut');
    tl.to('#build-cam',{{...pose(715,215,2.12,960,420),duration:.98,ease:'none'}},T(17.5));
    tl.fromTo('#build-tag',{{opacity:0}},{{opacity:1,duration:.1}},T(17.5));tl.to('#build-tag',{{opacity:0,duration:.12}},T(18.75));
    tl.set('#build-cam',free(0,0,.9,96,0),T(18.5));
    // plan timestamps lock onto the edit timeline
    [0,1,2,3,4].forEach(i=>{{tl.fromTo('#b-c'+i,{{y:-760,opacity:0}},{{y:0,opacity:1,duration:.42,ease:'power3.out'}},T(18.62+i*.09));tl.fromTo('#b-c'+i+' i',{{scaleY:0,transformOrigin:'0 0'}},{{scaleY:1,duration:.2,ease:'power2.out'}},T(18.94+i*.09));}});
    tl.to('#build-chips',{{opacity:0,duration:.16}},T(19.6));tl.to('#build-demo',{{opacity:0,duration:.16}},T(19.6));
    cam({FULL},19.62,20.12,'power3.inOut');
    // raw clip to first cut
    tl.fromTo('#build-edited',{{clipPath:'inset(0% 100% 0% 0%)'}},{{clipPath:'inset(0% 0% 0% 0%)',duration:.4,ease:'power2.inOut'}},T(21.2));
    tl.set('#build-split',{{opacity:1}},T(21.2));tl.fromTo('#build-split',{{x:0}},{{x:1930,duration:.4,ease:'power2.inOut'}},T(21.2));
    tl.set('#build-rawtag',{{opacity:1}},T(20.7333));tl.to('#build-rawtag',{{opacity:0,duration:.08}},T(21.28));
    tl.fromTo('#build-cuttag',{{opacity:0}},{{opacity:1,duration:.12}},T(21.44));''')
# 5 Revise ---------------------------------------------------------------------------------------------------------
scene('revise',22.0,29.0,5,f'''
#revise-at{{opacity:0}}
#rev-line{{position:absolute;left:{37*4/3:.1f}px;top:{161*4/3:.1f}px;width:{160*4/3:.1f}px;height:4px;background:#ffb74d;transform-origin:0 50%}}
''',f'''    <div id="revise-cam" class="cam">{vid('revise-ui','ui-e',0,5.5)}<div id="rev-line"></div></div>
    {vid('revise-before','before',5.35,.65,0,'full')}{vid('revise-after','after',6.0,1.0,0,'full')}
    <p id="revise-bt" class="pill" style="left:64px;bottom:60px">Before</p><p id="revise-at" class="pill" style="left:64px;bottom:60px"><span class="am">After</span></p>
    <p id="revise-ct" class="pill" style="right:64px;bottom:60px"><span class="am">First cut</span></p><p id="revise-demo" class="demo">Demo project. AI replies are simulated.</p>''',f'''
    tl.set('#revise-cam',{FULL},0);
    cam(pose(740,400,1.14,960,540),22.02,22.6,'power3.inOut');
    cam(free(0,135,1.7,20,8),23.3,23.88);
    tl.fromTo('#rev-line',{{scaleX:0}},{{scaleX:1,duration:.4,ease:'power2.inOut'}},T(25.12));
    cam(pose(620,330,1.28,960,520),25.62,26.04);
    cam({FULL},26.98,27.36,'power3.inOut');
    tl.fromTo('#revise-demo',{{opacity:0}},{{opacity:1,duration:.3}},T(22.5));tl.to('#revise-demo',{{opacity:0,duration:.15}},T(27.0));
    tl.to('#revise-ct',{{opacity:0,duration:.2}},T(22.34));tl.fromTo('#revise-bt',{{opacity:0}},{{opacity:1,duration:.1}},T(27.35));tl.set('#revise-bt',{{opacity:0}},T(28.0));tl.set('#revise-at',{{opacity:1}},T(28.0));''')
# 6 Trim -----------------------------------------------------------------------------------------------------------
lx=(176+17.6*41.332)*4/3
scene('trim',29.0,34.24,6,f'''
#trim-scrim{{position:absolute;left:0;top:0;width:1920px;height:400px;background:linear-gradient(#0a0c10 0%,#0a0c10fa 62%,#0a0c1000 100%)}}
#trim-mark{{position:absolute;left:{lx-1:.1f}px;top:{664*4/3:.1f}px;width:3px;height:{236*4/3:.1f}px;background:#ffb74d}}
#trim-mark b{{position:absolute;left:0;top:-34px;padding:6px 9px;border-radius:6px 6px 6px 0;background:#ffb74d;color:#1b1206;font-size:21px;line-height:1;white-space:nowrap}}
''',f'''    <div id="trim-cam" class="cam">{vid('trim-ui','ui-g',0,3.07)}<div id="trim-mark"><b class="tc">0:17.6</b></div></div>
    <div id="trim-scrim"></div>{cap('trim-a',['Trim it yourself'],96,72,84)}<p id="trim-b" class="sub" style="left:100px;top:172px;font-size:36px">Manual trims use no AI credits.</p>
    {vid('trim-replay','replay',3.05,2.19,0,'full')}''','''
    tl.fromTo('#trim-cam',{...pose(860,560,1.16),filter:'blur(9px)'},{...pose(860,640,1.2),filter:'blur(0px)',duration:.4,ease:'power3.out'},0);
    cam(pose(930,790,1.95,960,700),29.45,30.1);
    cam(pose(890,790,1.95,960,700),30.3,31.66,'power1.inOut');
    tl.fromTo('#trim-mark',{opacity:0,scaleY:0,transformOrigin:'0 100%'},{opacity:1,scaleY:1,duration:.3,ease:'power2.out'},T(29.95));
    tl.to('#trim-mark',{opacity:0,duration:.07},T(31.68));
    tl.fromTo('#trim-scrim',{opacity:0},{opacity:1,duration:.3},T(29.1));show(tl,'#trim-a span',T(29.2));show(tl,'#trim-b',T(29.35));''')
# 7 Deliver --------------------------------------------------------------------------------------------------------
P=33.8; sg=[('h1',4,34.0,12),('h1',24,34.4,30),('h2',12,35.4,10),('h3',2,35.7333,10),('h4',5,36.0667,39),('h5',1,37.3667,12)]
scene('export',P,39.24,7,'''
.x-out{position:absolute;border-radius:14px;overflow:hidden}.x-out video{position:absolute;left:0;top:0;width:100%;height:100%}
#export-tag,#export-dual{opacity:0}
#export-dual{position:absolute;inset:0;background:#0a0c10}
.x-lab{position:absolute;margin:0;font-weight:600;font-size:40px;letter-spacing:-.02em}
''',f'''    <div id="export-cam" class="cam"><img class="ui" src="assets/img/plate-h1.jpg" alt="">{''.join(vid(f'export-{i}','ui-'+n,t-P,k/30,F(f)) for i,(n,f,t,k) in enumerate(sg))}</div>
    {cap('export-a',['Export','both','formats'],96,390)}
    <p id="export-tag" class="pill" style="left:96px;top:96px"><span class="am">Time cut</span></p>
    <div id="export-dual"><div class="x-out" id="x-wide" style="left:96px;top:176px;width:1200px;height:675px">{vid('export-w','export-wide',37.7667-P,39.24-37.7667,0,'')}</div><div class="x-out" id="x-tall" style="left:1392px;top:104px;width:432px;height:768px">{vid('export-t','export-tall',37.7667-P,39.24-37.7667,0,'')}</div>
      <p class="x-lab" style="left:100px;top:884px">16:9 original</p><p class="x-lab" style="left:1396px;top:900px">9:16 copy</p></div>
    <p id="export-demo" class="demo" style="left:40px;right:auto">Demo project. Export is simulated.</p>''','''
    tl.set('#export-cam',pose(1200,150,1.35,1000,330),0);
    cam(pose(1360,80,1.7,1300,300),33.98,34.36);
    tl.set('#export-cam',free(720,470,1.7,1290,540),T(34.4));
    cam(free(740,520,1.7,1290,540),34.75,35.3);
    tl.set('#export-cam',free(720,560,1.7,1290,560),T(35.4));
    tl.set('#export-cam',free(740,440,1.2,960,520),T(36.0667));
    cam(free(820,440,1.34,960,520),36.1,36.95);
    tl.set('#export-cam',free(720,560,1.7,1290,560),T(37.3667));
    show(tl,'#export-a span',T(34.42),.2);tl.set('#export-a',{opacity:0},T(36.0667));tl.set('#export-a',{opacity:1},T(37.3667));
    tl.set('#export-tag',{opacity:1},T(35.4));tl.set('#export-tag',{opacity:0},T(36.0667));
    tl.set('#export-dual',{opacity:1},T(37.7667));
    tl.fromTo('#x-wide',{scale:1.12,transformOrigin:'0% 50%'},{scale:1,duration:.4,ease:'power3.out'},T(37.7667));
    tl.fromTo('#x-tall',{x:220,opacity:0},{x:0,opacity:1,duration:.4,ease:'power3.out'},T(37.8));
    tl.fromTo('.x-lab',{opacity:0},{opacity:1,duration:.2},T(38.05));''',True)
# 8 Close ----------------------------------------------------------------------------------------------------------
scene('close',38.8,42.0,8,'''
#close-bg{position:absolute;inset:0;background:radial-gradient(ellipse 60% 70% at 50% 108%,#5a34107a,#0a0c1000 70%),#0a0c10}
#close-lock{position:absolute;left:0;right:0;top:304px;display:flex;justify-content:center;align-items:center;gap:26px}
#close-lock img:first-child{height:82px}#close-lock img:last-child{height:80px;margin-top:12px;filter:brightness(0) invert(1)}
#close-name{position:absolute;left:0;right:0;top:436px;margin:0;text-align:center;font-weight:600;font-size:148px;line-height:1.05;letter-spacing:-.045em}
#close-sub{position:absolute;left:0;right:0;top:688px;margin:0;text-align:center;font-weight:500;font-size:42px;color:#d5dbe6;letter-spacing:-.01em}
''','''    <div id="close-bg"></div>
    <div id="close-lock"><img src="assets/img/clippster-icon.svg" alt=""><img src="assets/img/clippster-wordmark.svg" alt="Clippster"></div>
    <h1 id="close-name">AI Video Editor</h1><p id="close-sub">Paid plan and credits required</p>''','''
    show(tl,'#close-lock',T(39.1));show(tl,'#close-name',T(39.2),.3);show(tl,'#close-sub',T(39.75));
    tl.fromTo('#close-bg',{opacity:.2},{opacity:1,duration:1.6,ease:'power1.out'},T(39.0));
    tl.fromTo(['#close-lock','#close-name'],{scale:1},{scale:1.012,duration:2.6,ease:'none'},T(39.4));''',True)
# The device: an amber timecode that rides the playhead between scenes --------------------------------------------
sx=lambda u,s,ax,u0:ax+(u-u0)*4/3*s
tileX=sx(726+92.7,1.62,960,700); tileY=560+(324.4+104.3*.089-470)*4/3*1.62
def sweep(t): return f"tl.set('#clock-line',{{opacity:1,x:-8}},T({t}));tl.to('#clock-line',{{x:1924,duration:{W},ease:'power2.inOut'}},T({t}));tl.set('#clock-line',{{opacity:0}},T({t+W:.2f}));"
scene('clock',0,42,9,'''
.wipe{background:none!important}
#clock-line{position:absolute;left:0;top:0;width:8px;height:1080px;background:#ffb74d;opacity:0}
#clock-line b{position:absolute;right:8px;top:48px;padding:11px 16px;background:#ffb74d;color:#1b1206;border-radius:9px 0 0 9px;font-size:42px;line-height:1;white-space:nowrap}
#clock-chip{position:absolute;left:0;top:0;font-size:100px;line-height:1;white-space:nowrap;opacity:0;transform-origin:50% 50%}
#clock-under{position:absolute;left:510px;top:634px;width:900px;height:10px;background:#ffb74d;transform-origin:0 50%}
''','''    <div id="clock-chip" class="tc">9:58.4</div><div id="clock-line"><b class="tc" id="clock-t">9:58.4</b></div><div id="clock-under"></div>''',f'''
    // place the chip by its centre
    const at=(x,y,s)=>({{x:x-180,y:y-50,scale:s}});
    tl.set('#clock-chip',at(960,98,1.0),0);
    tl.to('#clock-chip',{{opacity:1,duration:.12}},T(1.4));
    tl.to('#clock-chip',{{...at(258,236,.92),duration:.62,ease:'power3.out'}},T(1.36));
    tl.to('#clock-chip',{{opacity:0,duration:.05}},T(2.84));
    tl.set('#clock-t',{{textContent:'9:58.4'}},0);
    {sweep(2.8)}
    // lands on the timer inside the Last gate thumbnail
    tl.set('#clock-chip',at(1760,96,.6),T(5.1));tl.to('#clock-chip',{{opacity:1,duration:.12}},T(5.12));
    tl.to('#clock-chip',{{...at({tileX:.1f},{tileY:.1f},.22),duration:.46,ease:'power3.inOut'}},T(5.26));
    tl.to('#clock-chip',{{opacity:0,duration:.1}},T(5.74));
    tl.set('#clock-t',{{textContent:'0:00.0'}},T(8.7));{sweep(8.8)}
    tl.set('#clock-t',{{textContent:'0:27.6'}},T(33.7));{sweep(33.8)}
    tl.set('#clock-t',{{textContent:'9:58.4'}},T(38.7));{sweep(38.8)}
    // the playhead settles as the line under the name
    tl.fromTo('#clock-under',{{scaleX:0}},{{scaleX:1,duration:.55,ease:'power3.inOut'}},T(39.32));''')
A=json.load(open('audio_clips.json')) if __import__('os').path.exists('audio_clips.json') else []
open(C+'index.html','w').write('''<!doctype html>
<html lang="en">
  <head><meta charset="utf-8"><title>Clippster AI Video Editor</title>
    <script src="assets/gsap.min.js"></script>
    <style>html,body{margin:0;background:#0a0c10}#main{position:relative;width:1920px;height:1080px;overflow:hidden;background:#0a0c10}</style></head>
  <body>
    <!-- LOOK: near-black app canvas #0a0c10, white Inter 600, lantern amber #ffb74d for time and footage, app cyan stays inside the product; an amber playhead with a timecode is the only recurring graphic. -->
    <div id="main" data-composition-id="main" data-start="0" data-duration="42" data-width="1920" data-height="1080">
'''+''.join(f'      <div id="{i}" class="clip" data-composition-id="{i}" data-composition-src="compositions/{i}.html" data-start="{a:g}" data-duration="{b-a:.4g}" data-track-index="{9 if i=="clock" else 1+n%2}" data-track-kind="graphics" data-width="1920" data-height="1080" style="z-index:{z}"></div>\n' for n,(i,a,b,z) in enumerate(hosts))
+''.join(f'      <audio id="{c["id"]}" class="clip" src="assets/audio/{c["src"]}" data-start="{c["t"]:g}" data-duration="{c["d"]:g}" data-track-index="{c["tr"]}" data-volume="{c["v"]:g}"></audio>\n' for c in A)
+'''    </div>
    <script>window.__timelines=window.__timelines||{};window.__timelines["main"]=gsap.timeline({paused:true});</script>
  </body>
</html>
''')
open(C+'hyperframes.json','w').write('{"name":"clippster-ai-video-editor","fps":30}');open(C+'package.json','w').write('{"name":"clippster-ai-video-editor","private":true}')
