import sys,base64,json,os
from playwright.sync_api import sync_playwright
mode=sys.argv[1]
with sync_playwright() as p:
    b=p.chromium.launch(args=['--allow-file-access-from-files','--disable-accelerated-2d-canvas','--disable-gpu']);pg=b.new_page(viewport={'width':1920,'height':1080})
    pg.on('pageerror',lambda e:print('ERR',e))
    pg.goto('file:///home/claude/work/game/game.html');pg.evaluate('ready')
    if mode=='test':
        os.makedirs('t',exist_ok=True);print(json.dumps(pg.evaluate('META')))
        for i,s in enumerate(sys.argv[2:]):
            n,t=s.split(':');pg.evaluate(f"draw('{n}',{t})")
            open(f't/{i:02d}.jpg','wb').write(base64.b64decode(pg.evaluate("cv.toDataURL('image/jpeg',.92)").split(',')[1]))
    else:
        import subprocess
        n=sys.argv[2];a=int(sys.argv[3]);z=int(sys.argv[4]);out=sys.argv[5]
        ff=subprocess.Popen(['ffmpeg','-y','-v','error','-f','image2pipe','-framerate','30','-c:v','mjpeg','-i','-','-vf','scale=in_range=pc:out_range=tv:in_color_matrix=bt601:out_color_matrix=bt709','-c:v','libx264','-crf','13','-preset','fast','-g','15','-pix_fmt','yuv420p','-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709','-color_range','tv',out],stdin=subprocess.PIPE)
        for f in range(a,z):
            pg.evaluate(f"draw('{n}',{f/30})");ff.stdin.write(base64.b64decode(pg.evaluate("cv.toDataURL('image/jpeg',.95)").split(',')[1]))
        ff.stdin.close();ff.wait()
