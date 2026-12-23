const {chromium}=require('playwright');
(async()=>{process.chdir("client");const server=await (await import("../../client/node_modules/vite/dist/node/index.js")).createServer({plugins:[{name:"mock",resolveId(id){if(id.endsWith("/mc-temp.ts"))return process.cwd()+"/src/mc-temp.ts"},load(id){if(id.endsWith("/mc-temp.ts"))return `
import '/src/style.css';import '/src/fonts.css';import {createApp} from 'vue';import {createPinia} from 'pinia';import {createRouter,createMemoryHistory} from 'vue-router';import Layout from '/src/editor/components/EditorLayout.vue';import {EditorCore} from '/src/editor/core/index.ts';
const app=createApp(Layout);app.use(createPinia()).use(createRouter({history:createMemoryHistory(),routes:[{path:'/',component:Layout}]}));window.ed=EditorCore.getInstance();await ed.project.createNewProject({name:'After Hours • Live session'}).catch(()=>{});app.mount('#app')
`}}],server:{hmr:false,port:1498,host:"127.0.0.1"}});await server.listen();let b=await chromium.launch(),p=await b.newPage({viewport:{width:1680,height:960}})
p.on('console',m=>{if(m.type()==='error')console.log(m.text().slice(0,140))});p.on('response',r=>{if(r.status()>=400)console.log(r.url())});p.on('pageerror',e=>console.log(e.message.slice(0,160)))
await p.route('**/mock.html',r=>r.fulfill({contentType:'text/html',body:`<!doctype html><html class="dark"><body><div id="app" style="height:100vh"></div><script type=module src="/src/mc-temp.ts">
import '/src/style.css';import '/src/fonts.css';import {createApp} from '/node_modules/.vite/deps/vue.js';import {createPinia} from '/node_modules/.vite/deps/pinia.js';import {createRouter,createMemoryHistory} from '/node_modules/.vite/deps/vue-router.js';import Layout from '/src/editor/components/EditorLayout.vue';import {EditorCore} from '/src/editor/core/index.ts';
const app=createApp(Layout);app.use(createPinia()).use(createRouter({history:createMemoryHistory(),routes:[{path:'/',component:Layout}]}));window.ed=EditorCore.getInstance();await ed.project.createNewProject({name:'After Hours • Live session'}).catch(()=>{});app.mount('#app')
</script>`}))
await p.goto('http://127.0.0.1:1498/mock.html',{timeout:150000});await p.waitForTimeout(1300)
console.log((await p.locator('body').innerText()).slice(0,400))
await p.evaluate(()=>{
let t=0; const elements=[0,2,1,3,2,0,1].map((n,i)=>{let startTime=t,duration=[4,5,7,4,5,5,5][i];t+=duration;return {id:"clip"+i,type:"video",mediaId:"src"+n,name:["Wide","Guest","Host","Reverse"][([0,2,1,3].indexOf(n))],startTime,duration,trimStart:startTime,trimEnd:35-t,transform:{scale:1,position:{x:0,y:0},rotate:0},opacity:1,muted:true}})
ed.timeline.updateTracks([{type:"video",isMain:true,id:"main",name:"Multicam",elements},{type:"audio",name:"Master audio",id:"mix",elements:[{type:"audio",id:"sound",sourceType:"upload",mediaId:"mix1",name:"Studio mix.wav",duration:35,startTime:0,trimStart:0,trimEnd:0,volume:1}]}]);ed.playback.seek({time:12})
})
await p.waitForTimeout(500); console.log(await p.locator('button').evaluateAll(bs=>bs.map(x=>x.title||x.ariaLabel).filter(Boolean).slice(-30)))
await p.screenshot({path:__dirname+'/tracks.png'})
let prev=0;for(let i=0;i<220;i++){await p.waitForTimeout(1000);try{let file=__dirname+"/ui.cjs";let t=require('fs').statSync(file).mtimeMs;if(t!==prev){prev=t;delete require.cache[file];await require(file)(p)}}catch(e){if(e.code!=="ENOENT")require('fs').writeFileSync(__dirname+'/err.txt',String(e))}}await b.close();process.exit()})().catch(e=>{console.log(e);process.exit(1)})


