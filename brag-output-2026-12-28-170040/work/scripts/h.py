import sys,time;sys.path.insert(0,'.')
from filmlib2 import *
# Deliver: export dialog, framing editor, both formats. Real dialog and framing editor; rendering is simulated by the harness.
f=Film('h','/ai-video/session?session=7',json.load(open('state3.json'))); p=f.p
def real(n=20):
    for _ in range(n): f.settle(1); time.sleep(.03)
f.wait("!!window.__player&&window.__player.ver"); real(); f.ev('window.__player.seek(6.6)'); real(5)
f.place(1250,150); f.settle(3); f.rec()
e=f.p.get_by_role('button',name='Export',exact=True).bounding_box(); f.rects['export']=[0,e]
f.move(e['x']+e['width']*.5,e['y']+e['height']*.6,12); f.frame(1); f.click(); f.frame(9); print('modal',f.n)
c=p.locator('label').filter(has_text='9:16').bounding_box(); f.rects['r916']=[f.n,c]; f.move(c['x']+7,c['y']+10,12); f.frame(1); f.click(); f.ring=0
b=p.get_by_role('button',name='Prepare video').bounding_box(); f.rects['prepare']=[f.n,b]; f.move(b['x']+b['width']*.5,b['y']+b['height']*.6,13); f.frame(3); f.ev("window.__renderMs=1000"); f.click(); f.cut('h1')
f.rec(); f.frame(40); print(p.locator('[role=dialog]').first.inner_text()[-200:]); f.cut('h2')
sb=p.get_by_role('button',name='Set framing'); 
for _ in range(60):
    if sb.count(): break
    real(1)
b=sb.bounding_box(); f.rec(); f.rects['setframing']=[0,b]; f.move(b['x']+b['width']*.5,b['y']+b['height']*.6,10); f.click(); f.frame(2); f.cut('h3')
real(40)
# seek to the title before the region is drawn (cut in the film)
bar=p.locator('[aria-label="Play"]').last.bounding_box(); y=bar['y']+bar['height']/2; pb=p.locator('div.group.relative.flex-1.cursor-pointer').first.bounding_box()
p.mouse.click(pb['x']+pb['width']*(7.3/27.6),pb['y']+pb['height']/2); real(40)
p.get_by_role('button',name='Add region').click(); real(6)
def drag(x0,y0,x1,y1):
    p.mouse.move(x0,y0); p.mouse.down(); 
    for i in range(1,9): p.mouse.move(x0+(x1-x0)*i/8,y0+(y1-y0)*i/8); f.settle(1)
    p.mouse.up(); real(3)
p.locator('[aria-label="Toggle aspect ratio lock"]').click(); real(3)
v=p.locator('.poi-source-panel video').bounding_box(); C=608/1920; R=lambda i:p.locator('.poi-region').nth(i).bounding_box(); print('video',v,'src',R(0),'out',R(1))
r=R(0); drag(r['x']+1,r['y']+1,v['x']+v['width']*(.5-C/2),v['y']); r=R(0); drag(r['x']+r['width']-1,r['y']+r['height']-1,v['x']+v['width']*(.5+C/2),v['y']+v['height']+1); print('src',R(0),'out',R(1)); real(20)
o=R(1); f.rects['out0']=[0,o]; f.rects['src']=[0,R(0)]; hx,hy=o['x']+o['width']/2,o['y']+o['height']-1
tb=p.locator('.poi-target-panel .relative.overflow-hidden').first.bounding_box(); f.rects['target']=[0,tb]
f.place(hx+60,hy+70); f.settle(3); f.rec(); f.move(hx,hy,8); p.mouse.down(); f.press=1; f.hold=1; f.frame(1); f.move(hx,tb['y']+tb['height']-1,16,arc=0); p.mouse.up(); f.hold=None; f.frame(6); real(10); f.shot('h_poi1.png'); print('out',R(1),tb)
ap=p.get_by_role('button',name='Apply configuration').bounding_box(); f.rects['apply']=[f.n,ap]; f.move(ap['x']+ap['width']*.5,ap['y']+ap['height']*.6,12); f.frame(1); f.click(); f.frame(6); f.cut('h4')
real(10); x=p.get_by_role('button',name='Export selected formats').bounding_box(); f.rec(); f.rects['exportsel']=[0,x]; f.move(x['x']+x['width']*.5,x['y']+x['height']*.6,10); f.frame(1); f.ev('window.__variantMs=500'); f.click(); f.frame(40); f.cut('h5'); f.shot('h_done.png')
print(json.dumps(f.ev('__variantArgs'))[:900]); f.done()
