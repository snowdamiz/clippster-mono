const fs=require('fs'),{execFileSync}=require('child_process'),assert=require('assert/strict')
const data=name=>JSON.parse(fs.readFileSync(name+'.json'))
const pcm=file=>{
  const buffer=execFileSync('ffmpeg',['-v','error','-i',file,'-vn','-ar','8000','-ac','1','-f','s16le','-'])
  return new Int16Array(buffer.buffer,buffer.byteOffset,buffer.byteLength/2)
}
const a=data('generate'),b=data('revise')
assert.deepEqual(a.files,b.files)
assert.deepEqual(a.document.storyboard.cues,b.document.storyboard.cues)
const pa=pcm('generate.mp4'),pb=pcm('revise.mp4')
assert.deepEqual(pa,pb)
const timing=a.document.storyboard.cues.map(c=>{
const ref=pcm('studio/'+c.src)
let best=-1,lag=0
for(let offset=-500;offset<=500;offset++){
const start=Math.round(c.start*8000)+offset
let ab=0,aa=0,bb=0
for(let i=0;i<ref.length;i+=4){
 const x=ref[i],y=pa[start+i]||0
 ab+=x*y;aa+=x*x;bb+=y*y
}
const score=ab/Math.sqrt(aa*bb)
if(score>best){best=score;lag=offset/8}
}
assert(best>0.85&&Math.abs(lag)<34)
return {time:c.start,lag,correlation:best}
})
console.log('Identical decoded audio and compositions, all cues aligned',timing)
fs.writeFileSync('timing.json',JSON.stringify(timing,null,2))
const refs=data('references')
const sources=['generate.mp4','revise.mp4',...refs.map(r=>'../../'+r.file)]
const times=[20,20,...refs.map(r=>r.format.duration)]
for(const [i,file] of sources.entries()){
 const filter='fps=5/'+times[i]+',scale=280:158,tile=5x1'
 execFileSync('ffmpeg',['-v','error','-y','-i',file,'-vf',filter,'-frames:v','1','row'+i+'.jpg'])
}
execFileSync('ffmpeg',['-v','error','-y','-i','row%d.jpg','-vf','tile=1x7','-frames:v','1','comparison.jpg'])
