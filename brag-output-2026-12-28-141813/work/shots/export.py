from filmlib import *
db=json.load(open('db_s4.json')); sid=[r for r in db['rows'] if r['name']=='Silk'][0]['id']
f=Film('exp',to=f'/overlay-creator/edit/{sid}',db=db,live=True)
time.sleep(1); f.p.locator('header button',has_text='Export pack').click(); time.sleep(.5)
f.p.locator('dialog button',has_text='Download entire pack').click(); t=time.time(); log=[]
while time.time()-t<5400:
    time.sleep(2); m=f.p.locator('dialog [role=status]').inner_text() if f.p.locator('dialog [role=status]').count() else ''
    pr=f.p.locator('dialog progress'); v=pr.get_attribute('value') if pr.count() else None
    if not log or log[-1][1:]!=[v,m]: log.append([round(time.time()-t),v,m]); json.dump(log,open('export_log.json','w'))
    if m=='Exported' or 'cancel' in m or 'rror' in m: break
print(log[-1], f.ev('window.__errors')); f.done()
