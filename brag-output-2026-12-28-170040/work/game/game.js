// "Lantern Tide" – an original, fictional side-scrolling speedrun drawn for this film.
const W=1920,H=1080;
const TAU=Math.PI*2, clamp=(v,a=0,b=1)=>Math.min(b,Math.max(a,v)), lerp=(a,b,t)=>a+(b-a)*t;
const ss=(a,b,x)=>{x=clamp((x-a)/(b-a));return x*x*(3-2*x)};
function rnd(n){const s=Math.sin(n*127.1+311.7)*43758.5453;return s-Math.floor(s)}
function noise(x,s=0){const i=Math.floor(x),f=x-i,u=f*f*(3-2*f);return lerp(rnd(i+s*57),rnd(i+1+s*57),u)}
function fbm(x,s){return noise(x,s)*.55+noise(x*2.1,s+1)*.28+noise(x*4.3,s+2)*.17}

// ---- Level scripts. y grows down; g = ground height -------------------------------------------------
const V=560;
const CLIPS={
 start:{dur:10,time0:-1.2,label:'FIRST CLIMB',delta:'',x0:0,seed:1,moon:.74,segs:[
  ['idle',1.2,0,0],['run',1.7,V*.92,0],['jump',.72,440,-90,150],['run',.75,V*.98,0],['jump',.7,430,-80,150],['run',1.1,V,0],['jump',.85,560,60,190],['run',1.0,V,0],['jump',.7,430,-70,140],['run',2.4,V,0]]},
 miss:{dur:12,time0:401.0,label:'BROKEN STAIR',delta:'-0:02.1',x0:20000,seed:4,moon:.3,segs:[
  ['run',1.55,V,0],['jump',.62,400,-60,130],['run',.55,V,0],['miss',.66,420,66,150],['hang',.92,0,0],['climb',.42,64,-112],['run',.33,V*.8,0],['leap',.95,690,170,215],['land',.42,150,0],['run',1.5,V,0],['jump',.7,430,-60,140],['run',5,V,0]]},
 finish:{dur:14,time0:588.2,label:'LAST GATE',delta:'-0:03.8',x0:41000,seed:7,moon:.80,segs:[
  ['run',1.5,V,0],['jump',.68,430,-70,150],['run',.8,V,0],['jump',.68,430,-70,150],['run',1.1,V,0],['jump',.72,440,60,150],['run',1.0,V,0],['jump',.68,430,-70,150],['run',1.0,V,0],['jump',.7,430,-60,150],['run',.55,V*1.05,0],['leap',1.0,700,-20,92],['land',.4,120,0],['slow',1.6,330,0],['idle',4,0,0]]},
};
for(const c of Object.values(CLIPS)){let t=0,x=c.x0,y=0;c.S=c.segs.map(([k,d,dx,dy,h])=>{if(k==='run')dx=dx*d;const s={k,d,t0:t,x0:x,y0:y,dx,dy:dy||0,h:h||0};t+=d;x+=dx;y+=s.dy;return s});
 // platforms from every grounded stretch
 c.P=[];let cur=null;const push=()=>{if(cur){c.P.push(cur);cur=null}};
 for(const s of c.S){if(['run','idle','land','slow'].includes(s.k)){if(!cur)cur={a:s.x0-46,b:0,y:s.y0};cur.b=s.x0+s.dx+46}else{push()}}
 if(cur)cur.b+=2600;push();c.P[0].a-=1700;}
// the ledge the runner nearly misses
{const c=CLIPS.miss,h=c.S.find(s=>s.k==='climb');const p=c.P.find(p=>p.a>h.x0-60);p.a=h.x0+20;}
const LAND_T=CLIPS.miss.S.find(s=>s.k==='land').t0;
const GATE=(()=>{const s=CLIPS.finish.S.find(s=>s.k==='leap');return{t:s.t0+s.d*.52,x:s.x0+s.dx*.52,y:s.y0}})();
CLIPS.finish.freeze=598.4; CLIPS.finish.time0=598.4-GATE.t;

function pos(c,t){let s=c.S[c.S.length-1];for(const q of c.S)if(t<q.t0+q.d){s=q;break}
 const u=clamp((t-s.t0)/s.d);let x=s.x0+s.dx*u,y=s.y0+s.dy*u;
 if(s.k==='jump'||s.k==='leap')y-=4*s.h*u*(1-u);
 if(s.k==='miss'){y=s.y0+s.dy*u*u-4*s.h*u*(1-u)*(1-.15*u);x=s.x0+s.dx*(1-(1-u)*(1-u)*.12-.0)-(1-u)*s.dx*(1-.12*(1-u)) ;x=s.x0+s.dx*u}
 if(s.k==='climb'){const e=ss(0,1,u);x=s.x0+s.dx*ss(.35,1,u);y=s.y0+s.dy*ss(0,.75,u)}
 if(s.k==='land'||s.k==='slow'){const e=1-(1-u)*(1-u);x=s.x0+s.dx*e}
 return{x,y,u,k:s.k,s}}
function cam(c,t){ // smoothed follow with look-ahead
 let sx=0,sy=0,w=0;for(let i=-9;i<=9;i++){const p=pos(c,clamp(t+i*.06,0,c.dur+2)),g=Math.exp(-i*i/26);sx+=p.x*g;let gy=p.y;if(['jump','leap'].includes(p.k))gy=p.s.y0+p.s.dy*p.u-.35*4*p.s.h*p.u*(1-p.u);sy+=gy*g;w+=g}
 let sh=0;const L=c===CLIPS.miss?LAND_T:c===CLIPS.finish?GATE.t:99,a=t-L;if(a>0&&a<.5)sh=Math.exp(-a*9)*(c===CLIPS.miss?17:9);
 return{x:sx/w+40+Math.sin(t*71)*sh*.5,y:sy/w-150+Math.sin(t*93+1)*sh}}

// ---- Drawing ------------------------------------------------------------------------------------------
const cv=document.createElement('canvas');cv.width=W;cv.height=H;const g=cv.getContext('2d');document.body.appendChild(cv);
const acc=document.createElement('canvas');acc.width=W;acc.height=H;const ag=acc.getContext('2d',{willReadFrequently:false});
const grainC=(()=>{const c=document.createElement('canvas');c.width=c.height=256;const x=c.getContext('2d'),d=x.createImageData(256,256);for(let i=0;i<d.data.length;i+=4){const v=128+(rnd(i*.37)-.5)*255;d.data[i]=d.data[i+1]=d.data[i+2]=v;d.data[i+3]=16}x.putImageData(d,0,0);return c})();
function glow(x,y,r,col,a){const q=g.createRadialGradient(x,y,0,x,y,r);q.addColorStop(0,`rgba(${col},${a})`);q.addColorStop(.25,`rgba(${col},${a*.42})`);q.addColorStop(.55,`rgba(${col},${a*.12})`);q.addColorStop(1,`rgba(${col},0)`);g.fillStyle=q;g.fillRect(x-r,y-r,2*r,2*r)}
function ridge(cx,cy,par,base,amp,scale,seed,top,bot,fog){
 const ox=cx*par,oy=-cy*par*.5;g.beginPath();g.moveTo(-10,H+10);
 for(let sx=-10;sx<=W+10;sx+=10){const wx=(sx+ox)/scale;let n=fbm(wx,seed);n=Math.pow(n,1.35);g.lineTo(sx,base+oy-n*amp-Math.abs(((wx*1.7)%1)-.5)*amp*.10)}
 g.lineTo(W+10,H+10);g.closePath();const q=g.createLinearGradient(0,base+oy-amp*.8,0,base+oy+220);q.addColorStop(0,top);q.addColorStop(1,bot);g.fillStyle=q;g.fill();
 const f=g.createLinearGradient(0,base+oy-60,0,base+oy+260);f.addColorStop(0,'rgba(0,0,0,0)');f.addColorStop(1,fog);g.fillStyle=f;g.fillRect(0,base+oy-60,W,340)}
function tower(x,y,s,col,lit){g.fillStyle=col;const w=74*s;let yy=y;g.fillRect(x-w*.3,yy-380*s,w*.6,900*s);
 for(let i=0;i<4;i++){const ww=w*(1.5-i*.24),h=yy-60*s-i*92*s;g.beginPath();g.moveTo(x-ww,h+10*s);g.quadraticCurveTo(x-ww*.55,h-4*s,x-ww*.42,h-30*s);g.lineTo(x+ww*.42,h-30*s);g.quadraticCurveTo(x+ww*.55,h-4*s,x+ww,h+10*s);g.closePath();g.fill();
  if(lit&&i<3){g.globalCompositeOperation='lighter';glow(x,h-48*s,34*s,'255,170,70',.35*lit);g.fillStyle=`rgba(255,190,100,${.55*lit})`;g.fillRect(x-7*s,h-58*s,14*s,20*s);g.globalCompositeOperation='source-over';g.fillStyle=col}}
 g.beginPath();g.moveTo(x-w*.12,yy-370*s);g.lineTo(x,yy-470*s);g.lineTo(x+w*.12,yy-370*s);g.fill()}
function capsule(x1,y1,x2,y2,w){g.lineWidth=w;g.lineCap='round';g.beginPath();g.moveTo(x1,y1);g.lineTo(x2,y2);g.stroke()}
function limb(x1,y1,x2,y2,l1,l2,bend,w1,w2){let dx=x2-x1,dy=y2-y1,d=Math.min(Math.hypot(dx,dy),l1+l2-.5);const a=Math.atan2(dy,dx),k=Math.acos(clamp((l1*l1+d*d-l2*l2)/(2*l1*d),-1,1));const jx=x1+Math.cos(a+bend*k)*l1,jy=y1+Math.sin(a+bend*k)*l1;const ex=x1+Math.cos(a)*d,ey=y1+Math.sin(a)*d;capsule(x1,y1,jx,jy,w1);capsule(jx,jy,ex,ey,w2);return[ex,ey]}

function lanternPos(c,t){const p=pos(c,t);let sw=0;
 if(p.k==='hang')sw=Math.sin((t-p.s.t0)*9)*.75*Math.exp(-(t-p.s.t0)*.9);else sw=Math.sin(t*9.5)*.16;
 let hx=p.x+44,hy=p.y-118;
 if(p.k==='idle'||p.k==='slow'){hx=p.x+40;hy=p.y-112-ss(0,1.2,t-p.s.t0)*(c===CLIPS.finish&&p.k==='idle'?48:0)}
 if(p.k==='hang'||p.k==='miss'&&p.u>.8){hx=p.x-36;hy=p.y+34}
 if(p.k==='leap'){hx=p.x+52;hy=p.y-146+20*p.u}
 if(p.k==='land'){{const e=ss(0,.16,p.u)*(1-ss(.3,1,p.u));hx=p.x+lerp(48,58,e);hy=p.y-lerp(120,72,e)}}
 return{hx,hy,x:hx+Math.sin(sw)*34+6,y:hy+Math.cos(sw)*34,sw}}
function lampPower(c,t){let v=1+.05*Math.sin(t*23)+.04*Math.sin(t*41+1);const p=pos(c,t);
 if(c===CLIPS.miss){const h=c.S.find(s=>s.k==='hang');const a=t-h.t0;if(a>-.1&&a<1.4)v*=1-.62*Math.exp(-Math.pow((a-.35)/.38,2))-.12*Math.abs(Math.sin(a*30))*(a<.9?1:0);if(t>LAND_T)v+=1.1*Math.exp(-(t-LAND_T)*6)}
 if(c===CLIPS.finish&&t>GATE.t)v+=1.3*Math.exp(-(t-GATE.t)*1.6)+.35;return v}

function runner(c,t,X,Y){const p=pos(c,t),x=X(p.x),y=Y(p.y),L=lanternPos(c,t);const ph=p.x/62;const run=p.k==='run';
 const dark='#04080d',rim='rgba(255,176,84,.9)';let hipx=x,hipy=y-66,lean=.2,f1,f2;
 if(run){const st=34;const foot=q=>{const a=((q%1)+1)%1;return a<.5?[lerp(st,-st,a*2),0]:[lerp(-st,st,(a-.5)*2),-Math.sin((a-.5)*TAU)*30]};f1=foot(ph/TAU*1.15);f2=foot(ph/TAU*1.15+.5);hipy+=Math.abs(Math.sin(ph*1.15))*-7+3}
 else if(p.k==='jump'||p.k==='leap'){const u=p.u;lean=lerp(.34,.05,u);f1=[lerp(30,26,u),lerp(-20,-2,u)-(p.k==='leap'?16*Math.sin(u*Math.PI):8*Math.sin(u*Math.PI))];f2=[lerp(-46,-8,u),lerp(-14,-8,u)-14*Math.sin(u*Math.PI)]}
 else if(p.k==='miss'){lean=lerp(.35,-.15,p.u);f1=[lerp(30,-6,p.u),lerp(-20,14,p.u)];f2=[lerp(-46,-20,p.u),lerp(-14,18,p.u)]}
 else if(p.k==='hang'){lean=-.06;const k=t-p.s.t0;f1=[-10+Math.sin(k*13)*20,14];f2=[-22+Math.sin(k*13+2)*20,18]}
 else if(p.k==='climb'){lean=.5;f1=[lerp(-6,20,p.u),lerp(10,-6,p.u)];f2=[lerp(-20,-26,p.u),lerp(18,0,p.u)]}
 else if(p.k==='land'){const e=ss(0,.16,p.u)*(1-ss(.3,1,p.u));hipy+=30*e;lean=.5*e+.16;f1=[36,0];f2=[-34,0]}
 else{const k=p.k==='slow'?1-p.u:0;lean=.05+.12*k;const w=Math.sin(p.x/40);f1=[14+w*18*k,0];f2=[-14-w*18*k,0];hipy-=2+Math.sin(t*2.2)*1.6}
 const shx=hipx+Math.sin(lean)*52,shy=hipy-Math.cos(lean)*52;
 // scarf: sampled along the path already travelled
 const N=16;g.lineJoin='round';const pts=[];for(let i=0;i<N;i++){const d=i*.0145,q=pos(c,Math.max(0,t-d));const still=Math.min(1,Math.abs(q.x-pos(c,Math.max(0,t-d-.05)).x)/18);const drop=(1-still)*i*4.4;pts.push([X(q.x)+(shx-x)-i*(3.2+still*1.2),Y(q.y)+(shy-y)-6+Math.sin(t*11-i*.62)*(1+i*.75)*(.4+still*.6)+drop])}
 g.strokeStyle='#7a2a12';for(let i=1;i<N;i++){g.lineWidth=13*(1-i/N)+3;g.lineCap='round';g.beginPath();g.moveTo(...pts[i-1]);g.lineTo(...pts[i]);g.stroke()}
 g.strokeStyle='rgba(255,140,60,.75)';for(let i=1;i<N-3;i++){g.lineWidth=2.4*(1-i/N)+.6;g.beginPath();g.moveTo(pts[i-1][0],pts[i-1][1]-4);g.lineTo(pts[i][0],pts[i][1]-4);g.stroke()}
 g.strokeStyle=dark;limb(hipx-3,hipy,x+f2[0],y+f2[1]-5,33,36,-1,15,11);
 // staff arm (behind) and lantern staff
 const hx=X(L.hx),hy=Y(L.hy);
 // body cloak
 const cl=run?Math.sin(ph*1.15)*5:0;g.fillStyle=dark;g.beginPath();g.moveTo(shx+13,shy-2);g.quadraticCurveTo(hipx+20,hipy-20,hipx+15,hipy+10);g.lineTo(hipx-6,hipy+16);g.quadraticCurveTo(hipx-34-Math.abs(lean)*20,hipy+12+cl,hipx-30-lean*40,hipy+4+cl);g.quadraticCurveTo(hipx-16,hipy-28,shx-15,shy);g.closePath();g.fill();
 g.strokeStyle=rim;g.lineWidth=2.2;g.beginPath();g.moveTo(shx+13,shy-2);g.quadraticCurveTo(hipx+20,hipy-20,hipx+15,hipy+10);g.stroke();
 g.strokeStyle=dark;const fe=limb(hipx+3,hipy+4,x+f1[0],y+f1[1]-5,33,36,-1,16,12);capsule(fe[0]-2,fe[1]+3,fe[0]+10,fe[1]+3,8);g.strokeStyle='rgba(255,170,80,.35)';
 // head + hood
 const hdx=shx+7+lean*10,hdy=shy-20;g.fillStyle=dark;g.beginPath();g.ellipse(hdx,hdy,16,18,lean*.5,0,TAU);g.fill();g.beginPath();g.moveTo(hdx-4,hdy-18);g.quadraticCurveTo(hdx-26,hdy-16,hdx-30,hdy+2);g.quadraticCurveTo(hdx-18,hdy+14,hdx-4,hdy+16);g.closePath();g.fill();
 g.strokeStyle=rim;g.lineWidth=2.2;g.beginPath();g.arc(hdx,hdy,16,-.9,.7);g.stroke();g.fillStyle='#ffd9a0';g.beginPath();g.ellipse(hdx+9,hdy-1,2.6,3.6,0,0,TAU);g.fill();
 // arms
 g.strokeStyle=dark;if(p.k==='hang'||p.k==='miss'&&p.u>.75||p.k==='climb'&&p.u<.6){const e=p.k==='miss'?(p.u-.75)*4:1;limb(shx,shy+6,lerp(shx+24,X(CLIPS.miss.S.find(s=>s.k==='climb').x0+34),e),lerp(shy,Y(CLIPS.miss.S.find(s=>s.k==='climb').y0-112),e),34,40,1,11,9);limb(shx-2,shy+6,hx,hy,28,28,1,11,9)}
 else limb(shx,shy+6,hx-10,hy+8,30,30,1,11,9);
 g.strokeStyle='#120d08';capsule(hx-26,hy+34,hx+2,hy-6,5);capsule(hx+2,hy-6,hx+10,hy-2,4)}

function lantern(c,t,X,Y){const L=lanternPos(c,t),pw=lampPower(c,t);const x=X(L.x),y=Y(L.y),hx=X(L.hx)+6,hy=Y(L.hy)-2;
 g.strokeStyle='#1a120a';g.lineWidth=2;g.beginPath();g.moveTo(hx,hy);g.lineTo(x,y-14);g.stroke();
 g.save();g.translate(x,y);g.rotate(-L.sw*.8);g.fillStyle='#1a0f07';g.fillRect(-11,-17,22,5);g.fillRect(-9,15,18,5);
 const q=g.createRadialGradient(0,0,0,0,0,18);q.addColorStop(0,'#fff6dc');q.addColorStop(.45,'#ffd07a');q.addColorStop(1,'#f08a24');g.fillStyle=q;g.beginPath();g.roundRect(-13,-13,26,29,8);g.fill();g.strokeStyle='rgba(60,25,5,.55)';g.lineWidth=1.6;for(const k of[-5,5]){g.beginPath();g.moveTo(k,-12);g.lineTo(k,15);g.stroke()}g.restore();
 g.globalCompositeOperation='lighter';glow(x,y,560*Math.sqrt(pw),'255,146,50',.34*pw);glow(x,y,190,'255,186,96',.55*Math.min(1.6,pw));glow(x,y,60,'255,236,190',.8);g.globalCompositeOperation='source-over'}

function platform(p,c,t,X,Y,L){const a=X(p.a),b=X(p.b),y=Y(p.y);if(b<-60||a>W+60)return;const lx=X(L.x);
 g.fillStyle='#050b12';g.beginPath();g.moveTo(a,y);g.lineTo(b,y);g.lineTo(b-8,y+26);let i=0;const n=Math.max(2,Math.round((b-a)/90));
 for(i=0;i<=n;i++){const q=lerp(b-14,a+14,i/n);g.lineTo(q,y+150+rnd(p.a+i*3)*170*(1-.0)+Math.sin(i/n*Math.PI)*260)}g.lineTo(a+8,y+26);g.closePath();
 const q=g.createLinearGradient(0,y,0,y+430);q.addColorStop(0,'#0a1722');q.addColorStop(.25,'#060e16');q.addColorStop(1,'rgba(4,9,15,.0)');g.fillStyle='#050b12';g.fill();g.fillStyle=q;g.fill();
 // stones
 g.save();g.clip();g.strokeStyle='rgba(120,170,190,.07)';g.lineWidth=2;for(let r=0;r<5;r++)for(let k=Math.floor((p.a)/120)-1;k<p.b/120+1;k++){const sx=X(k*120+(r%2)*60);if(sx<-140||sx>W+20)continue;g.strokeRect(sx,y+18+r*44,120,44)}
 const pw=lampPower(c,t);g.globalCompositeOperation='lighter';glow(lx,y+30,420,'255,140,50',.26*pw);g.globalCompositeOperation='source-over';g.restore();
 // cool moon rim then warm lantern rim
 g.fillStyle='rgba(132,196,214,.42)';g.fillRect(Math.max(a,-5),y-2,Math.min(b,W+5)-Math.max(a,-5),2.5);
 const r=g.createLinearGradient(lx-480,0,lx+480,0);r.addColorStop(0,'rgba(255,170,80,0)');r.addColorStop(.5,`rgba(255,196,116,${clamp(.95*pw)})`);r.addColorStop(1,'rgba(255,170,80,0)');g.fillStyle=r;const ra=Math.max(a,lx-480),rb=Math.min(b,lx+480);if(rb>ra)g.fillRect(ra,y-3,rb-ra,4);
 // grass
 for(let k=Math.ceil(p.a/17);k<p.b/17;k++){const wx=k*17+rnd(k)*9,sx=X(wx);if(sx<-20||sx>W+20||rnd(k*1.7)<.38||wx<p.a+4||wx>p.b-4)continue;const h=8+rnd(k*2.3)*20,b2=Math.sin(t*2.1+k)*3+6,d=Math.abs(sx-lx),w=clamp(1-d/420)*pw;g.strokeStyle=w>.05?`rgba(${lerp(18,255,w*.8)|0},${lerp(40,158,w*.8)|0},${lerp(50,70,w)|0},1)`:'#10242e';g.lineWidth=2;g.beginPath();g.moveTo(sx,y);g.quadraticCurveTo(sx+2,y-h*.6,sx+b2,y-h);g.stroke()}}

function post(wx,p,c,t,X,Y,lit){const x=X(wx),y=Y(p.y);if(x<-200||x>W+200)return;g.fillStyle='#050a10';g.fillRect(x-5,y-200,10,200);g.fillRect(x-5,y-200,56,7);g.fillRect(x+44,y-196,2,22);g.fillStyle=lit?'#ffc36a':'#132833';g.beginPath();g.roundRect(x+34,y-176,22,28,7);g.fill();if(lit){g.globalCompositeOperation='lighter';glow(x+45,y-162,150,'255,150,60',.42*lit);glow(x+45,y-162,34,'255,220,150',.6*lit);g.globalCompositeOperation='source-over'}}

function gate(c,t,X,Y){const x=X(GATE.x),y=Y(GATE.y)+30;const ZG=1.28;if(x<-700||x>W+700)return;const on=ss(0,.22,t-GATE.t),age=t-GATE.t;
 const col='#04090f';g.fillStyle=col;const w=226,h=540;
 g.save();g.translate(x,y);g.scale(ZG,ZG);g.translate(-x,-y);
 for(const s of[-1,1]){g.beginPath();g.moveTo(x+s*(w-22),y-h);g.lineTo(x+s*(w+16),y-h);g.lineTo(x+s*(w+30),y+520);g.lineTo(x+s*(w-34),y+520);g.closePath();g.fill()}
 g.beginPath();g.moveTo(x-w-120,y-h-52);g.quadraticCurveTo(x,y-h+10,x+w+120,y-h-52);g.lineTo(x+w+104,y-h+4);g.quadraticCurveTo(x,y-h+56,x-w-104,y-h+4);g.closePath();g.fill();g.fillRect(x-w-30,y-h+84,2*w+60,30);
 g.strokeStyle=on?`rgba(255,196,110,${.35+.6*on})`:'rgba(132,196,214,.42)';g.lineWidth=3;g.beginPath();g.moveTo(x-w-120,y-h-52);g.quadraticCurveTo(x,y-h+10,x+w+120,y-h-52);g.stroke();
 for(const s of[-1,1]){g.beginPath();g.moveTo(x+s*(w-22),y-h+114);g.lineTo(x+s*(w-34),y+520);g.stroke()}
 // hanging lanterns wake up when the runner clears the gate
 for(let i=0;i<7;i++){const q=(i-3)/3,lx=x+q*(w-52),dl=.05+Math.abs(q)*.32,e=ss(dl,dl+.16,age),sw=Math.sin(t*2+i)*4+Math.sin(age*8+i)*14*Math.exp(-Math.max(0,age)*2)*(age>0?1:0),ly=y-h+168+Math.abs(q)*-22+(i%2)*26;g.strokeStyle='#0b161e';g.lineWidth=2;g.beginPath();g.moveTo(lx,y-h+112);g.lineTo(lx+sw,ly-18);g.stroke();
  g.fillStyle=e?`rgb(${lerp(20,255,e)|0},${lerp(42,205,e)|0},${lerp(54,120,e)|0})`:'#142a36';g.beginPath();g.roundRect(lx+sw-15,ly-18,30,38,9);g.fill();if(e>0){g.globalCompositeOperation='lighter';glow(lx+sw,ly,210,'255,146,54',.5*e);glow(lx+sw,ly,46,'255,226,160',.75*e);g.globalCompositeOperation='source-over'}}
 g.restore();if(age>0){g.globalCompositeOperation='lighter';const cx=x,cy=Y(GATE.y)-330;glow(cx,cy,900,'255,150,60',.55*Math.exp(-age*2.2)+.10);
  for(const[k,sp]of[[0,1],[.07,.72]]){const a=age-k;if(a>0&&a<1.1){const r=1050*sp*(1-Math.pow(1-clamp(a/1.1),3));g.strokeStyle=`rgba(255,214,140,${.75*Math.pow(1-a/1.1,2)})`;g.lineWidth=26*(1-a/1.1)+2;g.beginPath();g.arc(cx,cy,r,0,TAU);g.stroke()}}
  for(let i=0;i<150;i++){const a=rnd(i)*TAU,sp=180+rnd(i+9)*780,life=.7+rnd(i+4)*2.2;if(age>life)continue;const d=sp*(1-Math.exp(-age*2.4))/2.4*2,px=cx+Math.cos(a)*d,py=cy+Math.sin(a)*d*.85+90*age*age*.5-30*age,al=Math.pow(1-age/life,1.3);g.fillStyle=`rgba(255,${170+rnd(i+2)*70|0},${80+rnd(i)*70|0},${al})`;const s=1.5+rnd(i+7)*4;g.beginPath();g.arc(px,py,s,0,TAU);g.fill()}
  g.globalCompositeOperation='source-over'}}

function embers(c,t,X,Y){g.globalCompositeOperation='lighter';for(let i=0;i<46;i++){const life=.7+rnd(i)*.8,q0=(t+rnd(i+90)*life),ph=q0%life,tb=t-ph;if(tb<0)continue;const L=lanternPos(c,tb),k=i*31+Math.floor(q0/life)*7,px=X(L.x)+(rnd(k)-.5)*30+(rnd(k)-.6)*150*ph,py=Y(L.y)+(rnd(k+5)-.5)*34-ph*(26+rnd(k+3)*60)+Math.sin(ph*9+k)*6,a=(1-ph/life);g.fillStyle=`rgba(255,${150+rnd(k)*80|0},70,${a*.85})`;g.beginPath();g.arc(px,py,1+rnd(k+1)*2.5*a,0,TAU);g.fill()}g.globalCompositeOperation='source-over'}
function dust(c,t,X,Y){for(const s of c.S){if(!['jump','leap'].includes(s.k))continue;const T=s.t0+s.d,a=t-T;if(a<0||a>.9)continue;const big=s.k==='leap'&&c===CLIPS.miss?2.1:1,x=X(s.x0+s.dx),y=Y(s.y0+s.dy);for(let i=0;i<16*big;i++){const d=(rnd(i+s.t0)*2-1)*150*big*(1-Math.exp(-a*5)),h=rnd(i*3+s.t0)*46*big*a*2,al=.3*Math.pow(1-a/.9,2),r=(10+rnd(i)*26)*(.5+a)*Math.sqrt(big);const q=g.createRadialGradient(x+d,y-h-6,0,x+d,y-h-6,r);q.addColorStop(0,`rgba(255,196,130,${al})`);q.addColorStop(1,'rgba(255,170,100,0)');g.fillStyle=q;g.fillRect(x+d-r,y-h-6-r,2*r,2*r)}
  if(big>1){g.globalCompositeOperation='lighter';for(let i=0;i<70;i++){const an=-Math.PI*rnd(i),sp=260+rnd(i+5)*560,life=.35+rnd(i+8)*.55;if(a>life)continue;const px=x+Math.cos(an)*sp*a,py=y-4+Math.sin(an)*sp*a*.8+900*a*a*.5;if(py>y)continue;g.strokeStyle=`rgba(255,${180+rnd(i)*60|0},110,${1-a/life})`;g.lineWidth=2.6;g.beginPath();g.moveTo(px,py);g.lineTo(px-Math.cos(an)*13,py-(Math.sin(an)*sp*.8+900*a)*.02);g.stroke()}g.globalCompositeOperation='source-over'}}}
function rubble(c,t,X,Y){if(c!==CLIPS.miss)return;const h=c.S.find(s=>s.k==='climb'),T=c.S.find(s=>s.k==='hang').t0,a=t-T;if(a<0||a>1.6)return;const x=X(h.x0+24),y=Y(h.y0-112);for(let i=0;i<18;i++){const d=i<9?0:.42;const b=a-d;if(b<0)continue;const px=x+(rnd(i)-.62)*110*b,py=y+10+rnd(i+3)*20+1300*b*b*.5-60*b;g.fillStyle='#0b1a24';const s=5+rnd(i+6)*11;g.save();g.translate(px,py);g.rotate(b*6*(rnd(i)-.5));g.fillRect(-s/2,-s/2,s,s*.8);g.strokeStyle='rgba(255,170,90,.5)';g.lineWidth=1.4;g.strokeRect(-s/2,-s/2,s,s*.8);g.restore()}}

function scaled(c,t,X,Y,Z){ // draw the character in world units so it grows with the camera
 const ox=X(0),oy=Y(0);g.save();g.translate(ox,oy);g.scale(Z,Z);const x=v=>v,y=v=>v;runner(c,t,x,y);lantern(c,t,x,y);g.restore()}
const FR=[0,1,2].map(k=>{const c=document.createElement('canvas');c.width=1000;c.height=460;const x=c.getContext('2d');x.filter='blur(7px)';x.strokeStyle='#02060a';x.lineCap='round';for(let j=0;j<11;j++){const a=-1.57+(j-5)*.17,l=190+rnd(j+k)*170;x.lineWidth=11;x.beginPath();x.moveTo(500+(j-5)*16,450);x.quadraticCurveTo(500+Math.cos(a)*l*.5+(j-5)*16,450-l*.6,500+Math.cos(a)*l+(j-5)*24,450+Math.sin(a)*l);x.stroke()}return c});
function world(c,t){const cm=cam(c,t),cx=cm.x-W/2,cy=cm.y;const Z=1.46;const X=x=>(x-cx-W/2)*Z+W*.5-60,Y=y=>(y-cy)*Z+H*.615;const L=lanternPos(c,t),pw=lampPower(c,t);
 const q=g.createLinearGradient(0,0,0,H);q.addColorStop(0,'#040a16');q.addColorStop(.42,'#0b2234');q.addColorStop(.72,'#1b4152');q.addColorStop(1,'#0c1f2b');g.fillStyle=q;g.fillRect(0,0,W,H);
 for(let i=0;i<150;i++){const x=((rnd(i)*2400-cx*.012)%2400+2400)%2400-200,y=rnd(i+40)*520;g.fillStyle=`rgba(200,230,240,${(.15+rnd(i+7)*.6)*(.7+.3*Math.sin(t*2+i))})`;g.fillRect(x,y,1.2+rnd(i)*1.6,1.2+rnd(i)*1.6)}
 const mx=W*c.moon-((cx-c.x0)*.012),my=250;g.globalCompositeOperation='lighter';glow(mx,my,620,'120,190,210',.32);g.globalCompositeOperation='source-over';const mq=g.createRadialGradient(mx-30,my-26,10,mx,my,118);mq.addColorStop(0,'#eaf6f4');mq.addColorStop(1,'#a9ccd2');g.fillStyle=mq;g.beginPath();g.arc(mx,my,112,0,TAU);g.fill();g.fillStyle='rgba(120,165,178,.22)';for(const[a,b,r]of[[-34,-18,24],[28,30,33],[36,-44,13],[-50,38,15]]){g.beginPath();g.arc(mx+a,my+b,r,0,TAU);g.fill()}
 ridge(cx,cy,.035,760,420,620,c.seed,'#244a5c','#2f6474','rgba(84,146,160,.36)');
 ridge(cx,cy,.075,830,400,470,c.seed+10,'#17384a','#1e4a5a','rgba(58,112,128,.40)');
 for(let k=Math.floor((cx*.15)/760)-1;k<(cx*.15+W)/760+1;k++)tower(k*760+rnd(k+c.seed)*330-cx*.15,900-cy*.05,.72+rnd(k*3)*.5,'#102c3b',.55);
 ridge(cx,cy,.15,900,300,390,c.seed+20,'#0f2a39','#123646','rgba(36,82,98,.5)');
 for(let k=Math.floor((cx*.34)/1080)-1;k<(cx*.34+W)/1080+1;k++)tower(k*1080+rnd(k*5+c.seed)*420-cx*.34,1010-cy*.12,1.15+rnd(k*7)*.6,'#0a1e2a',.85);
 ridge(cx,cy,.34,1010,210,300,c.seed+30,'#0a1d29','#0a202c','rgba(22,58,72,.55)');
 // drifting fog
 for(let i=0;i<7;i++){const x=((i*430+rnd(i)*200-cx*(.2+i*.05)+t*14)%2900+2900)%2900-450,y=690+i*46-cy*.1;const r=430;const f=g.createRadialGradient(x,y,0,x,y,r);f.addColorStop(0,'rgba(110,170,184,.13)');f.addColorStop(1,'rgba(110,170,184,0)');g.save();g.translate(0,y*.62);g.scale(1,.38);g.fillStyle=f;g.fillRect(x-r,y-r,2*r,2*r);g.restore()}
 g.globalCompositeOperation='lighter';glow(X(L.x),Y(L.y),860,'255,130,46',.10*pw);g.globalCompositeOperation='source-over';
 if(c===CLIPS.finish)gate(c,t,X,Y);
 for(const p of c.P){platform(p,c,t,X,Y,L);const len=p.b-p.a;if(len>330)for(let k=0;k*620+240<Math.min(len-60,4200);k++){const wx=p.a+240+k*620;const passed=pos(c,t).x>wx-20;let tp=0;post(wx,p,c,t,X,Y,passed?1:0)}}
 rubble(c,t,X,Y);embers(c,t,X,Y);scaled(c,t,X,Y,Z);dust(c,t,X,Y);
 // foreground silhouettes
 for(let k=Math.floor((cx*1.7)/1500)-1;k<(cx*1.7+W)/1500+1;k++){const x=k*1500+rnd(k)*700-cx*1.7;g.save();g.translate(x,H+135);g.transform(1,0,Math.sin(t*1.4+k)*.03,1,0,0);g.drawImage(FR[((k%3)+3)%3],-500,-450);g.restore()}
 const v=g.createRadialGradient(W/2,H*.52,520,W/2,H*.52,1200);v.addColorStop(0,'rgba(0,0,0,0)');v.addColorStop(1,'rgba(1,4,9,.72)');g.fillStyle=v;g.fillRect(0,0,W,H)}
function fmt(s){s=Math.max(0,s);const m=Math.floor(s/60),r=s-m*60;return`${m}:${(Math.floor(r*10+1e-6)/10).toFixed(1).padStart(4,'0')}`}
function timer(c,t){let v=c.time0+t;if(c.freeze)v=Math.min(v,c.freeze);return fmt(v)}
function hud(c,t){const s=timer(c,t),fr=c.freeze&&t>=GATE.t,a=t-GATE.t;let sc=1;if(fr)sc=1+.16*Math.exp(-a*5);
 const q=g.createLinearGradient(0,0,0,190);q.addColorStop(0,'rgba(2,6,11,.62)');q.addColorStop(1,'rgba(2,6,11,0)');g.fillStyle=q;g.fillRect(0,0,W,190);
 g.save();g.translate(W/2,96);g.scale(sc,sc);g.font='700 84px "JBM"';g.textAlign='center';g.textBaseline='middle';g.shadowColor='rgba(255,150,50,.75)';g.shadowBlur=fr?34+60*Math.exp(-a*4):18;g.fillStyle=fr&&a<.12?'#fff':'#ffb74d';g.fillText(s,0,0);g.restore();
 g.shadowBlur=0;g.font='700 24px "JBM"';g.textAlign='center';g.textBaseline='middle';try{g.letterSpacing='3px'}catch{}g.fillStyle='rgba(226,240,244,.86)';g.fillText(c.label+(c.delta?'   ':'') ,W/2-(c.delta?66:0),160);if(c.delta){const lw=g.measureText(c.label+'   ').width;g.fillStyle='#6fe0a8';g.fillText(c.delta,W/2+lw/2-2,160)}try{g.letterSpacing='0px'}catch{}
 g.fillStyle='rgba(226,240,244,.55)'}
window.META={LAND_T,GATE,CLIPS:Object.fromEntries(Object.entries(CLIPS).map(([k,c])=>[k,{dur:c.dur,time0:c.time0,S:c.S.map(s=>({k:s.k,t:s.t0,d:s.d}))}]))};
window.draw=(name,t,sub=3)=>{const c=CLIPS[name];if(sub<=1){world(c,t)}else{for(let i=0;i<sub;i++){world(c,Math.max(0,t+(i/sub)*(.5/30)));ag.globalAlpha=1/(i+1);ag.drawImage(cv,0,0)}g.drawImage(acc,0,0)}
 g.save();g.globalCompositeOperation='overlay';const ox=rnd(t*31)*256,oy=rnd(t*17)*256;for(let x=-ox;x<W;x+=256)for(let y=-oy;y<H;y+=256)g.drawImage(grainC,x,y);g.restore();hud(c,t)};
window.ready=document.fonts.load('700 84px "JBM"').then(()=>true);
