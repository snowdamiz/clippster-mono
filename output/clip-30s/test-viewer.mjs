import puppeteer from '../../client/src-tauri/sidecars/hyperframes-renderer/node_modules/puppeteer-core/lib/puppeteer/puppeteer-core.js'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
const b=await puppeteer.launch({executablePath:process.env.BROWSER_EXE,headless:true})
try{
const p=await b.newPage()
await p.setViewport({width:1360,height:860})
p.on('pageerror',e=>console.log(e.message))
await p.goto(pathToFileURL('Compare.html').href)
await p.waitForFunction(()=>Array.from(document.querySelectorAll('video')).every(v=>v.readyState>=2),{timeout:12000})
await p.click('[data-at="7.35"]')
await p.waitForFunction(()=>document.getElementById('edited').currentTime>9.45,{timeout:10000})
await p.click('#play')
await p.click('[data-edge="50"]')
await p.waitForFunction(()=>Array.from(document.querySelectorAll('video')).every(v=>v.paused&&!v.seeking))
const state=await p.evaluate(()=>Array.from(document.querySelectorAll('video')).map(v=>[v.currentTime,v.duration,v.muted]))
console.log('Playback, seek and pause',state)
assert(Math.abs(state[0][0]-state[1][0])<0.1)
assert(state[0][1]===30 && state[1][1]===30)
assert(!state[0][2]&&state[1][2])
await p.screenshot({path:'review.jpg',quality:86})
await p.click('[data-edge="0"]')
await p.click('#sound')
await p.keyboard.press('ArrowRight')
assert(await p.evaluate(()=>document.getElementById('edited').muted && document.getElementById('split').value==='0'))
}finally{await b.close()}
