import { chromium } from '/home/claude/brag/src/client/node_modules/playwright-core/index.mjs';
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--allow-file-access-from-files'] });
const p = await b.newPage({ viewport: { width: 1536, height: 864 } });
const jobs = [['night','a'],['night','b'],['night','c'],['sunset','a']];
for (const [bg, layout] of jobs) {
  await p.goto(`file:///home/claude/brag/work/art/art.html?bg=${bg}&layout=${layout}`);
  await p.evaluate(() => document.fonts.ready);
  await p.waitForTimeout(300);
  await p.screenshot({ path: `/home/claude/brag/work/art/sample-${bg}-${layout}.png` });
}
await b.close();
