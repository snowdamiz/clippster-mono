from filmlib import *
db=json.load(open('db_s4.json'))
f=Film('s6',db=db,t0='2026-12-28T10:48:00'); f.settle(15)
t=f.rect('.card-grid button',i=0); f.place(t['x']+470,t['y']+330); f.rec(); f.mark('tile','.card-grid button'); f.to(t,12,.55,.6); f.click(1)
f.wait("!!document.querySelector('#stage')",60); print('editor',f.n); f.mark('stage','#stage')
vm=lambda js:f.ev("a=>{const v=document.querySelector('.overlay-editor').__vueParentComponent.proxy;return (%s)}"%js)
f.frame(6)
e=f.rect('header button','Export pack'); f.to(e,11); f.click(6); f.mark('dialog','dialog')
d=f.rect('dialog button','Download entire pack'); f.to(d,10,.6); f.click(2); print('dl',f.n)
for tgt in [0,1,3,6,10,15,21,28,35,43,51,59,66,73,79,85,90,94,97,99]:
    t0=time.time()
    while vm('v.exportProgress')<tgt and vm('v.busy'):
        f.p.clock.run_for(20); time.sleep(.004)
        if time.time()-t0>400: raise SystemExit('stuck')
    f.frame(1)
while vm('v.busy'): f.p.clock.run_for(20); time.sleep(.01)
print('exported',f.n,vm('v.notice')); f.frame(10); f.cut('s6'); f.shot('t6.png'); f.done()
