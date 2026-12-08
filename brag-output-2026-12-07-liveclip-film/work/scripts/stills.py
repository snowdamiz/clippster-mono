import sys, os
sys.path.insert(0, os.path.dirname(__file__))
import compose
from PIL import Image
ts=[float(x) for x in sys.argv[2:]]
ims=[compose.render(t).resize((640,360)) for t in ts]
cols=3; rows=(len(ims)+cols-1)//cols
sheet=Image.new('RGB',(640*cols,370*rows),(30,30,30))
from PIL import ImageDraw
d=ImageDraw.Draw(sheet)
for k,(t,im) in enumerate(zip(ts,ims)):
    x=(k%cols)*640; y=(k//cols)*370; sheet.paste(im,(x,y)); d.text((x+5,y+5),f't={t}',fill=(255,255,0))
sheet.save(sys.argv[1])
