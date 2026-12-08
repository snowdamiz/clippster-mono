"""Load the harness, report console errors / Vue warnings, screenshot a screen."""
import sys, json, asyncio
from playwright.async_api import async_playwright

URL = 'http://127.0.0.1:5199/film.html'

async def main(screen, out, js=''):
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--autoplay-policy=no-user-gesture-required'])
        pg = await b.new_page(viewport={'width': 1440, 'height': 810}, device_scale_factor=2)
        errs = []
        pg.on('console', lambda m: errs.append(f'{m.type}: {m.text[:300]}') if m.type in ('error',) else None)
        pg.on('pageerror', lambda e: errs.append(f'pageerror: {str(e)[:400]}'))
        await pg.goto(URL)
        await pg.wait_for_function('window.__ready === true', timeout=60000)
        await pg.evaluate(f"window.film.screen = '{screen}'"); await pg.wait_for_timeout(600)
        if js:
            await pg.evaluate(js)
        await pg.wait_for_timeout(2500)
        if len(sys.argv) > 4:
            await pg.evaluate(sys.argv[4]); await pg.wait_for_timeout(int(sys.argv[5]) if len(sys.argv)>5 else 1500)
        await pg.screenshot(path=out)
        warns = await pg.evaluate('(window.__warns||[]).slice(0,40)')
        print('ERRORS:', json.dumps(errs[:20], indent=1))
        print('WARNS:', json.dumps(sorted(set(warns))[:40], indent=1))
        await b.close()

asyncio.run(main(sys.argv[1], sys.argv[2], sys.argv[3] if len(sys.argv) > 3 else ''))
