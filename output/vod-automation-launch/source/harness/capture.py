import json,re
from playwright.sync_api import sync_playwright
OUT='/home/claude/work/snap/';import os;os.makedirs(OUT,exist_ok=True)
SER=r'''(sel)=>{const el=typeof sel==='string'?document.querySelector(sel):sel;if(!el)return null;
 const c=el.cloneNode(true);const A=[el,...el.querySelectorAll('*')],B=[c,...c.querySelectorAll('*')];
 A.forEach((a,i)=>{const b=B[i];if(a.tagName==='CANVAS'&&a.width){const im=document.createElement('img');im.src=a.toDataURL();im.className=a.className;im.setAttribute('style',a.getAttribute('style')||'');b.replaceWith(im)}
 if(a.tagName==='INPUT'){b.setAttribute('value',a.value)} if(a.scrollLeft)b.dataset.sl=a.scrollLeft;});
 return c.outerHTML.replace(/<!--[\s\S]*?-->/g,'')}'''
def fulfill(route): 
    route.fulfill(path='/home/claude/work/frames/gameplay.mp4',content_type='video/mp4',headers={'Access-Control-Allow-Origin':'*'})
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome')
    def page(view,h=648):
        pg=b.new_page(viewport={'width':1280 if view=='project' else 1152,'height':h},device_scale_factor=1.5);pg.route(re.compile('localhost:5999'),fulfill)
        pg.goto(f'http://127.0.0.1:5199/film.html?view={view}');pg.wait_for_function('window.__ready');pg.wait_for_timeout(3500);return pg
    def save(pg,n,sel=None):
        pg.screenshot(path=OUT+n+'.png')
        if sel: open(OUT+n+'.html','w').write(pg.evaluate(SER,sel) or 'NULL')
    pg=page('creators')
    save(pg,'creators','#app')
    css=pg.evaluate('[...document.styleSheets].map(s=>{try{return [...s.cssRules].map(r=>r.cssText).join("\\n")}catch(e){return ""}}).join("\\n")')
    open(OUT+'app.css','w').write(css)
    card=pg.locator('article').first
    pg.set_viewport_size({'width':1152,'height':980});pg.wait_for_timeout(300)
    card.get_by_text('Set up').click();pg.wait_for_timeout(900)
    D='[role=dialog]'
    H=lambda:print(pg.evaluate("(()=>{const r=document.querySelector('[role=dialog]').getBoundingClientRect();return [r.width,r.height]})()"))
    pg.mouse.move(5,5);H();save(pg,'d0_off',D)
    pg.get_by_label('Channel').click();pg.wait_for_timeout(400);save(pg,'m_channel','[role=listbox]')
    print(pg.evaluate("(()=>{const r=document.querySelector('[role=listbox]').getBoundingClientRect(),d=document.querySelector('[role=dialog]').getBoundingClientRect();return [r.x-d.x,r.y-d.y,r.width,r.height]})()"))
    pg.get_by_role('option').nth(1).click();pg.wait_for_timeout(300)
    pg.get_by_label('Download the latest VOD now').click();pg.wait_for_timeout(300);save(pg,'d1_now',D)
    pg.get_by_label('Run AI clip detection').click();pg.wait_for_timeout(500);pg.mouse.move(5,5);H();save(pg,'d2_detect',D)
    pos="(()=>{const r=document.querySelector('[role=listbox]').getBoundingClientRect(),d=document.querySelector('[role=dialog]').getBoundingClientRect();return [r.x-d.x,r.y-d.y,r.width,r.height]})()"
    pg.get_by_label('Detection prompt').click();pg.wait_for_timeout(400);print(pg.evaluate(pos));save(pg,'m_prompt','[role=listbox]')
    pg.get_by_role('option',name='Gaming').click();pg.wait_for_timeout(300);save(pg,'d3_prompt',D)
    pg.get_by_label('Detection range').click();pg.wait_for_timeout(400);print(pg.evaluate(pos));save(pg,'m_range','[role=listbox]')
    pg.get_by_role('option',name='Entire').click();pg.wait_for_timeout(400);pg.mouse.move(5,5);H();save(pg,'d4_entire',D)
    pg.get_by_label('Hours of footage').fill('6');pg.wait_for_timeout(200);save(pg,'d5_six',D)
    pg.get_by_label('Auto-stop detection').last.click();pg.wait_for_timeout(300);H();save(pg,'d6_uncapped',D)
    pg.keyboard.press('Escape');pg.wait_for_timeout(500);pg.evaluate('document.activeElement.blur()')
    pg.set_viewport_size({'width':1152,'height':648})
    pg.evaluate("__enable({channel:'emberlanes_demo',platform:'kick',promptId:'x',range:'entire',minutes:60,stopAfterHours:4})");pg.wait_for_timeout(400);save(pg,'card_on','article')
    pg.close()
    pg=page('download');save(pg,'download','#dl > div');pg.close()
    pg=page('project',800);
    for _ in range(9):
        z=pg.get_by_title('Zoom in');z.click();pg.wait_for_timeout(150)
        print(pg.evaluate("document.querySelector('.timeline-content-wrapper').style.width"))
        if float(pg.evaluate("document.querySelector('.timeline-content-wrapper').style.width.replace('%','')"))>=195: break
    pg.evaluate("document.querySelector('.timeline-content-wrapper').parentElement.scrollLeft=0");pg.wait_for_timeout(900);pg.mouse.move(5,5);save(pg,'project0','.workspace-dialog')
    pg.locator('[data-media-panel] h5').first.click();pg.wait_for_timeout(1500);pg.mouse.move(5,5);pg.wait_for_timeout(300);save(pg,'project','.workspace-dialog')
    css2=pg.evaluate('[...document.styleSheets].map(s=>{try{return [...s.cssRules].map(r=>r.cssText).join("\\n")}catch(e){return ""}}).join("\\n")');open(OUT+'app2.css','w').write(css2)
    print(pg.evaluate('(window.__errors||[]).slice(0,3)'))
