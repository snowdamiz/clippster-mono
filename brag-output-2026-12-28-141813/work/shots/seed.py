from filmlib import *
f=Film('seed',db={'seq':0,'rows':[]})
print('access',f.ev('window.__access'))
f.ev('''async()=>{const {templates,clone}=__kits;window.__latency=0;
 for(const [name,k,kit,ago] of [['Boss Rush Tuesday',5,false,52],['Late Night Sessions',12,false,30],['Winter Fundraiser',16,false,26],['Studio Diary',4,false,3]]){
  const t=clone(templates[k]);const r=await new Promise(async(ok,no)=>{try{ok(await __lib.saveOverlay({id:null,name,kit,state:{...t,sel:-1}}))}catch(e){no(e)}});
  const row=__db.rows.find(x=>x.id===r.id);row.updated_at=new Date(Date.now()-ago*36e5).toISOString()}
 localStorage.setItem('film_db',JSON.stringify(__db))}''') if False else None
f.p.evaluate('''()=>{window.__done=0;(async()=>{const {templates,clone}=__kits;window.__latency=0;
 for(const [name,k,ago] of [['Boss Rush Tuesday',5,27],['Late Night Sessions',12,25],['Winter Fundraiser',16,23],['Studio Diary',4,21]]){
  const t=clone(templates[k]);const r=await __lib.saveOverlay({id:null,name,kit:false,state:{...t,sel:-1}});
  __db.rows.find(x=>x.id===r.id).updated_at=new Date(Date.now()-ago*36e5).toISOString()}
 window.__done=1})()}''')
f.wait('window.__done')
json.dump(f.db(),open('db_seed.json','w')); f.done()
f=Film('t',db=json.load(open('db_seed.json'))); f.settle(20); f.shot('t_projects.png'); f.done()
