"""Drive the REAL Clippster Recording studio in the film harness with real clicks, drags and typing.
Saves a screenshot after every interaction plus the element boxes the compositor zooms into.

Output (OUT dir): NN_name.png (2880x1620 = 1440x810 CSS px at DPR 2), rec_tick_SS.png footer crops
during recording, states.json, ipc.json. The recording itself is made by the app's own
useStudioCanvasRecorder (MediaRecorder on the preview canvas) and lands in work/capture/.
Usage: capture_states.py OUT [devices=browser|windows]
"""
import asyncio, json, os, sys, time
from playwright.async_api import async_playwright

OUT = sys.argv[1]
DEVICES = sys.argv[2] if len(sys.argv) > 2 else 'browser'
os.makedirs(OUT, exist_ok=True)
M = '/home/claude/brag-output/work/media/'
ARGS = ['--autoplay-policy=no-user-gesture-required', '--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream',
        f'--use-file-for-fake-video-capture={M}presenter.mjpeg', f'--use-file-for-fake-audio-capture={M}voice.wav']
states = []
T0 = time.time()


async def box(loc):
    b = await loc.bounding_box()
    return {'x': b['x'], 'y': b['y'], 'w': b['width'], 'h': b['height']}


async def center(loc):
    b = await box(loc)
    return [b['x'] + b['w'] / 2, b['y'] + b['h'] / 2]


async def shot(pg, name, settle=450, **extra):
    await pg.wait_for_timeout(settle)
    idx = len(states)
    fn = f'{idx:02d}_{name}.png'
    await pg.screenshot(path=os.path.join(OUT, fn))
    st = {'i': idx, 'name': name, 'file': fn, 't': round(time.time() - T0, 3)}
    st.update(extra)
    states.append(st)
    print('state', fn, flush=True)
    return st


async def listbox(pg):
    return await pg.evaluate('''() => { const o=[...document.querySelectorAll('[role=option]')]; const p=o[0].closest('[data-state]')||o[0].parentElement.parentElement;
      const r=p.getBoundingClientRect(); return {x:r.x,y:r.y,w:r.width,h:r.height}; }''')


async def click(pg, loc, note):
    c = await center(loc)
    states[-1].setdefault('clicks', []).append({'at': c, 'note': note})
    await pg.mouse.move(*c, steps=6)
    await loc.click()
    return c


async def range_drag(pg, loc, frm, to, vmin, vmax, name, steps=6):
    b = await box(loc)
    thumb = 16  # native range thumb in Chrome
    xof = lambda v: b['x'] + thumb / 2 + (v - vmin) / (vmax - vmin) * (b['w'] - thumb)
    y = b['y'] + b['h'] / 2
    states[-1].setdefault('clicks', []).append({'at': [xof(frm), y], 'note': f'{name} thumb', 'drag_to': [xof(to), y]})
    await pg.mouse.move(xof(frm), y, steps=4)
    await pg.mouse.down()
    for k in range(1, steps + 1):
        await pg.mouse.move(xof(frm + (to - frm) * k / steps), y, steps=2)
        val = await loc.input_value()
        await shot(pg, f'{name}_drag{k}', 120, value=val, cursor=[xof(frm + (to - frm) * k / steps), y])
    await pg.mouse.up()


async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=ARGS)
        ctx = await b.new_context(viewport={'width': 1440, 'height': 810}, device_scale_factor=int(os.environ.get('DPR','2')),
                                  permissions=['camera', 'microphone'])
        pg = await ctx.new_page()
        errors = []
        pg.on('pageerror', lambda e: errors.append(str(e)[:300]))
        await pg.goto(f'http://127.0.0.1:5199/film.html?devices={DEVICES}')
        await pg.wait_for_function('window.__ready === true', timeout=120000)
        await pg.wait_for_timeout(1500)

        # 1. Recording library → New recording
        await shot(pg, 'library_empty', 600, boxes={'header_btn': await box(pg.get_by_role('button', name='New recording').first)})
        await click(pg, pg.get_by_role('button', name='New recording').first, 'New recording (PageLayout #actions)')
        await pg.wait_for_selector('text=Recording studio')
        await pg.wait_for_timeout(2500)  # devices load + camera preview
        left = pg.locator('aside').first
        right = pg.locator('aside').nth(1)
        triggers = left.locator('.custom-dropdown__trigger')
        preview = pg.locator('.studio-preview__canvas')
        await shot(pg, 'session_open', 400, boxes={
            'left': await box(left), 'right': await box(right), 'preview': await box(preview),
            'mode': await box(triggers.nth(0)), 'aspect': await box(triggers.nth(1)),
            'footer': await box(right.locator('footer'))})

        # 2. Mode + aspect ratio
        await click(pg, triggers.nth(0), 'Recording mode')
        await pg.wait_for_selector('[role=option]')
        await shot(pg, 'mode_open', 350, boxes={'list': await listbox(pg)})
        await click(pg, pg.get_by_role('option', name='Screen + camera PiP'), 'Screen + camera PiP')
        await pg.wait_for_timeout(300)
        await click(pg, triggers.nth(1), 'Aspect ratio')
        await pg.wait_for_selector('[role=option]')
        await shot(pg, 'aspect_open', 350, boxes={'list': await listbox(pg)})
        await click(pg, pg.get_by_role('option', name='16:9 landscape'), '16:9 landscape')
        await shot(pg, 'mode_set', 350)

        # 3. Screen, camera, microphone
        await click(pg, pg.get_by_role('button', name='Choose screen'), 'Choose screen')
        await pg.wait_for_selector('text=Change share')
        await shot(pg, 'screen_shared', 1200, boxes={'preview': await box(preview), 'left': await box(left)})
        await click(pg, triggers.nth(2), 'Camera')
        await pg.wait_for_selector('[role=option]')
        await shot(pg, 'camera_open', 350, boxes={'list': await listbox(pg), 'camera': await box(triggers.nth(2))})
        await click(pg, pg.get_by_role('option', name='Studio Cam (USB)'), 'Studio Cam (USB)')
        await pg.wait_for_timeout(300)
        await click(pg, triggers.nth(3), 'Microphone')
        await pg.wait_for_selector('[role=option]')
        await shot(pg, 'mic_open', 350, boxes={'list': await listbox(pg), 'mic': await box(triggers.nth(3))})
        await click(pg, pg.get_by_role('option', name='Desk Mic (USB)'), 'Desk Mic (USB)')
        mixer = left.locator('section').nth(1)
        await shot(pg, 'sources_set', 400, boxes={'mixer': await box(mixer)})

        # 4. Audio mixer (real range inputs, 0-150)
        ranges = left.locator('input[type=range]')
        await range_drag(pg, ranges.nth(0), 100, 120, 0, 150, 'mic')
        await range_drag(pg, ranges.nth(1), 100, 45, 0, 150, 'share')
        await shot(pg, 'mixer_set', 300, boxes={'mixer': await box(mixer)},
                   mic=await ranges.nth(0).input_value(), share=await ranges.nth(1).input_value())

        # 5. Reusable template overlay
        await click(pg, pg.get_by_role('button', name='Upload template overlay'), 'Upload template overlay')
        await pg.wait_for_selector('#dialog-host-prompt-input')
        await shot(pg, 'overlay_prompt', 500, boxes={'dialog': await box(pg.locator('[role=dialog]').last)})
        inp = pg.locator('#dialog-host-prompt-input')
        await inp.click()
        await inp.press('Control+A')
        await inp.type('Planning Frame', delay=60)
        await shot(pg, 'overlay_named', 300, boxes={'dialog': await box(pg.locator('[role=dialog]').last)})
        await click(pg, pg.locator('[role=dialog]').last.get_by_role('button', name='Save'), 'Save template')
        await pg.wait_for_timeout(900)
        await shot(pg, 'overlay_applied', 600, boxes={'templates': await box(right.locator('section').nth(1)), 'preview': await box(preview)})
        await pg.wait_for_timeout(3500)  # let the toast clear
        await shot(pg, 'ready', 300, boxes={'footer': await box(right.locator('footer')), 'preview': await box(preview)})

        # 6. Record (real useStudioCanvasRecorder)
        start_btn = pg.get_by_role('button', name='Start recording')
        await click(pg, start_btn, 'Start recording')
        rec_start = time.time()
        await pg.wait_for_selector('text=Stop recording')
        await shot(pg, 'recording', 250, rec_t=round(time.time() - rec_start, 3),
                   boxes={'footer': await box(right.locator('footer')), 'header': await box(pg.locator('header').first)})
        fb = await box(right.locator('footer'))
        ticks = []
        for sec in range(1, 9):
            await pg.wait_for_timeout(max(0, int((rec_start + sec + 0.15 - time.time()) * 1000)))
            fn = f'rec_tick_{sec:02d}.png'
            timer = await right.locator('footer span.tabular').first.inner_text()
            if os.environ.get('TICKS', '1') == '1':
                await pg.screenshot(path=os.path.join(OUT, fn), clip={'x': fb['x'], 'y': fb['y'], 'width': fb['w'], 'height': fb['h']})
            ticks.append({'file': fn, 'rec_t': round(time.time() - rec_start, 3), 'timer': timer.strip()})
        await pg.wait_for_timeout(max(0, int((rec_start + 8.5 - time.time()) * 1000)))
        await shot(pg, 'recording_late', 0 if os.environ.get('TICKS','1')=='1' else 0, rec_t=round(time.time() - rec_start, 3), ticks=ticks, footer_box=fb)
        await click(pg, pg.get_by_role('button', name='Stop recording'), 'Stop recording')
        stop_t = round(time.time() - rec_start, 3)

        # 7. Name the recording
        await pg.wait_for_selector('#recording-title', timeout=60000)
        await shot(pg, 'save_dialog', 600, stop_t=stop_t, boxes={'dialog': await box(pg.locator('[role=dialog]').last)})
        title = pg.locator('#recording-title')
        await title.click()
        await title.press('Control+A')
        await title.type('Stream Planning 101 - Ep. 3 intro', delay=45)
        await shot(pg, 'save_named', 300, boxes={'dialog': await box(pg.locator('[role=dialog]').last)})
        dlg = pg.locator('[role=dialog]').last
        await click(pg, dlg.get_by_role('button', name='Save', exact=True), 'Save (emits publish)')

        # 8. Saved result: real StudioRecord.vue reading back from SQLite
        await pg.wait_for_selector('text=Stream Planning 101', timeout=30000)
        await shot(pg, 'saved_library', 700)
        await pg.wait_for_timeout(3800)
        tile = pg.locator('text=Stream Planning 101 - Ep. 3 intro').first
        await shot(pg, 'saved_library_settled', 300, boxes={'tile_title': await box(tile)})

        data = await pg.evaluate("""() => ({ipc: window.__ipcLog, saved: window.__savedRecording || null,
            warns: (window.__warns||[]).slice(0,20), errors: window.__errors || [],
            displayConstraints: window.__displayConstraints || null,
            templates: localStorage.getItem('clippster_studio_templates')})""")
        json.dump({'states': states, 'devices': DEVICES, 'page_errors': errors}, open(os.path.join(OUT, 'states.json'), 'w'), indent=1)
        json.dump(data, open(os.path.join(OUT, 'ipc.json'), 'w'), indent=1)
        print('saved', json.dumps(data['saved']), 'errors', errors[:5], data['errors'][:5])
        await b.close()


asyncio.run(main())
