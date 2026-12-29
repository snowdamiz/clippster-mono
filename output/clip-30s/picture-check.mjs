import fs from 'node:fs'
import {execFileSync} from 'node:child_process'
const read=file=>execFileSync('ffmpeg',['-v','error','-i',file,'-vf','scale=160:90:flags=area,format=gray','-an','-f','rawvideo','-'],{maxBuffer:32*1024*1024})
const a=read('Before-30s.mp4'),b=read('After-30s.mp4'),len=160*90
if(a.length!==len*720||b.length!==len*900)throw Error('Incorrect decoded frame count')
const meanAbs=(i,j)=>{
 let sum=0
 for(let k=0;k<len;k++)sum+=Math.abs(a[i*len+k]-b[j*len+k])
 return +(sum/len).toFixed(3)
}
const rows=[]
for(let t=0;t<30;t++){
 let diffs=[],nearest=[]
 for(let j=t*30;j<t*30+30;j++){
  const expected=Math.round(j*24/30)
  let match=9999,shift=0
  for(let i=Math.max(0,expected-4);i<=Math.min(719,expected+4);i++){
    const err=meanAbs(i,j)
    if(err<match){shift=i-expected;match=err}
  }
  diffs.push(match);nearest.push(shift)
 }
 rows.push({second:t,change:+(diffs.reduce((x,y)=>x+y,0)/30).toFixed(2),medianFrameOffset:nearest.sort((x,y)=>x-y)[15]})
}
console.table(rows)
fs.writeFileSync('picture-check.json',JSON.stringify(rows,null,2))
