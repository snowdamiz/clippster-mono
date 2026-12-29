from fontTools.ttLib import TTFont
import json
f=TTFont('ws/fonts/BebasNeue-Regular.woff2');c=f.getBestCmap();h=f['hmtx'];u=f['head'].unitsPerEm
W=json.dumps({ch:round(h[c[ord(ch)]][0]/u,3) for ch in "ABCDEFGHIJKLMNOPQRSTUVWXYZ 0123456789.:-'" if ord(ch) in c},separators=(',',':'))
V=lambda l:json.dumps(l).replace("'","&#39;")
def out(n,vars,css,body,js):
    open(f'ws/comp/{n}.html','w').write(f"""<!doctype html>
<html lang="en" data-composition-variables='{V(vars)}'>
<body>
<template id="{n}-template">
<div id="{n}" data-composition-id="{n}" data-width="1920" data-height="1080">
{body}
  <style>
{css}
  </style>
  <script>
  (() => {{
    const v=window.__hyperframes.getVariables(),root=document.querySelector('[data-composition-id="{n}"]'),q=s=>root.querySelector(s);
{js}
    window.__timelines['{n}']=tl;
  }})();
  </script>
</div>
</template>
</body>
</html>
""")
out('title',[{"id":"text","type":"string","label":"Title","default":"Title"}],"""    #title{position:absolute;inset:0;overflow:hidden}
    #title .shade{position:absolute;inset:0;background:radial-gradient(ellipse 62% 46% at 50% 37%,rgba(3,8,14,.72),rgba(3,8,14,0))}
    #title .lock{position:absolute;left:0;width:1920px;text-align:center;color:var(--kit-text);font-family:var(--kit-display);line-height:.82}
    #title .line{display:block;overflow:hidden;white-space:nowrap}
    #title .line span{display:inline-block}
    #title .hot{color:var(--kit-accent)}
    #title .rule{position:absolute;left:665px;width:590px;height:10px;background:var(--kit-accent);transform-origin:0 50%}""",
"""  <div class="shade"></div><div class="lock"></div><div class="rule"></div>""","""    const W="""+W+""",text=String(v.text||'').trim().toUpperCase(),words=text.split(/\\s+/),width=s=>[...s].reduce((n,c)=>n+(W[c]||.4),0);
    // Four words or fewer become a poster lockup that also fits a vertical crop. More words wrap across the frame.
    let lines;
    if(words.length<=4){const last=words.pop();lines=[words.join(' '),last].filter(Boolean).map(s=>({s,size:590/width(s)}))}
    else{const size=168,out=[],goal=width(text)/Math.ceil(width(text)*size/1500)+.8;let cur='';for(const w of words){const n=cur?cur+' '+w:w;if(cur&&width(n)>goal){out.push(cur);cur=w}else cur=n}out.push(cur);lines=out.map(s=>({s,size}))}
    const h=lines.reduce((n,l)=>n+l.size*.83,0),top=Math.max(205,400-h/2),lock=q('.lock'),rule=q('.rule');lock.style.top=top+'px';
    lines.forEach((l,i)=>{const d=document.createElement('div');d.className='line'+(lines.length===2&&i===1?' hot':'');d.style.fontSize=l.size+'px';d.style.height=l.size*.83+'px';const s=document.createElement('span');s.textContent=l.s;d.appendChild(s);lock.appendChild(d)});
    rule.style.top=(top+h+18)+'px';
    const tl=gsap.timeline({paused:true}),D=Number(v.__editorDuration||4),spans=root.querySelectorAll('.line span');
    tl.fromTo(q('.shade'),{opacity:0},{opacity:1,duration:.3,ease:'none'},0);
    tl.fromTo(spans,{yPercent:108},{yPercent:0,duration:.42,stagger:.09,ease:'power4.out'},.02);
    tl.fromTo(rule,{scaleX:0},{scaleX:1,duration:.45,ease:'power3.inOut'},.22);
    tl.fromTo(lock,{scale:1},{scale:1.035,duration:D,ease:'none',transformOrigin:'50% 60%'},0);
    tl.to(spans,{yPercent:-108,duration:.28,stagger:.04,ease:'power3.in'},D-.4);
    tl.to(rule,{scaleX:0,duration:.25,ease:'power3.in'},D-.34);
    tl.to(q('.shade'),{opacity:0,duration:.25,ease:'none'},D-.26);""")
out('split',[{"id":"label","type":"string","label":"Split","default":"START"},{"id":"time","type":"string","label":"Time","default":"0:00.0"},{"id":"from","type":"number","label":"From","default":0},{"id":"to","type":"number","label":"To","default":1}],"""    #split{position:absolute;inset:0;overflow:hidden}
    #split .bar{position:absolute;left:680px;top:942px;width:560px;font-family:var(--kit-body)}
    #split .row{display:flex;justify-content:space-between;align-items:baseline;margin-bottom:14px;color:var(--kit-text);font-weight:800;font-size:32px;text-shadow:0 2px 12px rgba(0,0,0,.8)}
    #split .at{color:var(--kit-accent);font-variant-numeric:tabular-nums}
    #split .track{position:relative;height:8px;border-radius:9px;background:rgba(255,255,255,.26)}
    #split .fill{position:absolute;left:0;top:0;bottom:0;width:100%;border-radius:9px;background:var(--kit-accent);transform-origin:0 50%}
    #split .tick{position:absolute;top:-6px;width:4px;height:20px;margin-left:-2px;border-radius:3px;background:#fff}
    #split .dot{position:absolute;top:-11px;left:-15px;width:30px;height:30px;border-radius:50%;background:#fff3d6;box-shadow:0 0 0 6px rgba(255,183,77,.45),0 0 34px 8px rgba(255,160,60,.8)}""",
"""  <div class="bar"><div class="row"><span class="name"></span><span class="at"></span></div><div class="track"><div class="fill"></div><i class="tick" style="left:0"></i><i class="tick" style="left:68%"></i><i class="tick" style="left:100%"></i><div class="dot"></div></div></div>""","""    q('.name').textContent=v.label||'';q('.at').textContent=v.time||'';
    const a=Number(v.from||0),b=Number(v.to||1),D=Number(v.__editorDuration||6),tl=gsap.timeline({paused:true});
    tl.fromTo(q('.bar'),{opacity:0,y:26},{opacity:1,y:0,duration:.35,ease:'power3.out'},0);
    tl.fromTo(q('.fill'),{scaleX:a},{scaleX:b,duration:D,ease:'none'},0);
    tl.fromTo(q('.dot'),{x:a*560},{x:b*560,duration:D,ease:'none'},0);""")
out('end-card',[{"id":"headline","type":"string","label":"Final time","default":"9:58.4"}],"""    #end-card{position:absolute;inset:0;overflow:hidden;text-align:center;color:var(--kit-text)}
    #end-card .sky{position:absolute;inset:0;background:linear-gradient(#050b16,#0c2636 70%,#123646)}
    #end-card .halo{position:absolute;left:260px;top:-160px;width:1400px;height:1400px;background:radial-gradient(circle,rgba(255,160,60,.42),rgba(255,150,50,.12) 42%,rgba(255,150,50,0) 68%)}
    #end-card .kick{position:absolute;left:0;right:0;top:318px;font:700 34px/1 var(--kit-body);letter-spacing:.2em;text-indent:.2em}
    #end-card .time{position:absolute;left:0;right:0;top:372px;font-family:var(--kit-display);font-size:278px;line-height:1;color:var(--kit-accent)}
    #end-card .rule{position:absolute;left:680px;top:654px;width:560px;height:10px;background:var(--kit-accent)}
    #end-card .sub{position:absolute;left:0;right:0;top:692px;font:800 44px/1.1 var(--kit-body)}""",
"""  <div class="sky"></div><div class="halo"></div><div class="kick">LANTERN TIDE</div><div class="time"></div><div class="rule"></div><div class="sub">Under ten minutes</div>""","""        const m=/^(\\d+):(\\d+\\.\\d)$/.exec(v.headline||'9:58.4'),end=m?+m[1]*60+ +m[2]:598.4,s={n:end-24},show=()=>{const x=Math.floor(s.n/60);q('.time').textContent=x+':'+(s.n-x*60).toFixed(1).padStart(4,'0')};show();
    const tl=gsap.timeline({paused:true});
    tl.fromTo(q('.halo'),{scale:.7,opacity:.2},{scale:1.15,opacity:1,duration:4,ease:'power1.out'},0);
    tl.to(s,{n:end,duration:.9,ease:'power3.out',onUpdate:show},.05);
    tl.fromTo(q('.time'),{scale:.86,opacity:0},{scale:1,opacity:1,duration:.5,ease:'back.out(1.5)'},0);
    tl.fromTo(q('.kick'),{opacity:0,y:18},{opacity:1,y:0,duration:.4,ease:'power3.out'},.15);
    tl.fromTo(q('.rule'),{scaleX:0},{scaleX:1,duration:.5,ease:'power3.inOut'},.3);
    tl.fromTo(q('.sub'),{opacity:0,y:18},{opacity:1,y:0,duration:.4,ease:'power3.out'},.5);""")
