import sys,time;sys.path.insert(0,'.')
from filmlib2 import *
# Direct the plan + approve the build. Fresh project so the chat is empty.
f=Film('c'); p=f.p
def go(fn):
    fn(); time.sleep(.05); f.settle(6)
go(lambda:p.get_by_role('button',name='New project').first.click()); go(lambda:p.get_by_text('My media').click()); go(lambda:p.get_by_role('button',name='From library').click())
for _ in range(60):
    f.settle(1); time.sleep(.05)
    if p.locator('.media-tile').count()==3: break
for n in ('Run start','Near miss','Last gate'): p.locator('.media-tile').filter(has_text=n).click()
go(lambda:p.get_by_role('button',name='Add 3').click()); p.select_option('#ai-video-motion','full'); go(lambda:p.get_by_role('button',name='Create',exact=True).click())
for _ in range(120): f.settle(1); time.sleep(.02)
print('sources',f.ev("Object.keys(__S.sessions[7].source_index).length"))
A=9.0;T=lambda t:round((t-A)*30)
def until(t):
    n=T(t)-f.n
    if n>0: f.frame(n)
    elif n<0: print('LATE',t,n)
f.ev("window.__planMs=330"); ta=p.locator('#ai-chat-panel textarea'); tb=ta.bounding_box(); f.rects['composer']=[0,tb]
f.place(tb['x']+150,tb['y']+16); f.settle(4); f.rec(); f.frame(2); f.click(); 
for i,ch in enumerate('Make a 30-second recap. Open with the near miss.'):
    p.keyboard.type(ch)
    if i%2: f.frame()
f.rects['typed1']=[f.n,ta.bounding_box()]; until(10.12)
sb=f.rect('button[title=Send]'); f.rects['send']=[f.n,sb]; f.move(sb['x']+sb['width']/2,sb['y']+sb['height']/2,8); f.click(); print('send1',f.n/30+A)
until(11.0); print(f.ev("document.querySelectorAll('#ai-chat-panel ol li').length")); f.mark('card1','#ai-chat-panel ol'); f.mark('note','#ai-chat-panel .h-9')
f.move(tb['x']+150,tb['y']+16,14); until(12.1); f.click()
for i,ch in enumerate('Put the finish first.'):
    p.keyboard.type(ch); 
    if i%3!=2: f.frame()
until(12.7); f.move(sb['x']+sb['width']/2,sb['y']+sb['height']/2,6); f.click(); print('send2',f.n/30+A)
until(14.0); f.mark('card2','#ai-chat-panel ol'); print(p.locator('#ai-chat-panel ol').inner_text())
until(15.2); b=f.rect('button','Build this video'); f.rects['build']=[f.n,b]; f.move(b['x']+b['width']*.62,b['y']+b['height']*.62,26); until(17.0); f.cut('c')
# build: one click, then the working stage with visible cuts
f.ev("window.__turnMs=[520,420,420,420]"); f.rec(); f.click(); print('click build'); f.frame(1)
for i in range(110):
    f.frame()
    if f.ev("!!document.querySelector('hyperframes-player')"): print('result at',f.n); break
f.frame(50); f.cut('d'); json.dump(f.ev('__S'),open('stateC.json','w')); f.done()
