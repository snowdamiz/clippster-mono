"""Draws the STAGED sample outputs used by the harness (not AI generations).

quick-a.png / quick-b.png : flat finished thumbnails, hook text rasterized into pixels
editable-plate.png        : text-free background plate
"""
import asyncio, sys, random
from playwright.async_api import async_playwright

OUT = sys.argv[1]
import base64
FONT = "data:font/ttf;base64," + base64.b64encode(open("/home/claude/clip/client/public/fonts/Montserrat-Black.ttf","rb").read()).decode()
FONT_XB = "file:///home/claude/clip/client/public/fonts/Montserrat-ExtraBold.ttf"


def scene(seed, sky, sun_x, sun_y, volcano_x, climber_x, mirror=False, glow=1.0):
    rnd = random.Random(seed)
    stars = "".join(
        f'<circle cx="{rnd.uniform(0,1280):.0f}" cy="{rnd.uniform(0,230):.0f}" r="{rnd.uniform(0.6,1.8):.1f}" fill="#fff" opacity="{rnd.uniform(0.25,0.8):.2f}"/>'
        for _ in range(70)
    )
    # far ridges
    def ridge(y0, amp, col, op, s):
        r = random.Random(s)
        pts, x = [], -20
        while x < 1320:
            pts.append(f"{x:.0f},{y0 - r.uniform(0, amp):.0f}")
            x += r.uniform(40, 110)
        return f'<polygon points="-20,720 {" ".join(pts)} 1320,720" fill="{col}" opacity="{op}"/>'
    vx = volcano_x
    volcano = f'''
      <path d="M{vx-430},720 L{vx-95},300 Q{vx-60},268 {vx-30},276 L{vx+30},276 Q{vx+62},268 {vx+95},300 L{vx+470},720 Z" fill="url(#cone)"/>
      <ellipse cx="{vx}" cy="282" rx="70" ry="13" fill="#ffb347" opacity="{0.95*glow}"/>
      <ellipse cx="{vx}" cy="282" rx="190" ry="90" fill="url(#crater)" opacity="{glow}"/>
      <path d="M{vx-8},290 C{vx-30},360 {vx+20},420 {vx-14},520 C{vx-30},580 {vx+6},640 {vx-10},720" stroke="url(#lava)" stroke-width="7" fill="none" opacity="{0.85*glow}"/>
      <path d="M{vx+22},292 C{vx+40},350 {vx+18},400 {vx+52},470" stroke="url(#lava)" stroke-width="4" fill="none" opacity="{0.7*glow}"/>
      <path d="M{vx-10},270 C{vx-60},200 {vx+40},150 {vx-20},70 C{vx-50},30 {vx+30},0 {vx+10},-30" stroke="#6d5b78" stroke-width="70" fill="none" opacity="0.28" stroke-linecap="round" filter="url(#blur18)"/>
    '''
    cx = climber_x
    climber = f'''
      <g transform="translate({cx},528) scale(1.15)" fill="#07070d">
        <circle cx="0" cy="-62" r="8"/>
        <path d="M-7,-54 L8,-54 L11,-22 L6,-22 L4,0 L-2,0 L-3,-20 L-6,0 L-12,0 L-9,-24 Z"/>
        <path d="M-16,-52 L-4,-55 L-2,-28 L-15,-26 Z"/>
        <path d="M9,-48 L24,-30" stroke="#07070d" stroke-width="3"/>
        <path d="M24,-30 L30,2" stroke="#07070d" stroke-width="2.4"/>
      </g>'''
    fg = f'''<path d="M-20,720 L-20,560 C120,540 220,520 {cx-40},536 C{cx+40},532 {cx+160},560 520,600 C640,640 760,660 900,690 L1320,720 Z" fill="#08080f"/>
      <path d="M-20,560 C120,540 220,520 {cx-40},536 C{cx+40},532 {cx+160},560 520,600" stroke="#ff8a3c" stroke-width="2.2" fill="none" opacity="0.55"/>'''
    flip = 'transform="translate(1280,0) scale(-1,1)"' if mirror else ""
    return f'''
    <svg xmlns="http://www.w3.org/2000/svg" width="1280" height="720" viewBox="0 0 1280 720">
      <defs>
        <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stop-color="{sky[0]}"/><stop offset="0.48" stop-color="{sky[1]}"/>
          <stop offset="0.72" stop-color="{sky[2]}"/><stop offset="1" stop-color="{sky[3]}"/>
        </linearGradient>
        <radialGradient id="sun" cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stop-color="#fff4c2"/><stop offset="0.25" stop-color="#ffd23f"/>
          <stop offset="0.6" stop-color="#ff8a3c" stop-opacity="0.55"/><stop offset="1" stop-color="#ff6b2c" stop-opacity="0"/>
        </radialGradient>
        <radialGradient id="crater" cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stop-color="#ffcf5a" stop-opacity="0.95"/><stop offset="0.35" stop-color="#ff6b2c" stop-opacity="0.55"/>
          <stop offset="1" stop-color="#ff3d1f" stop-opacity="0"/>
        </radialGradient>
        <linearGradient id="cone" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stop-color="#3a2133"/><stop offset="0.5" stop-color="#1e1424"/><stop offset="1" stop-color="#0d0a14"/>
        </linearGradient>
        <linearGradient id="lava" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stop-color="#ffe08a"/><stop offset="0.5" stop-color="#ff6b2c"/><stop offset="1" stop-color="#ff3d1f" stop-opacity="0.2"/>
        </linearGradient>
        <filter id="blur18" x="-200%" y="-200%" width="500%" height="500%"><feGaussianBlur stdDeviation="18"/></filter>
        <radialGradient id="vig" cx="0.5" cy="0.5" r="0.75">
          <stop offset="0.6" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity="0.55"/>
        </radialGradient>
      </defs>
      <g {flip}>
        <rect width="1280" height="720" fill="url(#sky)"/>
        {stars}
        <circle cx="{sun_x}" cy="{sun_y}" r="230" fill="url(#sun)"/>
        <circle cx="{sun_x}" cy="{sun_y}" r="46" fill="#fff1b8"/>
        {ridge(470, 70, "#5a2d52", 0.75, seed+1)}
        {ridge(520, 60, "#3a1d3c", 0.9, seed+2)}
        {volcano}
        {ridge(600, 40, "#140c19", 1, seed+3)}
        {fg}
        {climber}
      </g>
      <rect width="1280" height="720" fill="url(#vig)"/>
    </svg>'''


def baked_text(lines):
    """Text drawn into the picture itself (Quick = flat image)."""
    out = []
    for (txt, x, y, size, fill, stroke, sw, rot) in lines:
        out.append(
            f'<div style="position:absolute;left:{x}px;top:{y}px;transform:rotate({rot}deg);transform-origin:left top;'
            f'font:900 {size}px Mont;color:{fill};-webkit-text-stroke:{sw}px {stroke};paint-order:stroke fill;'
            f'letter-spacing:-1px;line-height:0.95;white-space:nowrap;'
            f'text-shadow:0 6px 0 {stroke}, 0 10px 24px rgba(0,0,0,0.6);">{txt}</div>'
        )
    return "".join(out)


def page(svg, text_html=""):
    return f'''<!doctype html><html><head><style>
      @font-face{{font-family:Mont;src:url({FONT});font-weight:900}}
      html,body{{margin:0;width:1280px;height:720px;overflow:hidden;background:#000}}
    </style></head><body><div style="position:relative;width:1280px;height:720px">{svg}{text_html}</div></body></html>'''


async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path="/usr/bin/google-chrome")
        pg = await b.new_page(viewport={"width": 1280, "height": 720})
        jobs = {
            # Quick candidate A: warm dawn, climber left, text right (baked)
            "quick-a.png": page(
                scene(7, ["#1b1f3b", "#6b2d5c", "#ff6b2c", "#ffb347"], 1010, 470, 760, 250),
                baked_text([
                    ("12 HOURS<br>UP", 680, 70, 100, "#FFFFFF", "#14121F", 14, -3),
                    ("TO THE CRATER", 688, 300, 48, "#FFD23F", "#14121F", 9, -3),
                ]),
            ),
            # Quick candidate B: cooler pre-dawn, different composition (baked)
            "quick-b.png": page(
                scene(21, ["#0e1230", "#3b2a6b", "#d8506a", "#ff9a4a"], 300, 500, 860, 330, glow=1.15),
                baked_text([
                    ("12 HOURS UP", 470, 80, 104, "#FFD23F", "#0b0a14", 13, 0),
                    ("TO THE CRATER", 560, 204, 46, "#FFFFFF", "#0b0a14", 8, 0),
                ]),
            ),
            # Editable plate: text-free, negative space right
            "editable-plate.png": page(
                scene(13, ["#1a1d3a", "#5e2a5a", "#f2603a", "#ffbe5c"], 1080, 480, 560, 210, glow=1.05)
            ),
        }
        for name, html in jobs.items():
            await pg.set_content(html)
            await pg.evaluate("document.fonts.ready")
            await pg.wait_for_timeout(150)
            await pg.screenshot(path=f"{OUT}/{name}")
        await b.close()

asyncio.run(main())
