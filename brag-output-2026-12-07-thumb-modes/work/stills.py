import asyncio, json, sys
from playwright.async_api import async_playwright
film = json.load(open('compositor/film.json'))
times = [float(x) for x in sys.argv[2].split(',')]
OUT = sys.argv[1]
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--force-color-profile=srgb"])
        pg = await b.new_page(viewport={"width":1920,"height":1080})
        pg.on("pageerror", lambda e: print("PAGEERROR", e))
        await pg.goto("http://localhost:5300/index.html")
        files = sorted({im['file'] for im in film['images']})
        await pg.evaluate("([f, files]) => window.setup(f, files)", [film, files])
        for t in times:
            await pg.evaluate("(t) => window.frame(t)", t)
            await pg.screenshot(path=f"{OUT}/still_{t:05.2f}.jpg", type="jpeg", quality=90)
        await b.close()
asyncio.run(main())
