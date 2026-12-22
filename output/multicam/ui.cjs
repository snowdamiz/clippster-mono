module.exports=async p=>{
if(!await p.locator("#mc").count())await p.mouse.click(1493,649);await p.mouse.move(0,0);await p.waitForTimeout(500)
const pic='data:image/png;base64,'+require('fs').readFileSync('C:/Users/brand/.codex/generated_images/01a29fee-7cb0-70b3-b7e7-858dc8baadb4/exec-8b0e514c-621b-4d05-8985-6b3bfa32a5f3.png').toString('base64')
await p.evaluate(pic=>{
document.querySelector('#mc')?.remove()
let root=document.createElement('div');root.id='mc';document.body.append(root)
root.innerHTML=`<style>
#mc{font-size:12px;color:#e3e7ee;line-height:18px}
#mc section{position:fixed;z-index:100;background:#0e1015}
#mc header,#mc .row{display:flex;align-items:center;justify-content:space-between}
#mc header{padding:0 13px;height:36px;border-bottom:1px solid #1b1e24;color:#abb6c7}
#mc .row{margin:13px 0;gap:10px}
#mc small{font-size:11px;color:#939fad}
#mc .box{padding:5px 9px;background:#191d24;border:1px solid #272c35;border-radius:6px}
#mc .line{border-top:1px solid #20232a;margin:16px -14px}
#mc .cyan{color:#34caff}
#mc .pill{background:#12303e;color:#34caff;padding:4px 9px;border-radius:6px}
#mc .shot,.mcshot{background-image:url(${pic});background-size:201% 201%;aspect-ratio:16/9;border-radius:4px;position:relative}
#mc .shot span{position:absolute;bottom:6px;left:6px;background:#07090ccc;padding:2px 7px;border-radius:4px;font-size:11px}
#mc .on{width:27px;background:#28c4fa;border-radius:10px;padding:3px 3px 3px 14px}
#mc .on:after{content:'';display:block;width:10px;height:10px;background:#09151d;border-radius:50%}
</style>`
let names=['Wide','Host','Guest','Reverse'],pos=i=>(i%2*100)+'% '+(i>1?100:0)+'%',shot=(i,w,tag='')=>`<div class="shot" style="width:${w};background-position:${pos(i)};${i===1&&tag?'outline:2px solid #27c6ff':''}">${tag?'<span>'+tag+'</span>':''}</div>`
let row=(a,b)=>'<div class="row">'+a+b+'</div>',box=a=>'<div class="box">'+a+'</div>',line='<div class="line"></div>',toggle='<div class="on"></div>',panel=(x,w,title,body)=>`<section style="top:44px;left:${x}px;width:${w}px;height:586px"><header>${title}</header><div style="padding:0 14px">${body}</div></section>`
let wave=(n,color)=>'<div style="height:'+n+'px;display:flex;align-items:center;overflow:hidden">'+Array.from({length:800},(_,i)=>'<i style="flex:none;width:2px;margin-right:1px;background:'+color+';height:'+Math.round(n*(.08+.88*Math.abs(Math.sin(i*.067)*Math.cos(i*.028)*Math.sin(72*i))))+'px"></i>').join('')+'</div>'
root.innerHTML+=panel(48,255,'Multicam <span style="font-size:18px">＋</span>',row('Camera angles','<small>4 of 16</small>')+names.map((a,i)=>`<div class="row" style="padding:7px;margin:4px -6px;border-radius:6px;${i===1?'background:#122833':''}"><small>${i+1}</small>${shot(i,'67px')}<div style="flex:1">${a}<br><small>${['Reference','+ 8 frames','− 3 frames','+ 12 frames'][i]}</small></div><span class="cyan">✓</span></div>`).join('')+line+row('Synchronization','<small class="cyan">✓ Synced</small>')+box('Audio waveform <span style="float:right">⌄</span>')+line+row('Master audio','<small>48 kHz</small>')+box('Studio mix.wav <span style="float:right">⌄</span>')+row('Audio follows video','<div class="on" style="padding:3px 14px 3px 3px;background:#52596a"></div>'))
root.innerHTML+=`<section style="left:304px;top:80px;width:1056px;height:517px;background:#0a0d10;display:flex;align-items:center;gap:22px;padding:20px"><div style="width:46%">${row('Camera angles','<small>2 × 2　⌄</small>')}<div style="display:grid;grid-template-columns:1fr 1fr;gap:6px">${names.map((a,i)=>shot(i,'100%',(i+1)+'　'+a)).join('')}</div>${row('<small>Press 1–4 to cut</small>','<span class="box"> <b style="color:#ff6173">●</b>　Record cuts</span>')}</div><div style="flex:1">${row('Program','<small class="cyan">2　Host</small>')}${shot(1,'100%')}${row('<small>Studio mix.wav</small>','<div style="width:120px;height:5px;background:linear-gradient(90deg,#48cea1 65%,#f8c561 65% 78%,#232834 78%)"></div>')}</div></section>`
let nav=document.querySelector('nav[aria-label="Editor panels"]');if(!nav.querySelector('.mcbtn')){let a=nav.firstElementChild,b=a.cloneNode(true);a.removeAttribute('style');a.className=nav.children[1].className;a.style='background:transparent;color:#96a1b2';b.classList.add('mcbtn');b.innerHTML='<svg viewBox="0 0 24 24" width="18" height="18" stroke="currentColor" fill="none" stroke-width="2"><rect x="2" y="4" width="20" height="16" rx="2"/><path d="M12 4v16M2 12h20"/></svg>';nav.insertBefore(b,nav.children[1])}
window.mode=k=>{
root.querySelector('#side')?.remove()
let body=[row('Sequence',box('After Hours　⌄'))+row('Switching mode',box('Cut　⌄'))+row('Record angle changes',toggle)+line+row('Active camera','<span class="cyan">02　Host</span>')+row('Source','<small>Host_02.mp4</small>')+row('Resolution','<small>3840 × 2160</small>')+row('Frame rate','<small>30 fps</small>')+line+row('Preview proxies','<span class="cyan">Ready</span>')+row('Mosaic quality',box('720p　⌄'))+line+box('✧　AI Director <span style="float:right">›</span>'),
row('Sync method',box('Audio waveform　⌄'))+row('Reference camera',box('1　Wide　⌄'))+line+names.map((a,i)=>row(a,'<small>'+['Reference','−　 +8 f　 ＋','−　 −3 f　 ＋','−　 +12 f　 ＋'][i]+'</small>')+wave(30,i===0?'#40caf7':'#738fac')).join('')+line+box('Synchronize cameras'),
row('Editing style',box('Podcast　⌄'))+row('Minimum shot length',box('3.0 s'))+line+row('Follow active speaker',toggle)+row('Include reactions',toggle)+row('Reaction sensitivity','<small>65%</small>')+'<div style="height:4px;background:linear-gradient(90deg,#28c4fa 65%,#292e37 65%)"></div>'+row('Choose best angle',toggle)+line+row('Speaker assignments','')+row('Speaker 1',box('2　Host　⌄'))+row('Speaker 2',box('3　Guest　⌄'))+line+'<div style="background:#ecf0f5;color:#101318;text-align:center;padding:7px;border-radius:6px">✧　Generate cuts</div>'][k]
root.insertAdjacentHTML('beforeend',panel(1361,319,['Multicam properties','Synchronize cameras','✧　AI Director'][k]+'<span>◫</span>',body).replace('<section','<section id="side"'))
}
for(let el of document.querySelectorAll('[data-timeline-element-root]')){
el.style.clipPath="inset(0 round 4px)";el.style.overflow="hidden";let id=el.dataset.elementId,i=[0,2,1,3,2,0,1][+id.slice(-1)]
if(id==='sound')el.innerHTML='<div style="background:#123e42;padding:1px 5px;font-size:11px;height:100%">Studio mix.wav'+wave(19,'#48baaf')+'</div>'
else if(i!=null)el.innerHTML='<div style="background:#194566;color:white;font-size:11px;padding:3px 6px">'+(i+1)+'　'+names[i]+'</div><div style="display:flex;overflow:hidden;width:100%">'+('<div class="mcshot" style="border-radius:0;flex:none;height:72px;background-position:'+pos(i)+'"></div>').repeat(6)+'</div>'
}
},pic)
for(let i=0;i<3;i++){await p.evaluate(i=>window.mode(i),i);await p.waitForTimeout(220);await p.screenshot({path:__dirname+'/'+['switch','sync','director'][i]+'.png'})}
}


