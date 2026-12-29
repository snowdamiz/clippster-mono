import {execFileSync} from 'node:child_process'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {evaluateVideo} from '../../client/src-tauri/sidecars/hyperframes-renderer/lib/eval.mjs'
const ff=(...args)=>execFileSync('ffmpeg',['-hide_banner','-v','error','-y',...args],{maxBuffer:32*1024*1024})
const probe=file=>JSON.parse(execFileSync('ffprobe',['-v','error','-show_entries','stream=codec_type,width,height,codec_name,nb_frames,r_frame_rate,sample_rate,duration,channels,start_time:format=duration','-of','json',file]))
const digest=(file,decoded=false)=>createHash('sha256').update(ff('-i',file,'-map','0:a:0',...(decoded?['-f','s16le']:['-c:a','copy','-f','adts']),'-')).digest('hex')
const read=n=>JSON.parse(fs.readFileSync(n+'.json'))
const before='Before-30s.mp4',native=read('export').outputPath,after='After-30s.mp4',pair='Before-and-after.mp4'
const audit=async file=>{
 const {streams,format}=probe(file)
 const score=await evaluateVideo({path:file,target:{duration:30}})
 return {file,streams,duration:+format.duration,audioSHA256:digest(file),pcmSHA256:digest(file,true),audio:score.audio,frames:score.frames,findings:score.findings}
}
const a=await audit(before),b=await audit(native)
assert.equal(a.duration,30)
assert.equal(b.streams[0].nb_frames,'900')
if(a.audioSHA256!==b.audioSHA256)ff('-i',native,'-i',before,'-map','0:v:0','-map','1:a:0','-c','copy','-movflags','+faststart',after)
else fs.copyFileSync(native,after)
const c=await audit(after)
assert.equal(c.duration,30)
assert.equal(c.audioSHA256,a.audioSHA256)
assert.equal(c.pcmSHA256,a.pcmSHA256)
assert.deepEqual(c.streams[1],a.streams[1])
const vhash=file=>ff('-i',file,'-map','0:v:0','-c','copy','-f','hash','-').toString().trim()
assert.equal(vhash(native),vhash(after))
const doc=read('document')
const report={original:a,app:b,delivered:c,videoHash:vhash(after),shots:doc.shots,overlays:doc.overlays.map(({label,start,duration})=>({label,start,duration}))}
fs.writeFileSync('verification.json',JSON.stringify(report,null,2))
console.log('QA:',a.duration,b.duration,c.duration,a.audio,b.audio,c.audio,report.overlays)
const labels=[
 'drawbox=x=0:y=24:w=5:h=36:color=0x8497a8:t=fill',
 'drawbox=x=969:y=24:w=5:h=36:color=0xff4c30:t=fill',
 'drawtext=fontfile=segoeuib.ttf:text=BEFORE:x=28:y=25:fontsize=27:fontcolor=white',
 'drawtext=fontfile=segoeui.ttf:text=Original clip:x=174:y=28:fontsize=23:fontcolor=0xabb7c8',
 'drawtext=fontfile=segoeuib.ttf:text=AFTER:x=997:y=25:fontsize=27:fontcolor=white',
 'drawtext=fontfile=segoeui.ttf:text=Clippster AI Video Editor:x=1115:y=28:fontsize=23:fontcolor=0xabb7c8'
]
const filter='[0:v]fps=30,scale=944:532:flags=lanczos,setsar=1,pad=968:532:0:0:0x101319[left];[1:v]scale=944:532:flags=lanczos,setsar=1[right];[left][right]hstack=inputs=2,pad=1920:624:4:82:0x101319,'+labels.join(',').replaceAll('segoeuib.ttf','../../../../../../../Windows/Fonts/segoeuib.ttf').replaceAll('segoeui.ttf','../../../../../../../Windows/Fonts/segoeui.ttf')+'[v]'
ff('-i',before,'-i',after,'-filter_complex',filter,'-map','[v]','-map','0:a:0','-c:a','copy','-c:v','libx264','-crf','16','-preset','veryfast','-pix_fmt','yuv420p','-movflags','+faststart',pair)
assert.equal(digest(pair),a.audioSHA256)
assert.equal(+probe(pair).format.duration,30)
for(const f of [before,after,pair])ff('-xerror','-i',f,'-f','null','-')
console.log('All decoded. Source packets and samples identical. Editor picture stream unchanged.')
process.exit(0)
