# Hold the previous frame through the app's <=180 ms canvas-draw delay (no blank thumbnails), and end the export shot on its last progress frame.
import subprocess
S='/home/claude/work/film/shots/';D='composition/assets/video/';W,H=2880,1620;B=W*H*3//2
for n,rep in (('s2',{**{i:79 for i in range(80,85)},**{i:116 for i in range(117,121)}}),('s4',{i:85 for i in range(86,91)}),('s5',{12:11}),('s6',{i:70 for i in range(71,84)})):
    r=subprocess.Popen(['ffmpeg','-nostdin','-v','error','-i',S+n+'.mp4','-f','rawvideo','-pix_fmt','yuv420p','-'],stdout=subprocess.PIPE)
    w=subprocess.Popen(['ffmpeg','-y','-v','error','-f','rawvideo','-pix_fmt','yuv420p','-s',f'{W}x{H}','-framerate','30','-color_range','tv','-i','-','-c:v','libx264','-crf','10','-preset','veryfast','-g','15','-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709','-color_range','tv',D+n+'.mp4'],stdin=subprocess.PIPE)
    keep={};i=0;src=set(rep.values());last=None
    while True:
        f=r.stdout.read(B)
        if len(f)<B: break
        if i in src: keep[i]=f
        w.stdin.write(keep[rep[i]] if i in rep else f); i+=1
    while i in rep: w.stdin.write(keep[rep[i]]); i+=1
    w.stdin.close(); w.wait(); print(n,i)
