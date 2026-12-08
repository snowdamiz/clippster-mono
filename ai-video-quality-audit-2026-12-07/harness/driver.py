"""Persistent driver: keeps the trial page open; one HTTP POST per emulated model turn.
POST /setup  {name, config}    POST /turn {calls:[{id,name,arguments}]}    POST /finalize    POST /render {out}
Every turn is appended to trials/<name>/transcript.jsonl; stills are saved as JPEGs for review."""
import json, base64, os, sys, time
from http.server import BaseHTTPRequestHandler, HTTPServer
from playwright.sync_api import sync_playwright

ROOT = '/home/claude/audit/trials'
state = {'name': None, 'turn': 0}
p = sync_playwright().start()
b = p.chromium.launch(executable_path='/usr/bin/google-chrome')
pg = b.new_page()
pg.set_default_timeout(900000)
pg.on('pageerror', lambda e: print('PAGEERROR', e, flush=True))
pg.goto('http://localhost:1420/stage/trial.html'); pg.wait_for_function('window.__trial && window.__trial.ready')

def log(entry):
    d = f"{ROOT}/{state['name']}"; os.makedirs(d, exist_ok=True)
    with open(f'{d}/transcript.jsonl', 'a') as f: f.write(json.dumps(entry) + '\n')

class H(BaseHTTPRequestHandler):
    def do_POST(self):
        body = json.loads(self.rfile.read(int(self.headers['Content-Length'])) or b'{}')
        try:
            if self.path == '/setup':
                state['name'] = body['name']; state['turn'] = 0
                os.makedirs(f"{ROOT}/{body['name']}/stills", exist_ok=True)
                out = pg.evaluate('(c) => window.__trial.setup(c)', body['config'])
                log({'kind': 'setup', 'config': body['config'], 'context': out})
            elif self.path == '/turn':
                state['turn'] += 1; t0 = time.time()
                out = pg.evaluate('(c) => window.__trial.run(c)', body['calls'])
                for r in out['results']:
                    paths = []
                    for k, img in enumerate(r.get('images') or []):
                        fp = f"{ROOT}/{state['name']}/stills/t{state['turn']:02d}-{k:02d}.jpg"
                        open(fp, 'wb').write(base64.b64decode(img['data'])); paths.append({'label': img['label'], 'file': fp})
                    if r.get('images'): r['images'] = paths
                log({'kind': 'turn', 'turn': state['turn'], 'calls': body['calls'], 'results': out['results'], 'progress': out['progress'], 'seconds': round(time.time() - t0, 1)})
                out['turn'] = state['turn']
            elif self.path == '/finalize':
                out = pg.evaluate('() => window.__trial.finalize()')
                log({'kind': 'finalize', 'out': {k: v for k, v in out.items() if k != 'files'}})
                d = f"{ROOT}/{state['name']}"
                json.dump(out['document'], open(f'{d}/document.json', 'w'), indent=1)
                os.makedirs(f'{d}/files', exist_ok=True)
                for k, v in out['files'].items(): open(f"{d}/files/{os.path.basename(k)}", 'w').write(v)
            elif self.path == '/render':
                out = pg.evaluate('(o) => window.__trial.render(o)', body['out'])
                log({'kind': 'render', 'out': out})
            else:
                out = {'error': 'unknown'}
            code = 200
        except Exception as e:
            out = {'error': str(e)}; code = 500
        data = json.dumps(out).encode()
        self.send_response(code); self.send_header('Content-Type', 'application/json'); self.end_headers(); self.wfile.write(data)
    def log_message(self, *a): pass

print('driver on 7788', flush=True)
HTTPServer(('127.0.0.1', 7788), H).serve_forever()
