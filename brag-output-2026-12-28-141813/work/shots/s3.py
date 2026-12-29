from filmlib import *
import sys
db=json.load(open('db_s2.json')); sid=[r for r in db['rows'] if r['name']=='Silk'][0]['id']
f=Film('s3',to=f'/overlay-creator/edit/{sid}',db=db,t0='2026-12-28T10:27:00'); f.settle(15)
def stage(x,y): b=f.rect('#stage'); return b['x']+x*b['width']/1920,b['y']+y*b['height']/1080
def vm(js): return f.ev("a=>{const v=document.querySelector('.overlay-editor').__vueParentComponent.proxy;return (%s)}"%js)
def play(on):
    if vm('v.playing')!=on: f.p.locator('footer button').first.click()
f.p.locator('.strip button',has_text='Split view').click(); f.settle(5)
# off-camera prep, all through the real controls: Guest caption -> SCREEN
f.p.mouse.click(*stage(1418,514)); f.settle(3)
t=f.p.locator('fieldset input[maxlength="120"]'); t.fill('SCREEN'); t.press('Enter'); t.blur(); f.settle(3)
f.p.keyboard.press('Escape'); f.settle(2)
print([ (l['name'],l['txt']) for l in vm('JSON.parse(JSON.stringify(v.scene.layers))')])
play(True); f.settle(10)
# a) type show title, drag the corner handle
f.place(*stage(1240,560)); f.rec()
f.move(*stage(1050,92),9); f.click(1)
t=f.p.locator('fieldset input[maxlength="120"]'); b=t.bounding_box()
f.mark('stage','#stage'); f.mark('text','fieldset input[maxlength="120"]')
t.click(click_count=3); 
f.show=1
for i in range(1,9): t.fill('Wave Lab'[:i]); t.dispatch_event('change'); f.frame(1)
q=vm("(()=>{const b=v.box(v.layer);return [b.x,b.y,b.w,b.h]})()"); 
f.move(*stage(q[0]+q[2],q[1]+q[3]),8)
f.p.mouse.down(); f.press=1; f.hold=1; f.ring=.01; f.frame(2)
gx,gy=stage(q[0]+q[2]*1.42,q[1]+q[3]*1.42); f.move(gx,gy,13,arc=0); 
gx,gy=stage(q[0]+q[2]*1.16,q[1]+q[3]*1.16); f.move(gx,gy,9,arc=0)
f.hold=None; f.p.mouse.up(); f.frame(5)
f.cut('s3a'); f.shot('t3a.png')
l=vm('JSON.parse(JSON.stringify(v.layer))'); print(l['x'],l['y'],l['z'])
# off-camera: centre X, then three position keys (0, 5, 10 s) with the real Set key control
f.p.locator('button',has_text='Center X').click(); f.settle(2)
rng=f.p.locator('footer input[type=range]')
def key(tm,y):
    rng.fill(str(tm)); f.settle(1)
    n=f.p.locator('fieldset .row label',has_text='Y').locator('input[type=number]').first; n.fill(str(y)); n.press('Tab'); f.settle(1)
    f.p.locator('fieldset button',has_text='key').first.click(); f.settle(2)
y=round(l['y']); y=92
for tm,yy in ((0,y),(5,y+12),(10,y)): key(tm,yy)
print(vm('JSON.parse(JSON.stringify(v.layer.keys))'))
rng.fill('2'); play(True); f.settle(4)
# b) pack accent, border width for all scenes
f.p.locator('aside').last.evaluate('e=>e.scrollTop=0'); f.settle(3)
sw=f.rect('button[title="#ada4fb"]'); f.place(sw['x']-190,sw['y']+150); f.rec()
f.mark('swatch','button[title="#ada4fb"]'); f.to(sw,9); f.click(9)
f.cut('s3b'); f.shot('t3b.png')
f.p.locator('aside').last.locator('button',has_text='Design').first.click(); f.settle(2)
f.p.locator('aside').last.locator('select').first.select_option(label='All scenes'); f.settle(2)
f.p.locator('aside').last.evaluate('e=>e.scrollTop=220'); play(False); f.settle(3)
w=f.p.locator('[aria-label="Border width"]'); b=w.bounding_box(); print(b)
f.place(b['x']-60,b['y']+110); f.rec(); f.mark('bw','[aria-label="Border width"]')
f.to(b,7,.4); f.click(1); w.press('Control+a'); 
for v_ in (8,10,12): w.fill(str(v_)); w.dispatch_event('change'); f.frame(3)
f.frame(7); f.cut('s3c'); f.shot('t3c.png'); w.blur()
# c) save as kit
kb=f.rect('header button','Save as kit'); f.place(kb['x']-120,kb['y']+210); f.rec()
f.to(kb,8); f.click(5); f.mark('dialog','dialog')
sb=f.rect('dialog button','Save kit'); f.to(sb,8); f.click(9)
f.cut('s3d'); f.shot('t3d.png')
f.p.keyboard.press('Control+s'); f.settle(30)
play(True); f.p.locator('nav button').first.click(); f.settle(10)
a=f.rect('.cats button','My kits'); f.place(a['x']-150,a['y']+60); f.rec(); f.to(a,7); f.click(3); f.mark('card','.gallery .card'); c=f.rect('.gallery .card'); f.to(c,8,.5,.45); f.frame(8); f.cut('s3e'); f.shot('t3e.png')
f.p.locator('dialog button').first.click(); f.settle(5); f.p.keyboard.press('Control+s'); f.settle(30)
print([(r['name'],r['kit'],r['revision']) for r in f.db()['rows']]); json.dump(f.db(),open('db_s3.json','w')); f.done()
