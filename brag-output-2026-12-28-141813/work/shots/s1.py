from filmlib import *
db=json.load(open('db_s4.json')); sid=[r for r in db['rows'] if r['name']=='Silk'][0]['id']
f=Film('s1',to=f'/overlay-creator/edit/{sid}',db=db,t0='2026-12-28T10:40:00'); f.settle(15)
b=f.rect('#stage'); f.p.mouse.click(b['x']+500*b['width']/1920,b['y']+514*b['height']/1080); f.settle(4)
r=f.p.locator('footer input[type=range]'); r.fill('3'); f.settle(3); q=r.bounding_box()
W0=q['width']-16; f.place(q['x']+8+W0*.3,q['y']+q['height']/2); f.frame(2); f.p.mouse.down(); f.rec(); f.mark('stage','#stage')
for i in range(75):
    f.x+=W0/300; f.p.mouse.move(f.x,f.y); f.frame()
f.p.mouse.up(); f.cut('s1'); f.shot('t1.png'); f.done()
