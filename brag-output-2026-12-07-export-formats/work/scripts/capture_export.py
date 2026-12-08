"""Drive the REAL Clippster export + framing components with real clicks and
mouse drags, screenshot after every interaction, and record where the cursor
went. Output: <out>/NN_name.png (5760x3240 = 1920x1080 @ DPR 3), states.json,
ipc.json (every mocked Tauri call, including build_editor_export_variants).
"""
import asyncio, json, os, sys
from playwright.async_api import async_playwright

URL = 'http://127.0.0.1:5199/film.html'
OUT = sys.argv[1]
os.makedirs(OUT, exist_ok=True)
states = []

# Target crops (normalized to the 1920x1080 source). Full source height; widths
# chosen so the crop's pixel aspect equals the output's (no stretch).
CROPS = {
    # 9:16 needs 607.5 px; the source canvas is 400 CSS px wide, so a drag lands
    # on 0.0025 steps. 0.3175 (609.6 px) is the nearest reachable width.
    '9:16': {'x': 0.5225, 'w': 0.3175},
    '1:1': {'x': 0.3975, 'w': 1080 / 1920},               # 1080 px wide
}


async def box(loc):
    b = await loc.bounding_box()
    return {'x': b['x'], 'y': b['y'], 'w': b['width'], 'h': b['height']}


async def shot(pg, name, settle=450, **extra):
    await pg.wait_for_timeout(settle)
    idx = len(states)
    fn = f'{idx:02d}_{name}.png'
    await pg.screenshot(path=os.path.join(OUT, fn))
    st = {'i': idx, 'name': name, 'file': fn}
    st.update(extra)
    states.append(st)
    print('state', fn, flush=True)
    return st


async def click(pg, loc, note):
    b = await box(loc)
    c = [b['x'] + b['w'] / 2, b['y'] + b['h'] / 2]
    states[-1].setdefault('actions', []).append({'kind': 'click', 'at': c, 'note': note})
    await pg.mouse.move(*c, steps=4)
    await pg.mouse.down(); await pg.mouse.up()


async def drag(pg, frm, to, note):
    """Real mouse drag; screenshots taken mid-drag (button held) so the film
    can show the region following the cursor."""
    act = {'kind': 'drag', 'from': frm, 'to': to, 'note': note, 'frames': []}
    states[-1].setdefault('actions', []).append(act)
    await pg.mouse.move(*frm)
    await pg.mouse.down()
    for k in range(1, 13):
        await pg.mouse.move(frm[0] + (to[0] - frm[0]) * k / 12, frm[1] + (to[1] - frm[1]) * k / 12)
        if k in (2, 4, 6, 8, 10, 12):
            fn = f'{len(states) - 1:02d}_drag{len(states[-1]["actions"])}_{k:02d}.png'
            await pg.wait_for_timeout(60)
            await pg.screenshot(path=os.path.join(OUT, fn))
            act['frames'].append([k / 12, fn])
    await pg.mouse.up()
    await pg.wait_for_timeout(120)


def center(b):
    return [b['x'] + b['w'] / 2, b['y'] + b['h'] / 2]


async def frame_ratio(pg, ratio, label):
    """Set framing for one ratio inside the real ManualPOIEditor."""
    crop = CROPS[ratio]
    await shot(pg, f'poi_{label}_open', 1400)
    # Seek the editor's own progress bar to 7.0 s (the moment we compare later).
    bar = pg.locator('[role="dialog"] .group.relative.flex-1.cursor-pointer').last
    bb = await box(bar)
    await click(pg, bar, 'seek') if False else None
    seek_pt = [bb['x'] + bb['w'] * (7.0 / 12.0), bb['y'] + bb['h'] / 2]
    states[-1].setdefault('actions', []).append({'kind': 'click', 'at': seek_pt, 'note': 'Seek to 0:07'})
    await pg.mouse.move(*seek_pt); await pg.mouse.down(); await pg.mouse.up()
    st = await shot(pg, f'poi_{label}_seeked', 900)
    st['editorTime'] = await pg.evaluate("document.querySelector('.poi-source-panel video') && document.querySelector('.poi-source-panel video').currentTime")
    src = pg.locator('.poi-source-panel')
    tgt = pg.locator('.poi-target-panel')
    await click(pg, src.get_by_role('button', name='Add region'), 'Add region')
    await shot(pg, f'poi_{label}_added', 600)
    await click(pg, src.get_by_role('checkbox', name='Toggle aspect ratio lock'), 'Unlock aspect ratio')
    st = await shot(pg, f'poi_{label}_unlocked', 450)
    # Source crop: full height, then the subject's columns.
    canvas = await box(src.locator('div.relative.overflow-hidden.rounded-lg.bg-black').first)
    region = src.locator('.poi-region').first
    async def handle(panel_region, d):
        return center(await box(panel_region.locator(f'.poi-region__handle--{d}')))
    h = await handle(region, 'n'); await drag(pg, h, [h[0], canvas['y'] - 40], 'Top edge to the top')
    h = await handle(region, 's'); await drag(pg, h, [h[0], canvas['y'] + canvas['h'] + 40], 'Bottom edge to the bottom')
    await shot(pg, f'poi_{label}_fullheight', 300)
    for _ in range(3):
        r = await box(region)
        want_l = canvas['x'] + canvas['w'] * crop['x']
        if abs(r['x'] - want_l) > 0.05:
            h = await handle(region, 'w'); await drag(pg, h, [h[0] + want_l - r['x'], h[1]], 'Left edge to the subject')
        r = await box(region)
        want_r = canvas['x'] + canvas['w'] * (crop['x'] + crop['w'])
        if abs(r['x'] + r['w'] - want_r) > 0.05:
            h = await handle(region, 'e'); await drag(pg, h, [h[0] + want_r - (r['x'] + r['w']), h[1]], 'Right edge to the subject')
    st = await shot(pg, f'poi_{label}_source_set', 450)
    st['srcCanvas'] = canvas
    st['srcRegion'] = await box(region)
    # Output: stretch the region to fill the whole frame.
    tcanvas = await box(tgt.locator('div.relative.overflow-hidden.rounded-lg').first)
    oregion = tgt.locator('.poi-region').first
    await click(pg, oregion, 'Select output region')
    await shot(pg, f'poi_{label}_out_selected', 350)
    h = await handle(oregion, 's'); await drag(pg, h, [h[0], tcanvas['y'] + tcanvas['h'] + 40], 'Fill the output frame')
    st = await shot(pg, f'poi_{label}_out_set', 500)
    st['tgtCanvas'] = tcanvas
    st['srcCanvas'] = canvas
    await click(pg, pg.get_by_role('button', name='Apply configuration'), 'Apply configuration')


async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=['--autoplay-policy=no-user-gesture-required'])
        pg = await b.new_page(viewport={'width': 1920, 'height': 1080}, device_scale_factor=3)
        errors = []
        pg.on('pageerror', lambda e: errors.append(str(e)[:300]))
        await pg.goto(URL)
        await pg.wait_for_function('window.__ready === true', timeout=90000)
        await pg.wait_for_timeout(2500)
        await pg.evaluate('window.__filmPlayer.currentTime = 0')
        st = await shot(pg, 'result', 800)
        st['playerRect'] = await box(pg.locator('[data-film="player"]'))
        await click(pg, pg.locator('[data-film="export-btn"]'), 'Export')

        st = await shot(pg, 'export_open', 700)
        st['dialogRect'] = await box(pg.locator('[role="dialog"]').first)
        await click(pg, pg.get_by_role('checkbox').nth(1), '9:16')
        await shot(pg, 'export_916', 350)
        await click(pg, pg.get_by_role('checkbox').nth(2), '1:1')
        st = await shot(pg, 'export_both', 350)
        st['dialogRect'] = await box(pg.locator('[role="dialog"]').first)

        # Prepare video: the real dialog calls project.exportVideo() (fixture render).
        await pg.evaluate('window.__renderStepMs = 700')
        await click(pg, pg.get_by_role('button', name='Prepare video'), 'Prepare video')
        await shot(pg, 'preparing_a', 500)
        await shot(pg, 'preparing_b', 1400)
        await pg.wait_for_function("window.film.exportState.value && window.film.exportState.value.path", timeout=20000)
        st = await shot(pg, 'prepared', 900)
        st['dialogRect'] = await box(pg.locator('[role="dialog"]').first)

        await click(pg, pg.get_by_role('button', name='Set framing').first, '9:16 Set framing')
        await frame_ratio(pg, '9:16', '916')
        st = await shot(pg, 'framed_916', 900)
        st['dialogRect'] = await box(pg.locator('[role="dialog"]').first)

        await click(pg, pg.get_by_role('button', name='Set framing').first, '1:1 Set framing')
        await frame_ratio(pg, '1:1', '11')
        st = await shot(pg, 'framed_both', 900)
        st['dialogRect'] = await box(pg.locator('[role="dialog"]').first)

        await pg.evaluate('window.__variantDelay = 1800')
        await click(pg, pg.get_by_role('button', name='Export selected formats'), 'Export selected formats')
        await shot(pg, 'exporting', 500)
        await pg.wait_for_function("window.film.exportState.value && window.film.exportState.value.variants", timeout=20000)
        st = await shot(pg, 'exported', 900)
        st['dialogRect'] = await box(pg.locator('[role="dialog"]').first)

        ipc = await pg.evaluate('window.__ipcLog')
        json.dump(ipc, open(os.path.join(OUT, 'ipc.json'), 'w'), indent=1)
        json.dump(states, open(os.path.join(OUT, 'states.json'), 'w'), indent=1)
        print('page errors:', errors, await pg.evaluate('window.__errors || []'))
        await b.close()


asyncio.run(main())
