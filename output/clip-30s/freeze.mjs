import {execFileSync} from 'node:child_process'
import fs from 'node:fs'
const qc=[]
for(const [file,fps] of [['Before-30s.mp4',24],['After-30s.mp4',30]]){
 const n=256*144
 const raw=execFileSync('ffmpeg',['-v','error','-i',file,'-vf','scale=256:144:flags=area,format=gray','-f','rawvideo','-'],{maxBuffer:64*1024*1024})
 let low=0,max=0,peak=0
 const x=[]
 for(let i=1;i<raw.length/n;i++){
  let difference=0
  for(let j=i*n;j<(i+1)*n;j++)difference+=Math.abs(raw[j]-raw[j-n])
  difference/=n
  low=difference<.22?low+1:0
  if(low>max){max=low;peak=i/fps}
  if(low===Math.ceil(.25*fps))x.push(peak)
 }
 qc.push({file,fps,frames:raw.length/n,longestLowMotionRun:max,seconds:max/fps,peak,stalls:x})
}
console.log(qc)
fs.writeFileSync('motion.json',JSON.stringify(qc,null,2))
