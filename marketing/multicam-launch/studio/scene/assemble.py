"""Encode each camera as its own recording (own start frame, own audio) plus a thumbnail."""
import os;W=os.environ['STUDIO_WORK'].rstrip('/')+'/'
import json,subprocess as sp,os,glob
O=W+'out/';V=W+'video/';F=os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)),'../../assets/footage'))+'/';os.makedirs(F,exist_ok=True);os.makedirs(V,exist_ok=True)
st=json.load(open(W+'voice/cam/starts.json'))
for c,s in st.items():
    v=V+c+'.mp4'
    if not os.path.exists(v):
        d=O+('race/' if c=='gameplay' else f'cams/{c}/');last=None
        for i in range(630):
            f=f'{d}{i:04d}.jpg'
            if os.path.exists(f):last=os.path.basename(f)
            else:os.symlink(last,f)
        sp.check_call(['ffmpeg','-y','-v','error','-framerate','30','-start_number',str(s),'-i',d+'%04d.jpg','-vf','scale=in_range=full:out_range=tv:out_color_matrix=bt709,format=yuv420p','-color_primaries','bt709','-color_trc','bt709','-colorspace','bt709','-c:v','libx264','-preset','veryfast','-crf','20' if c=='gameplay' else '15','-g','5','-bf','0',v])
    sp.check_call(['ffmpeg','-y','-v','error','-i',v,'-i',f'{W}voice/cam/{c}.wav','-map','0:v','-map','1:a','-c:v','copy','-c:a','aac','-b:a','192k','-shortest','-movflags','+faststart',F+c+'.mp4'])
    sp.check_call(['ffmpeg','-y','-v','error','-ss','3','-i',F+c+'.mp4','-frames:v','1','-vf','scale=224:-2',F+c+'.thumb.jpg'])
for a in ('mix','mic_host','mic_guest','mic_player'):sp.check_call(['cp',f'{W}voice/cam/{a}.wav',F])
sp.check_call(['cp',W+'voice/cam/starts.json',F])
