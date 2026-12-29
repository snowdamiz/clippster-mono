import sys;sys.path.insert(0,'.')
from filmlib2 import *
# Give it footage: film time 3.0-9.0 (180 frames)
f=Film('b'); T=lambda t:round((t-3.0)*30)
def until(t):
    n=T(t)-f.n
    if n>0: f.frame(n)
    elif n<0: print('LATE',t,n)
f.place(1010,360); f.show=1; f.settle(8); f.rec()
b=f.rect('button','New project',0); f.mark('newproject','button:has-text("New project")')
f.move(b['x']+b['width']*.55,b['y']+b['height']*.6,T(3.62)-f.n); until(3.66); f.click(); f.p.wait_for_timeout(60); f.ev('0'); f.frame(5)
m=f.p.get_by_text('My media').bounding_box(); f.move(m['x']+70,m['y']+22,T(4.38)-f.n); until(4.42); f.click(); f.frame(6)
f.mark('mymedia','[role=radio]:has-text("My media")') if f.p.locator('[role=radio]').count() else None
l=f.rect('button','From library'); f.rects['fromlib']=[f.n,l]; f.move(l['x']+l['width']*.5,l['y']+l['height']*.6,T(5.12)-f.n); until(5.16); f.click(); f.frame(3)
f.wait("document.querySelectorAll('.media-tile').length===3&&[...document.querySelectorAll('.media-tile div')].filter(d=>d.style.backgroundImage).length===3") if False else None
t=[f.p.locator('.media-tile').filter(has_text=n) for n in ('Run start','Near miss','Last gate')]
import time
for _ in range(40):
    if f.p.locator('.media-tile').count()==3: break
    time.sleep(.05); f.ev('window.__raf()')
print('tiles',f.p.locator('.media-tile').count(),f.n)
R=[x.bounding_box() for x in t]; f.rects['tiles']=[f.n,R]
for r,tt in zip(R,(5.72,6.0,6.28)):
    f.move(r['x']+r['width']*.55,r['y']+r['height']*.5,T(tt)-f.n); f.click()
a=f.rect('button','Add 3'); f.rects['add']=[f.n,a]; f.move(a['x']+a['width']*.5,a['y']+a['height']*.6,T(6.74)-f.n); until(6.78); f.click(); f.frame(5)
f.ev("document.querySelector('#ai-video-motion').classList.add('film-open')")
s=f.p.locator('#ai-video-motion').bounding_box(); f.rects['motion']=[f.n,s]; f.move(s['x']+s['width']*.72,s['y']+s['height']*.55,T(7.3)-f.n); until(7.34); f.click(); f.ev('window.__raise()'); f.frame(5)
o=f.p.locator('#ai-video-motion option').nth(2).bounding_box(); print('opt',o); f.rects['opt']=[f.n,o]
f.ev("document.querySelectorAll('#ai-video-motion option')[2].classList.add('film-hover')")
f.move(o['x']+o['width']*.5,o['y']+o['height']*.55,T(7.74)-f.n); until(7.78); f.click(); f.ev('window.__raise()'); f.frame(4)
print('val',f.ev("document.querySelector('#ai-video-motion').value"))
c=f.p.get_by_role('button',name='Create',exact=True).bounding_box(); f.rects['create']=[f.n,c]; f.move(c['x']+c['width']*.5,c['y']+c['height']*.6,T(8.6)-f.n); until(8.7333); f.click(); until(9.1)
f.cut('b'); f.done()
