import { chromium } from '/home/claude/film/client/node_modules/playwright-core/index.mjs';
import fs from 'node:fs';
const [mode, arg, outDir] = process.argv.slice(2);
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--autoplay-policy=no-user-gesture-required', '--hide-scrollbars'] });
const ctx = await b.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1.5, timezoneId: 'America/Los_Angeles', locale: 'en-US' });
const page = await ctx.newPage();
await page.clock.setFixedTime(new Date('2026-12-07T14:05:00-08:00'));
page.on('pageerror', e => console.log('PAGEERR', e.message));
page.on('console', m => { if (m.type() === 'error') console.log('CONSOLE', m.text().slice(0, 200)); });
await page.goto('http://localhost:5199/brag/index.html');
await page.waitForFunction(() => document.querySelectorAll('#app [data-calendar-date]').length > 0 && document.querySelector('#app [title$="drag onto a day to schedule"]'));
await page.waitForTimeout(800);
fs.mkdirSync(outDir, { recursive: true });
const frames = mode === 'range' ? (([a, b]) => Array.from({ length: b - a + 1 }, (_, i) => a + i))(arg.split('-').map(Number)) : mode === 'stills' ? arg.split(',').map(s => Math.round(parseFloat(s) * 30)) : Array.from({ length: parseInt(arg) }, (_, i) => i);
// warm sequential pass for stills so time-ordered state settles
const t0 = Date.now();
for (const f of frames) {
  await page.evaluate((f) => window.__render(f), f);
  const name = mode === 'stills' && false ? `t${(f / 30).toFixed(2)}.png` : `f${String(f).padStart(4, '0')}.png`;
  await page.screenshot({ path: `${outDir}/${name}` });
  if (mode !== 'stills' && f % 75 === 0) console.log('frame', f, ((Date.now() - t0) / 1000).toFixed(0) + 's');
}
await b.close();
