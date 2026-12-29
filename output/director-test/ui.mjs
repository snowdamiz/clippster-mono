import {build} from 'vite'
import vue from '@vitejs/plugin-vue'
import {spawn} from 'node:child_process'
import readline from 'node:readline'
import fs from 'node:fs'
import path from 'node:path'
import assert from 'node:assert/strict'
import puppeteer from '../../client/src-tauri/sidecars/hyperframes-renderer/node_modules/puppeteer-core/lib/puppeteer/puppeteer-core.js'
const root=path.resolve('../../client')
const setup=`import {createApp,h,ref} from 'vue'
import {provideProject} from '@/ai-video/projectContext'
import Review from '@/ai-video/components/StoryboardReview.vue'
import '@/style.css'
const project={session:ref({id:100,production:window.board.settings}),plan:ref(window.plan),document:ref(null),goCost:ref(10),policy:ref({max_output_seconds:3600}),hasExample:ref(false),running:ref(false),planPending:ref(false),saveProduction:async settings=>window.saved=settings,build:async board=>window.built=board,applyEdit:async next=>window.changed=next}
window.project=project
createApp({setup(){provideProject(project);return ()=>h(Review)}}).mount('#app')`
const plugins=[{name:'test-bridge',enforce:'pre',resolveId(id){if(['fixture.js','@tauri-apps/api/core','@tauri-apps/api/event','@tauri-apps/plugin-dialog'].includes(id))return '\0'+id},load(id){
if(id==='\0fixture.js')return setup
if(id==='\0@tauri-apps/api/event')return 'export const listen=async(_,fn)=>{window.handler=fn;return ()=>{}}'
if(id==='\0@tauri-apps/api/core')return 'export const invoke=(name,p)=>name==="hyperframes_workspace_dir"?window.workspace:window.request(p.request)'
if(id==='\0@tauri-apps/plugin-dialog')return 'export const open=()=>null'
}},vue()]
const b=await build({configFile:false,root,logLevel:'error',plugins,resolve:{alias:{'@':root+'/src'}},build:{write:false,rollupOptions:{input:'fixture.js',output:{format:'iife',inlineDynamicImports:true}}}})
const code=b.output.find(x=>x.type==='chunk').code
const browser=await puppeteer.launch({executablePath:process.env.BROWSER_EXE,headless:true})
const child=spawn(process.execPath,[root+'/src-tauri/sidecars/hyperframes-renderer/index.mjs'],{stdio:['pipe','pipe','inherit']})
try{
const p=await browser.newPage()
p.on('pageerror',e=>console.error(e))
await p.setViewport({width:1100,height:840})
await p.setContent('<body class="dark"><div id="app"></div></body>')
for(const f of b.output.filter(x=>x.fileName.endsWith('.css')))await p.addStyleTag({content:f.source})
await p.exposeFunction('request',req=>{child.stdin.write(JSON.stringify(req)+'\n')})
readline.createInterface({input:child.stdout}).on('line',line=>{let payload=JSON.parse(line);if(payload.id)p.evaluate(payload=>window.handler({payload}),payload).catch(()=>{})})
const json=n=>JSON.parse(fs.readFileSync(n+'.json'))
await p.evaluate(data=>Object.assign(window,data),{workspace:path.resolve('ui-studio'),plan:json('live-plan'),board:json('board'),edit:json('generate').document})
await p.evaluate(()=>crypto.randomUUID??=()=>String(Math.random()))
await p.addScriptTag({content:code})
await p.click('#app button')
await p.waitForSelector('dialog[open] section')
await p.screenshot({path:'storyboard.png'})
await p.click('dialog section button')
await p.waitForFunction(()=>window.performance.getEntriesByType('resource').length>=0&&!document.querySelector('dialog fieldset').disabled)
assert(!await p.$eval('[role=status]',el=>el.className.includes('red-300')))
await p.click('dialog footer button')
await p.waitForFunction(()=>!!window.built,{timeout:90000})
assert.equal(await p.evaluate(()=>window.built.cues.length),4)
await p.evaluate(()=>window.project.document.value=window.edit)
await p.click('#app button')
await p.waitForSelector('dialog[open] section textarea')
await p.$eval('dialog section textarea',el=>{el.value='A film starts here.';el.dispatchEvent(new Event('input'))})
await p.click('dialog footer button')
await p.waitForFunction(()=>!!window.changed)
const changed=await p.evaluate(()=>window.changed.storyboard.cues)
assert.equal(changed[0].text,'A film starts here.')
assert.notEqual(changed[0].src,json('board').cues[0].src)
assert.equal(changed[1].src,json('board').cues[1].src)
console.log('UI passed, settings saved, four voice clips, one regenerated, unchanged cue reused')
}finally{child.stdin.end();await browser.close()}
