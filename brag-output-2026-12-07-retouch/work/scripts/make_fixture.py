"""Renders the staged demo photo (fixtures/mic-shoot.png) and the composition backdrop."""
import asyncio, numpy as np
from PIL import Image
from playwright.async_api import async_playwright
async def shot(svg, out, w=1280, h=720, scale=3):
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--force-color-profile=srgb"])
        pg = await b.new_page(viewport={"width":w,"height":h}, device_scale_factor=scale)
        await pg.goto("file://"+svg); await pg.screenshot(path=out); await b.close()
asyncio.run(shot("/home/claude/film/scripts/mic.svg","/tmp/mic_hi.png"))
im = Image.open("/tmp/mic_hi.png").convert("RGB").resize((1280,720), Image.LANCZOS)  # supersampled AA edges
a = np.asarray(im).astype(np.float32)
rng = np.random.default_rng(7)
a += rng.normal(0, 1.6, a.shape[:2])[...,None]          # sensor-like luminance grain
a += rng.normal(0, 0.6, a.shape)                          # slight chroma grain
Image.fromarray(np.clip(a+0.5,0,255).astype(np.uint8)).save("/home/claude/film/fixtures/mic-shoot.png", optimize=True)
print("ok")
