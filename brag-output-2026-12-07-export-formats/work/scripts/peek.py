import asyncio, sys
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=['--autoplay-policy=no-user-gesture-required'])
        pg = await b.new_page(viewport={'width':1440,'height':810}, device_scale_factor=1)
        logs=[]
        pg.on('pageerror', lambda e: logs.append('PAGEERR '+str(e)[:400]))
        pg.on('console', lambda m: logs.append(m.type+' '+m.text[:300]) if m.type in ('error','warning') else None)
        await pg.goto('http://127.0.0.1:5199/film.html')
        try:
            await pg.wait_for_function('window.__ready === true', timeout=90000)
        except Exception as e: print('not ready', e)
        await pg.wait_for_timeout(3000)
        await pg.screenshot(path=sys.argv[1])
        print('\n'.join(logs[:30]))
        print('errors', await pg.evaluate('window.__errors||[]'))
        await b.close()
asyncio.run(main())
