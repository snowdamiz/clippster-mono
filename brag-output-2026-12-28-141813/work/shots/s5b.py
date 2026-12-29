from filmlib import *
import base64
db=json.load(open('db_s4.json')); sid=[r for r in db['rows'] if r['name']=='Silk'][0]['id']
f=Film('s5',to=f'/overlay-creator/edit/{sid}',db=db,t0='2026-12-28T10:36:00',feeds=True); f.settle(10)
f.feeds=False; f.p.locator('footer button').first.click(); f.settle(20); f.feeds=True
b=f.rect('header button','Recording Studio'); f.place(b['x']-230,b['y']+170); f.rec(); f.mark('stage','#stage')
f.to(b,11); f.click(1)
f.wait("!!document.querySelector('.studio-session')",60); 
for _ in range(12): f.paintfeeds(); f.settle(2); time.sleep(.05)
f.ring=0
f.shot('d.png'); print(f.ev('window.__errors'),f.ev('window.__router.currentRoute.value.fullPath'),f.ev("document.querySelectorAll('select').length"))
print('studio',f.n,'lib',f.ev("document.querySelector('[aria-label=\"Overlay library\"]').value")); f.frame(12)
f.mark('comp','.studio-preview__composite')
c=f.rect('button','Choose screen'); f.mark('choose','aside'); f.to(c,14,.4); f.click(1); time.sleep(.4)
print('screen',f.n); f.frame(12)
L=f.p.locator('[aria-label="Overlay library"]'); L.evaluate("e=>e.classList.add('film-open')")
b=L.bounding_box(); f.mark('lib','[aria-label="Overlay library"]'); f.to(b,12,.55); f.p.mouse.down(); f.p.mouse.up(); f.ev('()=>window.__raise()'); f.press=1; f.ring=.01; f.frame(5)
o=[(x.inner_text(),x.bounding_box()) for x in L.locator('option').all()]; print(o)
kit=[x for x in o if x[0]=='Silk kit'][0][1]; pr=[x for x in o if x[0]=='Silk'][0][1]
f.to(kit,8,.45); f.frame(3); f.to(pr,7,.4); f.click(4)
print('sel',[f.p.locator('fieldset select').nth(i).evaluate('e=>e.selectedOptions[0].text') for i in range(4)])
for i in range(1,4): f.mark('sel%d'%i,f'fieldset .x{i}') if False else None
f.rects['maps']=[f.n,f.p.locator('fieldset:has([aria-label="Overlay library"])').bounding_box()]
s=f.rect('button','Start recording'); f.frame(7); f.rects['start']=[f.n,s]; f.to(s,13,.6); f.click(0)
f.wait("document.body.innerText.includes('Stop recording')",60); print('rec',f.n); f.move(f.x-60,f.y-120,18); f.frame(40)
f.cut('s5'); f.shot('t5.png'); print('err',f.ev('window.__errors'))
f.done()
