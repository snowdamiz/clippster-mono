import sys,time,threading,http.server,functools
from playwright.sync_api import sync_playwright
page,out,frames,w,h=sys.argv[1],sys.argv[2],[int(x) for x in sys.argv[3].split(',')],int(sys.argv[4]),int(sys.argv[5])
if len(frames)==2: frames=list(range(*frames))
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(s,*a): pass
srv=http.server.ThreadingHTTPServer(('127.0.0.1',0),Q); threading.Thread(target=srv.serve_forever,daemon=True).start()
with sync_playwright() as pw:
    b=pw.chromium.launch(args=['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
    p=b.new_page(viewport={'width':w,'height':h}); p.on('pageerror',lambda e:print('ERR',str(e)[:400])); p.on('console',lambda m:print(m.text[:200]) if m.type=='error' else 0)
    p.goto(f'http://127.0.0.1:{srv.server_port}/{page}'); p.wait_for_function('window.ready',timeout=120000)
    t=time.time()
    for f in frames:
        p.evaluate('f=>window.render(f)',f); p.screenshot(path=f'{out}/{f%300:04d}.jpg',type='jpeg',quality=95)
    print(len(frames),time.time()-t)
