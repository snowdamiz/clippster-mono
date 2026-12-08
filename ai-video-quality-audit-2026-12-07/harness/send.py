"""Send one emulated model turn: python3 send.py turn.json  (calls: [{name, arguments}] ; content:@file loads authored files)."""
import json, sys, urllib.request, os
spec = json.load(open(sys.argv[1]))
calls = []
for i, c in enumerate(spec['calls']):
    args = c['arguments']
    if isinstance(args.get('content'), str) and args['content'].startswith('@'):
        args['content'] = open(args['content'][1:]).read()
    if isinstance(args.get('document'), str) and args['document'].startswith('@'):
        args['document'] = json.load(open(args['document'][1:]))
    calls.append({'id': f"call_{os.path.basename(sys.argv[1])}_{i}", 'name': c['name'], 'arguments': args})
req = urllib.request.Request('http://127.0.0.1:7788/turn', data=json.dumps({'calls': calls}).encode(), method='POST')
out = json.loads(urllib.request.urlopen(req, timeout=900).read())
for r in out.get('results', []):
    print('---', r['id']); print(r['content'][:4000])
    for im in r.get('images') or []: print('  IMG', im['label'], im['file'])
print('turn', out.get('turn'), 'progress', out.get('progress'), out.get('error', ''))
