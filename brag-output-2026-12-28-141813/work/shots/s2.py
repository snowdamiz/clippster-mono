from filmlib import *
# Shot 2a (3.0-5.45s): projects -> new project -> starter.  2b (5.45-8.0): kits gallery -> Animated -> Silk
f=Film('s2',db=json.load(open('db_seed.json')))
f.settle(10); f.place(760,520); f.rec()
nb=f.rect('button',' New project'); 
f.to(nb,11); f.click(5)                                    # ~0.6
f.type('Silk',1,2); f.frame(1)
b=f.rect('button','Create project'); f.to(b,7,.5,.55); f.click(3)
f.wait("!!document.querySelector('.choices')",40)
c=[f.rect('.choices button',i=i) for i in range(3)]
f.mark('choices','.choices')
print('starter at',f.n)
f.to(c[0],8,.5,.6); f.frame(6); f.to(c[1],8,.5,.6); f.frame(9); f.to(c[2],9,.5,.6); f.frame(2); print('kits click',f.n); f.click(3)
print('gallery open',f.n)
f.frame(3)
g="document.querySelector('.gallery')"
hx,hy=f.x,f.y
total=f.ev(g+'.scrollHeight-'+g+'.clientHeight'); print('scroll',total)
a=f.rect('.cats button','Animated')
def scr(i,n=30): f.ev('y=>{%s.scrollTop=y}'%g, 1180*ease(i/n))
f.move(a['x']+a['width']/2,a['y']+a['height']/2,30,scr)
f.click(6); print('animated',f.n)
f.mark('gallery','.gallery')
s=f.rect('.gallery .card',i=0); f.to(s,11,.5,.55); f.frame(4); print('silk click',f.n); f.click(10)
f.ff.stdin.close();f.ff.wait();os.replace('shots/s2.tmp.mp4','shots/s2.mp4');json.dump({'frames':f.n,'cursor':f.log,'rects':f.rects},open('shots/s2.json','w'));f.ff=None
f.p.keyboard.press('Control+s')
f.settle(30)
assert any(r['name']=='Silk' for r in f.db()['rows']);json.dump(f.db(),open('db_s2.json','w'))
f.done()
