"""Turn captures into composition inputs: UI takes -> all-intra mp4, events -> js, timeline cuts -> finished export."""
import json,subprocess as sp,os,sys
R=os.path.abspath(os.path.join(os.path.dirname(__file__),'..'));U=R+'/assets/ui/';F=R+'/assets/footage/';X=R+'/assets/export/';os.makedirs(X,exist_ok=True)
sys.path.insert(0,R+'/scripts');takes=[t for t in ('podcast','director','sixteen') if os.path.exists(f'{U}{t}/events.json')]
for t in takes:
    o=f'{U}{t}.mp4'
    if not os.path.exists(o) or '--force' in sys.argv:
        sp.check_call(['ffmpeg','-y','-v','error','-framerate','60','-i',f'{U}{t}/%05d.jpg','-vf','scale=in_range=full:out_range=tv:out_color_matrix=bt709,format=yuv420p','-color_primaries','bt709','-color_trc','bt709','-colorspace','bt709','-c:v','libx264','-preset','ultrafast','-crf','11','-g','15',o])
E={t:json.load(open(f'{U}{t}/events.json')) for t in takes};st=json.load(open(F+'starts.json'))
CAMS=['host','guest','duo','reaction','gameplay','facecam','facecam2','wide','left','right','overhead','jib','profile','desk','backstage','detail']
if 'director' in E:
    # same strategy as client/src-tauri/src/multicam_export.rs: one input per original recording, frame-exact select, interleave
    cuts=E['director']['cuts'];fps=30;end=cuts[-1]['start']+cuts[-1]['dur'];cams={}
    for c in cuts:cams.setdefault(c['id'],dict(off=c['trim']-c['start'],r=[]))['r'].append((round(c['start']*fps),round((c['start']+c['dur'])*fps)))
    a=[];g=[];lab=''
    for i,(c,v) in enumerate(cams.items()):
        a+=['-i',F+c+'.mp4'];sel='+'.join(f'between(n,{x},{y-1})' for x,y in v['r']);g.append(f"[{i}:v]trim=start={v['off']}:duration={end},setpts=PTS-STARTPTS,fps={fps},select='{sel}',scale=1920:1080:flags=lanczos,setsar=1,format=yuv420p[a{i}]");lab+=f'[a{i}]'
    g.append(f'{lab}interleave=nb_inputs={len(cams)}:duration=longest,settb=1/{fps},setpts=N[v]')
    n=len(cams);g.append(f'[{n}:a]atrim=start={28/30}:duration={end},asetpts=PTS-STARTPTS[m]')
    if not os.path.exists(X+'after-hours-export.mp4') or '--force' in sys.argv:sp.check_call(['ffmpeg','-y','-v','error',*a,'-i',F+'mix.wav','-filter_complex',';'.join(g),'-map','[v]','-map','[m]','-r','30','-c:v','libx264','-preset','veryfast','-crf','10','-g','15','-color_primaries','bt709','-color_trc','bt709','-colorspace','bt709','-c:a','aac','-b:a','192k','-movflags','+faststart',X+'after-hours-export.mp4'])
    print('export',[(c['id'],round(c['start'],2)) for c in cuts])
    b=[c['start'] for c in cuts]  # excerpts straddle real edit points: [film start, length, sequence time]
    EX=[[33,1,b[2]-.5],[34,.75,b[3]-.5],[34.75,1.25,b[5]-.25],[36,.6,b[6]]]
else:EX=[]
js='window.EVENTS='+json.dumps(E)+';\nif(EVENTS.sixteen){EVENTS.sixteen.seq=(t)=>t<3?6.4+t:t<3.9?null:11.6+(t-3.9);EVENTS.sixteen.seq.origin=1;}\n'
js+=f'window.STARTS={json.dumps(st)};\nwindow.CAMS={json.dumps(CAMS)};\nwindow.EXCERPTS={json.dumps(EX)};\nwindow.TIMELINE={{podcast:{{x0:.1485,w:.6808,dur:20.03}}}};\n'
open(R+'/compositions/data.js','w').write(js)
def page(name,W,H,v):
    vars=''
    open(f'{R}/{name}','w').write(f'''<!doctype html>
<html lang="en"><head><meta charset="utf-8"><title>Clippster Multicam</title><meta name="viewport" content="width={W}, height={H}"><link rel="stylesheet" href="compositions/film.css"><style>#root{{width:{W}px;height:{H}px}}</style></head>
<body><div id="root" data-composition-id="film" data-start="0" data-duration="40" data-width="{W}" data-height="{H}" data-fps="60">
<audio id="score" src="assets/music/clippster-multicam-mix.wav" data-start="0" data-duration="40" data-track-index="99" data-volume="1"></audio>
</div>
<script src="assets/web/gsap.min.js"></script><script src="compositions/data.js"></script><script src="compositions/waves.js"></script><script src="compositions/film.js"></script>
<script>buildFilm({{id:'film',W:{W},H:{H},vertical:{str(v).lower()}}});</script></body></html>
''')
page('index.html',1920,1080,False);page('vertical.html',1080,1920,True)
