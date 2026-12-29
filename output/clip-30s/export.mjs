import {render} from '../../client/src-tauri/sidecars/hyperframes-renderer/lib/render.mjs'
import {initWorkspace,linkMedia} from '../../client/src-tauri/sidecars/hyperframes-renderer/lib/workspace.mjs'
import {buildSync} from 'esbuild'
import path from 'node:path'
import fs from 'node:fs'
import assert from 'node:assert/strict'
buildSync({entryPoints:['../../client/src/ai-video/compiler/compile.ts'],bundle:true,platform:'node',format:'esm',outfile:'compile.mjs'})
const {compileDocument}=await import('./compile.mjs')
process.env.CLIPPSTER_FONTS_DIR=path.resolve('../../client/src-tauri/fonts')
process.env.HYPERFRAMES_NO_TELEMETRY='1'
process.env.DO_NOT_TRACK='1'
process.env.HYPERFRAMES_SKIP_SKILLS='1'
const projectDir=path.resolve('studio'), read=n=>JSON.parse(fs.readFileSync(n+'.json'))
const doc=read('document'),files=read('files'),media=read('media')
const completed=read('completed')
const saved=completed.session??completed
assert.deepEqual(saved.document,doc)
assert.deepEqual(saved.composition_files,files)
assert.equal(doc.music,null)
assert.equal(doc.clipAudio,1)
assert.equal(doc.storyboard.cues.length,0)
let time=0
for(const shot of doc.shots){
 assert.equal(shot.mediaId,'m1')
 assert.equal(shot.speed,1)
 assert(Math.abs(shot.sourceIn-time)<0.001)
 time+=shot.duration
}
assert.equal(time,30)
assert(doc.overlays.length>0)
const {linked}=await linkMedia({projectDir,items:media})
const ctx={...await initWorkspace({projectDir}),media:{m1:{...media[0],...linked[0]}}}
const html=compileDocument(doc,ctx)
assert(html.includes('data-has-audio="true"'))
let last=-1
const result=await render({projectDir,outputPath:path.resolve('Editor-Export.mp4'),fps:doc.format.fps,files:{...files,'index.html':html},review:{...doc.format,duration:30,voice:false}},{onProgress:(n,s)=>{if(n-last>=.1){console.log('Render',Math.round(n*100),s);last=n}}})
console.log(result)
fs.writeFileSync('export.json',JSON.stringify(result,null,2))
process.exit(0)
