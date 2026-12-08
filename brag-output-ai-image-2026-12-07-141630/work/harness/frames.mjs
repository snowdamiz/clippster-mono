import { chromium } from '/home/claude/brag/src/client/node_modules/playwright-core/index.mjs';
import fs from 'fs';
const out = '/home/claude/brag/work/frames'; fs.mkdirSync(out, { recursive: true });
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', env: { ...process.env, TZ: 'America/Los_Angeles' } });
const p = await b.newPage({ viewport: { width: 1920, height: 1080 } });
const errs = []; p.on('pageerror', (e) => errs.push(e.message));
await p.goto('http://localhost:5199/');
await p.waitForFunction(() => window.__ready === true, null, { timeout: 60000 });
const N = 750;
for (let f = 0; f < N; f++) {
  await p.evaluate((t) => window.__render(t), f / 30);
  await p.screenshot({ path: `${out}/f${String(f).padStart(4, '0')}.png` });
  if (f % 100 === 0) console.log('frame', f);
}
fs.writeFileSync('/home/claude/brag/work/fired.json', JSON.stringify(await p.evaluate(() => ({ fired: window.__fired, api: window.__apiLog, exports: window.__exportCalls, pushes: window.__routerPushes })), null, 2));
console.log('done', errs.length, errs.slice(0, 5));
await b.close();
