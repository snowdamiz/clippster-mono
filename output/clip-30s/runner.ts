import fs from 'node:fs'
import path from 'node:path'
import {execFileSync} from 'node:child_process'
import * as ws from '../../client/src-tauri/sidecars/hyperframes-renderer/lib/workspace.mjs'
import * as cli from '../../client/src-tauri/sidecars/hyperframes-renderer/lib/cli.mjs'
import {narrate} from '../../client/src-tauri/sidecars/hyperframes-renderer/lib/narration.mjs'
import {scanFrames} from '../../client/src-tauri/sidecars/hyperframes-renderer/lib/frame-scan.mjs'
import {AgentTools} from '../../client/src/ai-video/agent/tools'
import {arrange,defaults,publicBrief} from '../../client/src/ai-video/director/production'
import {finalAgentDocument} from '../../client/src/ai-video/agent/finalDocument'
import {compileDocument} from '../../client/src/ai-video/compiler/compile'
process.env.CLIPPSTER_FONTS_DIR=path.resolve('../../client/src-tauri/fonts')
process.env.HYPERFRAMES_NO_TELEMETRY='1'
process.env.DO_NOT_TRACK='1'
process.env.HYPERFRAMES_SKIP_SKILLS='1'
const main=async()=>{
const projectDir=path.resolve('studio'),read=n=>JSON.parse(fs.readFileSync(n+'.json')),write=(n,v)=>fs.writeFileSync(n+'.json',JSON.stringify(v))
const ctx={...await ws.initWorkspace({projectDir}),media:{}}
const media=read('media')
const linked=await ws.linkMedia({projectDir,items:media})
ctx.media.m1={...media[0],...linked.linked[0]}
const op=process.argv[2]
if(op==='start'){
const plan=read('live-plan'),settings={...defaults,voice:'off',style:'gaming'}
const files=[]
if(Math.abs(plan.seconds-30)>0.05 || plan.beats.some(b=>b.kind!=='footage'))throw Error('plan failed source/duration check')
const board=arrange(plan,settings,files)
write('board',board);write('brief',{format:{width:1920,height:1080,fps:30},music:null,storyboard:publicBrief(board)})
write('state',{document:null})
console.log(await cli.ensureBrowser())
return
}
const state=read('state'),workspace={
  writeFile:(path,content)=>ws.writeFile({projectDir,path,content}),readFile:async path=>(await ws.readFile({projectDir,path})).content,
  deleteFile:path=>ws.deleteFile({projectDir,path}),listFiles:async()=>(await ws.listFiles({projectDir})).files,
  check:()=>cli.check({projectDir}),snapshot:(times,outDir)=>cli.snapshot({projectDir,times,outDir}),
  scanFrames:(times,format)=>scanFrames({projectDir,times,...format})
}
const tools=new AgentTools({workspace,storyboard:read('board'),requireReview:true,compileContext:ctx,media,sourceSegments:{m1:read('labels').segments},maxSeconds:3600,exampleKeyframes:[],snapshotDir:path.resolve('stills'),encodeImage:async p=>execFileSync('ffmpeg',['-v','error','-i',p,'-vf','scale=800:-2','-f','mjpeg','-frames:v','1','-']).toString('base64')},state.document)
if(state.progress)Object.assign(tools,state)
if(state.document)await workspace.writeFile('index.html',compileDocument(state.document,ctx))
if(op==='finish'){
 if(tools.needsReview)throw Error('Review incomplete')
 const files=Object.fromEntries((await workspace.listFiles()).filter(p=>p.startsWith('compositions/')).map(p=>[p,fs.readFileSync(path.join(projectDir,p),'utf8')]))
 const doc=finalAgentDocument(tools.document,files,media,3600)
 await workspace.writeFile('index.html',compileDocument(doc,ctx));write('document',doc);write('files',files)
 return
}
const calls=read('calls')
const results=await tools.run(calls)
write('results',results)
write('state',{document:tools.document,changed:tools.changed,viewed:tools.viewed,progress:tools.progress})
for(const r of results)console.log(r.content.slice(0,330))
}
main().then(()=>process.exit(0)).catch(e=>{console.error(e);process.exit(1)})
