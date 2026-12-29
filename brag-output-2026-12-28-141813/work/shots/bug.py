from filmlib import *
db=json.load(open('db_s4.json'))
f=Film('bug',to='/overlay-creator/edit/5',db=db,live=True); time.sleep(1)
f.p.locator('aside').last.locator('button',has_text='Design').first.click(); time.sleep(.3)
w=f.p.locator('[aria-label="Border width"]')
for playing in (False,True):
    if playing: f.p.locator('footer button').first.click(); time.sleep(.5)
    w.click(); f.p.keyboard.press('Control+a'); f.p.keyboard.type('20',delay=120); time.sleep(.4); typed=w.input_value(); f.p.keyboard.press('Tab'); time.sleep(.4)
    print('playing',playing,'after typing 20 field shows',typed,'committed',f.ev("document.querySelector('.overlay-editor').__vueParentComponent.proxy.scene.layers[0].borderSize"))
    f.p.locator('header button').nth(1).click(); time.sleep(.2)
f.done()
