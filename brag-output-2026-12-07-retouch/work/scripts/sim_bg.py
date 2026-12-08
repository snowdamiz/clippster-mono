"""Exact numpy port of useImageBackgroundEraser.eraseDab (for choosing settings only;
the film uses the real editor's output)."""
import numpy as np, math
from PIL import Image
def falloff(d, r, hard, op):
    if d > r: return 0
    inner = r*hard; c = 1
    if hard < 0.99 and d > inner: c = 1-(d-inner)/max(0.001, r-inner)
    return c*op
def dab(D, cx, cy, r, hard, op, tol, sampling, limits, st):
    h, w = D.shape[:2]; maxd = tol*tol
    sx = min(w-1, max(0, round(cx))); sy = min(h-1, max(0, round(cy)))
    if sampling == 'once' and st.get('once') is not None: s = st['once']
    else:
        s = D[sy, sx].astype(int).copy()
        if sampling == 'once': st['once'] = s
    if s[3] == 0 and sampling == 'continuous': return
    minx, maxx = max(0, math.floor(cx-r)), min(w-1, math.ceil(cx+r))
    miny, maxy = max(0, math.floor(cy-r)), min(h-1, math.ceil(cy+r))
    def m(px, py): 
        q = D[py, px].astype(int)-s; return (q*q).sum() <= maxd
    if limits == 'contiguous':
        seen=set(); stack=[(sx,sy)]
        while stack:
            px,py=stack.pop()
            if px<minx or px>maxx or py<miny or py>maxy or (px,py) in seen: continue
            seen.add((px,py)); dx,dy=px-cx,py-cy
            if dx*dx+dy*dy> r*r: continue
            if not m(px,py): continue
            c=falloff(math.hypot(dx,dy),r,hard,op)
            if c>0:
                na=max(0,round(D[py,px,3]*(1-c))); D[py,px,3]=na
                if na==0: D[py,px,:3]=0
            stack += [(px-1,py),(px+1,py),(px,py-1),(px,py+1)]
    else:
        for py in range(miny,maxy+1):
            for px in range(minx,maxx+1):
                dx,dy=px-cx,py-cy; d2=dx*dx+dy*dy
                if d2> r*r or not m(px,py): continue
                c=falloff(math.sqrt(d2),r,hard,op)
                if c<=0: continue
                na=max(0,round(D[py,px,3]*(1-c))); D[py,px,3]=na
                if na==0: D[py,px,:3]=0
def stroke(D, pts, size, **kw):
    r=max(1,size/2); st={}
    x,y=pts[0]; dab(D,x,y,r,st=st,**kw); lx,ly=x,y
    for x,y in pts[1:]:
        dx,dy=x-lx,y-ly; dist=math.hypot(dx,dy); step=max(1,r*0.5); n=max(1,math.floor(dist/step))
        for i in range(1,n+1): dab(D,lx+dx*i/n,ly+dy*i/n,r,st=st,**kw)
        lx,ly=x,y
def base_path(x0,x1,off,n):
    pts=[]
    for k in range(n+1):
        x=x0+(x1-x0)*k/n; u=(x-560)/150
        yb=600+24*math.sqrt(max(0,1-u*u)) if abs(u)<1 else 600
        pts.append((x,yb+off))
    return pts
def preview(D, path):
    y,x=np.mgrid[0:720,0:1280]; ch=(((x//8)+(y//8))%2)*55+200
    bg=np.dstack([ch,ch,ch]).astype(float); a=D[...,3:4]/255
    img=(D[...,:3]*a+bg*(1-a)).astype(np.uint8)
    Image.fromarray(img).crop((340,540,800,690)).resize((920,300),Image.NEAREST).save(path)
