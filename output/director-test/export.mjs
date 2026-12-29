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
const {document:doc,files}=JSON.parse(fs.readFileSync(stage+'.json'))
const ctx={...await initWorkspace({projectDir}),media:{}}
const html=compileDocument(doc,ctx)
const result=await render({projectDir,outputPath:path.resolve(stage+'.mp4'),fps:30,files:{...files,'index.html':html},review:{width:1920,height:1080,duration:20,voice:true}},{onProgress:()=>{}})
console.log(result)
const report=await evaluateVideo({path:result.outputPath})
fs.writeFileSync(stage+'-report.json',JSON.stringify(report,null,2))
console.log(report.format,report.audio,report.frames.moving)
process.exit(0)
