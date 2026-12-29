from filmlib import *; import base64
f=Film('bg',db=json.load(open('db_s4.json')))
ff=subprocess.Popen(['ffmpeg','-y','-v','error','-f','image2pipe','-c:v','mjpeg','-framerate','30','-i','-','-vf','scale=out_color_matrix=bt709:out_range=tv,format=yuv420p','-c:v','libx264','-crf','13','-preset','veryfast','-g','15','-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709','shots/bg.mp4'],stdin=subprocess.PIPE)
f.ev("()=>{const c=document.createElement('canvas');c.width=1920;c.height=1080;window.__c=c}")
for i in range(180): ff.stdin.write(base64.b64decode(f.ev("i=>{const s={name:'Ending',clear:false,layers:[]};__render.draw(__c,s,20,'#5ff0b4',((i+60)%300)/300,'@NOVA');return __c.toDataURL('image/jpeg',.96)}",i).split(',')[1]))
ff.stdin.close(); ff.wait(); f.done()
