import {render} from '../../client/src-tauri/sidecars/hyperframes-renderer/lib/render.mjs'
import {evaluateVideo} from '../../client/src-tauri/sidecars/hyperframes-renderer/lib/eval.mjs'
import {initWorkspace} from '../../client/src-tauri/sidecars/hyperframes-renderer/lib/workspace.mjs'
import {buildSync} from 'esbuild'
import path from 'node:path'
import fs from 'node:fs'
buildSync({entryPoints:['../../client/src/ai-video/compiler/compile.ts'],bundle:true,platform:'node',format:'esm',outfile:'compile.mjs'})
const {compileDocument}=await import('./compile.mjs')
const projectDir=path.resolve('studio')
const stage=process.argv[2]||'generate'
const {document:doc,files}=JSON.parse(fs.readFileSync('generate.json'))
const ctx={...await initWorkspace({projectDir}),media:{}}
import {composeMusic} from '../../client/src-tauri/sidecars/hyperframes-renderer/lib/music.mjs'
import {linkMedia} from '../../client/src-tauri/sidecars/hyperframes-renderer/lib/workspace.mjs'
buildSync({entryPoints:['../../client/src/ai-video/director/musicScore.ts'],bundle:true,platform:'node',format:'esm',outfile:'score.mjs'})
const {validateScore}=await import('./score.mjs')
const raw=JSON.parse(fs.readFileSync('generate-2.json')).find(c=>c.name==='compose_music').arguments.score
const {score,errors}=validateScore(raw)
if(!score || score.style!=='none') throw Error(errors.join(','))
const sound=await composeMusic({projectDir,name:'accents',score})
const {linked}=await linkMedia({projectDir,items:[{id:'fx',path:sound.path}]})
ctx.media.fx={...linked[0],duration:sound.seconds,kind:'audio',hasAudio:true}
doc.music={mediaId:'fx',volume:0.75,start:0}
const html=compileDocument(doc,ctx)
const result=await render({projectDir,outputPath:path.resolve(stage+'.mp4'),fps:30,files:{...files,'index.html':html},review:{width:1920,height:1080,duration:20,voice:true}},{onProgress:()=>{}})
console.log(result)
const report=await evaluateVideo({path:result.outputPath})
fs.writeFileSync(stage+'-report.json',JSON.stringify(report,null,2))
console.log(report.format,report.audio,report.frames.moving)
process.exit(0)
