from filmlib import *
db=json.load(open('db_s4.json')); sid=[r for r in db['rows'] if r['name']=='Silk'][0]['id']
f=Film('lt',to=f'/studio/record/session?overlay={sid}%26scene=4',db=db,live=True); time.sleep(1.5)
f.ev('()=>{window.__live=1}')
f.ev('''()=>{let i=0;window.__pump=setInterval(()=>{i=(i+3)%300;const n=String(i).padStart(4,'0');__paintFeed('camera','/feed/cam/'+n+'.jpg');__paintFeed('screen','/feed/scr/'+n+'.jpg')},100)}''')
f.p.locator('button',has_text='Choose screen').click(); time.sleep(1.5)
f.p.locator('button',has_text='Start recording').click(); time.sleep(6); f.p.locator('button',has_text='Stop recording').click(); time.sleep(3)
print(f.ev("document.body.innerText.includes('Save recording')"), f.ev('window.__errors')); f.done()
