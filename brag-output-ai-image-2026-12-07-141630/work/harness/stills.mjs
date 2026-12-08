// Usage: node stills.mjs out_dir t1 t2 ...   (renders sequentially from 0 at 30fps up to each t, screenshots at those t)
import { chromium } from '/home/claude/brag/src/client/node_modules/playwright-core/index.mjs';
import fs from 'fs';
const [out, ...ts] = process.argv.slice(2);
const want = ts.map(Number).sort((a, b) => a - b);
fs.mkdirSync(out, { recursive: true });
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', env: { ...process.env, TZ: 'America/Los_Angeles' } });
const p = await b.newPage({ viewport: { width: 1920, height: 1080 } });
const errs = [];
p.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') errs.push(m.type() + ': ' + m.text()); });
p.on('pageerror', (e) => errs.push('pageerror: ' + e.message));
await p.goto('http://localhost:5199/');
await p.waitForFunction(() => window.__ready === true, null, { timeout: 60000 });
const fps = 30;
const last = want[want.length - 1];
let wi = 0;
for (let f = 0; f <= Math.round(last * fps); f++) {
  const t = f / fps;
  const info = await p.evaluate((t) => window.__render(t), t);
  while (wi < want.length && Math.abs(want[wi] - t) < 0.5 / fps) {
    await p.screenshot({ path: `${out}/t${want[wi].toFixed(2)}.png` });
    console.log(want[wi], JSON.stringify(info));
    wi++;
  }
}
console.log('fired', JSON.stringify(await p.evaluate(() => window.__fired.map((f) => f.t + ' ' + f.name))));
console.log('api', JSON.stringify(await p.evaluate(() => window.__apiLog)), 'export', JSON.stringify(await p.evaluate(() => window.__exportCalls)));
console.log(errs.slice(0, 15).join('\n'));
await b.close();
