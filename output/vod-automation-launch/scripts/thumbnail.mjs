/* 1920×1080 promo thumbnail from the film's own layers: node scripts/thumbnail.mjs out.png */
import { chromium } from 'playwright'; import path from 'node:path'; import { pathToFileURL } from 'node:url';
const R = path.resolve(import.meta.dirname, '..'), b = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--no-sandbox', '--allow-file-access-from-files'] }), p = await b.newPage({ viewport: { width: 1920, height: 1080 } });
await p.goto(pathToFileURL(R + '/index.html').href); await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(500);
await p.evaluate(async () => {
  window.__timelines.film.time(16); const $$ = (q) => [...document.querySelectorAll(q)];
  $$('.h,.s,.cur,.ring,#win,#ovl').forEach((e) => (e.style.display = 'none')); $$('#root>.abs.o0').filter((e) => !e.id).forEach((e) => (e.style.display = 'none'));
  gsap.set('#dlg', { x: 1130, y: 44, scale: 1.44, boxShadow: '0 60px 140px -30px rgba(0,0,0,.9)', borderRadius: 16 }); gsap.set($$('.lamp')[2], { opacity: .8 });
  const d = document.createElement('div'); d.style.cssText = 'position:absolute;left:112px;top:0;width:980px;height:1080px;z-index:70;font-family:"Inter Display";color:#eef0f4';
  d.innerHTML = `<div style="position:absolute;top:112px;display:flex;align-items:center;gap:22px"><img src="assets/brand/logo-titlebar.svg" style="width:76px;height:76px"><img src="assets/brand/logo.svg" style="height:58px;filter:brightness(0) invert(1);margin-top:8px"></div>
  <div style="position:absolute;top:312px;font-weight:600;font-size:186px;line-height:.98;letter-spacing:-.045em">VOD<br>Automation</div>
  <div style="position:absolute;top:736px;font-weight:500;font-size:54px;line-height:1.24;letter-spacing:-.022em;color:#b6bcc7">Set it up once.<br><span style="color:#38bdf8">Come back to clips ready to edit.</span></div>`;
  document.querySelector('#root').append(d); await new Promise((r) => setTimeout(r, 400));
});
await p.screenshot({ path: process.argv[2], type: 'png' }); await b.close();
