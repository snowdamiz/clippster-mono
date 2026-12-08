import asyncio, json, subprocess, sys, os
from playwright.async_api import async_playwright
film = json.load(open('compositor/film.json'))
FPS = 30
OUTDIR = sys.argv[1]
only = sys.argv[2].split(',') if len(sys.argv) > 2 else None
os.makedirs(OUTDIR, exist_ok=True)

async def render_scene(b, sc):
    f0, f1 = round(sc['t0'] * FPS), round(sc['t1'] * FPS)
    pg = await b.new_page(viewport={"width": 1920, "height": 1080})
    errs = []
    pg.on("pageerror", lambda e: errs.append(str(e)))
    await pg.goto("http://localhost:5300/index.html")
    t0, t1 = sc['t0'], sc['t1']
    ims = film['images']
    files = sorted({im['file'] for i, im in enumerate(ims) if t0 - 0.5 <= im['t'] <= t1 or (i + 1 < len(ims) and ims[i + 1]['t'] > t0 and im['t'] <= t0)})
    await pg.evaluate("([f, files]) => window.setup(f, files)", [film, files])
    tmp = f"{OUTDIR}/{sc['name']}.tmp.mp4"
    ff = subprocess.Popen(["ffmpeg", "-y", "-loglevel", "error", "-f", "image2pipe", "-framerate", str(FPS), "-c:v", "mjpeg", "-i", "-",
                           "-c:v", "libx264", "-preset", "veryfast", "-crf", "17", "-pix_fmt", "yuv420p", "-r", str(FPS), tmp], stdin=subprocess.PIPE)
    for f in range(f0, f1):
        await pg.evaluate("(t) => window.frame(t)", f / FPS)
        buf = await pg.screenshot(type="jpeg", quality=92)
        ff.stdin.write(buf)
    ff.stdin.close(); rc = ff.wait()
    await pg.close()
    if rc == 0:
        os.replace(tmp, f"{OUTDIR}/{sc['name']}.mp4")
    print(sc['name'], f1 - f0, "frames rc", rc, "errors", errs[:2], flush=True)

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--force-color-profile=srgb"])
        for sc in film['scenes']:
            if only and sc['name'] not in only: continue
            await render_scene(b, sc)
        await b.close()
asyncio.run(main())
