# render plates until the call's time budget is spent: python render_plates.py blend outdir budget_s names kinds
import subprocess,sys,os,time
b,o,bud,names,kinds=sys.argv[1:];t0=time.time();last=110
for k in kinds.split(','):
    for n in names.split(','):
        f=f'{o}/{n}_{k}.exr' if n!='probe' else f'{o}/probe_desk_{k}.exr'
        if os.path.exists(f):continue
        if time.time()-t0+last>float(bud):print('budget',flush=True);sys.exit()
        t=time.time();subprocess.run([sys.executable,os.path.join(os.path.dirname(os.path.abspath(__file__)),'plates.py'),b,o,n,k],stdout=subprocess.DEVNULL,stderr=subprocess.STDOUT);last=time.time()-t if n!='probe' else 60;print(n,k,round(last,1),flush=True)
