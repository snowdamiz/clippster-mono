/* node scripts/thumbnail.mjs [time in the sixteen-camera take] -> renders/Clippster-Multicam-Launch-Thumbnail.png (3840x2160) */
import path from 'node:path'; import { fileURLToPath, pathToFileURL } from 'node:url'; import { chromium } from 'playwright';
const R = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), t = +(process.argv[2] ?? 7.75);
const b = await chromium.launch({ executablePath: process.env.PUPPETEER_EXECUTABLE_PATH || undefined, args: ['--no-sandbox'] });
const p = await b.newPage({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 2 }); await p.goto(pathToFileURL(path.join(R, 'thumbnail.html')).href);
await p.evaluate(async (t) => { await document.fonts.ready; const v = document.querySelector('video'); await new Promise((r) => { v.onseeked = r; v.currentTime = t; }); }, t); await p.waitForTimeout(400);
await p.screenshot({ path: path.join(R, 'renders/Clippster-Multicam-Launch-Thumbnail.png') }); await b.close();
