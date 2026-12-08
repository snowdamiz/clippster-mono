"""Drive the REAL Clippster components in the film harness with real clicks,
typing and drags, and save a screenshot after every interaction.

Output: work/states/NN_name.png (2880x1620, DPR 2 of a 1440x810 window) and
work/states/states.json with, per state, the CSS-pixel point the cursor
clicked next and any rects the compositor animates (players, close-ups).
"""
import asyncio, json, os, sys
from playwright.async_api import async_playwright

URL = 'http://127.0.0.1:5199/film.html'
OUT = sys.argv[1]
os.makedirs(OUT, exist_ok=True)
states = []
ipc_cmds = []


async def box(pg, loc):
    b = await loc.bounding_box()
    return {'x': b['x'], 'y': b['y'], 'w': b['width'], 'h': b['height']}


async def center(pg, loc):
    b = await box(pg, loc)
    return [b['x'] + b['w'] / 2, b['y'] + b['h'] / 2]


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
    """Record where the cursor goes for the NEXT interaction on the last state, then click."""
    c = await center(pg, loc)
    states[-1].setdefault('clicks', []).append({'at': c, 'note': note})
    await loc.click()


async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome',
                                    args=['--autoplay-policy=no-user-gesture-required'])
        pg = await b.new_page(viewport={'width': 1440, 'height': 810}, device_scale_factor=2)
        errors = []
        pg.on('pageerror', lambda e: errors.append(str(e)[:300]))
        await pg.goto(URL)
        await pg.wait_for_function('window.__ready === true', timeout=60000)
        await pg.wait_for_timeout(800)
        F = 'window.film'

        # ── 1. Live streams: tracked Kick channel, start Auto ─────────────
        await shot(pg, 'live_idle', 900)
        await click(pg, pg.locator('[data-film="auto-btn"]'), 'Auto')
        await shot(pg, 'rt_dialog', 700)
        await click(pg, pg.get_by_role('combobox').first, 'Detection prompt')
        await shot(pg, 'rt_prompt_open', 600)
        await click(pg, pg.get_by_role('option', name='Default (Viral Moments)'), 'Default (Viral Moments)')
        await shot(pg, 'rt_prompt_chosen', 500)
        await click(pg, pg.get_by_role('checkbox').first, 'Use creator layout')
        await shot(pg, 'rt_creator_layout', 400)
        await click(pg, pg.get_by_role('button', name='Enable auto detect'), 'Enable auto detect')
        confirm = await pg.evaluate('window.__realtimeConfirm')
        print('dialog emitted:', confirm)
        await pg.evaluate(f"""{F}.detecting = true; {F}.logs = [
          {{id:'a', timestamp:'5:08 PM', message:'Stream is live - Recording started', status:'success'}},
          {{id:'b', timestamp:'5:08 PM', message:'Segment 1 started', status:'info'}},
          {{id:'c', timestamp:'5:08 PM', message:'Real-time clip detection started', status:'success'}},
        ]""")
        await shot(pg, 'live_detecting', 700)
        await pg.evaluate(f"""{F}.logs = [
          {{id:'v', timestamp:'5:46 PM', message:'Viral clip detected: "1v3 Clutch on 2 HP" (38:12 - 24s, 91% viral)', status:'success'}},
          {{id:'s38', timestamp:'5:46 PM', message:'Segment 38 finished', status:'info'}},
          {{id:'s37', timestamp:'5:45 PM', message:'Segment 37 finished', status:'info'}},
          ...{F}.logs ]""")
        st = await shot(pg, 'live_detected', 600)
        st['logRect'] = await box(pg, pg.locator('[data-film="log-v"]'))
        await click(pg, pg.locator('[data-nav="/projects"] a, [data-nav="/projects"] > *').first, 'Video (projects)')

        # ── 2. Projects → auto-clip project → Clips tab ────────────────────
        await pg.evaluate(f"{F}.screen = 'projects'; {F}.activeNav = '/projects'")
        await shot(pg, 'projects', 900)
        await click(pg, pg.locator('[data-film="project-card"]'), 'Auto Clip project')
        await shot(pg, 'folder_segments', 700)
        await click(pg, pg.locator('[data-film="folder-tabs"]').get_by_text('Clips'), 'Clips tab')
        st = await shot(pg, 'folder_clips', 700)
        st['playerRect'] = await box(pg, pg.locator('[data-film="inline-player"]'))
        await click(pg, pg.get_by_role('button', name='Clip actions'), 'Clip actions')
        await shot(pg, 'clip_menu', 500)
        await click(pg, pg.get_by_role('menuitem', name='Build clip'), 'Build clip')

        # ── 3. Export configuration → framing → subtitles ─────────────────
        await shot(pg, 'build_platforms', 700)
        await click(pg, pg.locator('button[aria-pressed]').filter(has_text='9:16'), '9:16')
        await shot(pg, 'build_both', 350)
        await click(pg, pg.locator('button[aria-pressed]').filter(has_text='16:9'), 'untick 16:9')
        await shot(pg, 'build_916', 350)
        await click(pg, pg.get_by_role('button', name='Next'), 'Next')
        await shot(pg, 'build_framing', 500)
        await click(pg, pg.locator('button').filter(has_text='Click to configure'), '9:16 framing')
        await pg.wait_for_timeout(900)
        play = pg.locator('[title^="Play (Space)"]')
        await play.click()
        await pg.wait_for_timeout(2300)
        await pg.locator('[title^="Pause"]').first.click()
        st = await shot(pg, 'poi_facecam', 500)
        st['poiTarget'] = await box(pg, pg.get_by_text('Output preview').locator('xpath=ancestor::div[2]'))
        await click(pg, pg.get_by_role('button', name='Gameplay').first, 'Gameplay region')
        await shot(pg, 'poi_gameplay', 450)
        await click(pg, pg.get_by_role('button', name='Subtitles').first, 'Subtitles tab')
        await shot(pg, 'poi_subtitles', 450)
        await click(pg, pg.get_by_role('button', name='Apply configuration'), 'Apply configuration')
        await shot(pg, 'build_framing_done', 700)
        await click(pg, pg.get_by_role('button', name='Next'), 'Next')
        await shot(pg, 'build_export', 450)
        await click(pg, pg.get_by_role('button', name='Next'), 'Next')
        await shot(pg, 'build_addons', 450)
        await click(pg, pg.get_by_role('button', name='Build 1 video'), 'Build 1 video')
        await shot(pg, 'clip_building', 700)
        await pg.evaluate(f"{F}.clipBuilding = false; {F}.clipBuilt = true")
        await shot(pg, 'clip_built', 500)
        await pg.keyboard.press('Escape')
        await pg.wait_for_timeout(500)
        await shot(pg, 'projects_after', 300)
        await click(pg, pg.locator('[data-nav="/calendar"] > *').first, 'Calendar')

        # ── 4. Calendar: drag the build onto Wed Dec 9, schedule ───────────
        await pg.evaluate(f"{F}.showFolder = false; {F}.screen = 'calendar'; {F}.activeNav = '/calendar'")
        await pg.wait_for_timeout(1200)
        await pg.evaluate("""(async () => {
            const { useClipThumbnailStore } = await import('/src/stores/clipThumbnails.ts');
            useClipThumbnailStore().setBuildThumbnail('build_1v3_clutch_9x16', '/media/build_thumb.jpg');
        })()""")
        st = await shot(pg, 'calendar', 900)
        row = pg.get_by_title('1v3 Clutch on 2 HP — drag onto a day to schedule')
        day = pg.locator('[data-calendar-date]').filter(has_text='9').nth(0)
        cells = pg.locator('[data-calendar-date]')
        n = await cells.count()
        target = None
        for i in range(n):
            d = await cells.nth(i).get_attribute('data-calendar-date')
            if d and d.startswith('2026-12-09'):
                target = cells.nth(i); break
        if target is None:
            for i in range(n):
                print('cell', await cells.nth(i).get_attribute('data-calendar-date'))
            raise SystemExit('no Dec 9 cell')
        a = await center(pg, row)
        z = await center(pg, target)
        st['drag'] = {'from': a, 'to': z}
        st['dayRect'] = await box(pg, target)
        await pg.mouse.move(*a)
        await pg.mouse.down()
        steps = 14
        for k in range(1, steps + 1):
            await pg.mouse.move(a[0] + (z[0] - a[0]) * k / steps, a[1] + (z[1] - a[1]) * k / steps)
            await pg.wait_for_timeout(16)
        await shot(pg, 'calendar_dragging', 200, cursorAt=z)
        await pg.mouse.up()
        await shot(pg, 'schedule_dialog', 900)
        await click(pg, pg.get_by_role('dialog').get_by_text('TikTok', exact=True), 'TikTok')
        await shot(pg, 'schedule_tiktok', 500)
        acct = pg.get_by_role('combobox').last
        await click(pg, acct, 'Account')
        await shot(pg, 'schedule_account_open', 450)
        await click(pg, pg.get_by_role('option', name='@clippster.demo'), '@clippster.demo')
        await shot(pg, 'schedule_account', 400)
        timeBtn = pg.locator('button').filter(has=pg.locator('svg.lucide-clock')).first
        await click(pg, timeBtn, 'Time')
        await shot(pg, 'schedule_time_open', 450)
        pop = pg.locator('[data-reka-popper-content-wrapper]').last
        await click(pg, pop.get_by_role('button', name='06', exact=True).first, '06')
        await click(pg, pop.get_by_role('button', name='30', exact=True).first, '30')
        await click(pg, pop.get_by_role('button', name='PM', exact=True).first, 'PM')
        await pg.keyboard.press('Escape')
        await shot(pg, 'schedule_time', 400)
        cap = pg.locator('textarea').first
        await click(pg, cap, 'Caption')
        await cap.type('Chat called the round lost. 1v3 on 2 HP. #clutch #gaming', delay=12)
        await shot(pg, 'schedule_filled', 400)
        submit = pg.get_by_role('button', name='Schedule (1)')
        await click(pg, submit, 'Schedule (1)')
        await shot(pg, 'scheduled', 1200)
        payload = await pg.evaluate('window.__lastSchedulePayload')
        print('schedule payload:', json.dumps(payload))
        await click(pg, target, 'Dec 9')
        await shot(pg, 'scheduled_day', 900)

        ipc = await pg.evaluate('window.__ipcLog.map(x => x.cmd)')
        json.dump({'states': states, 'realtimeConfirm': confirm, 'schedulePayload': payload,
                   'ipcCommands': sorted(set(ipc)), 'pageErrors': errors},
                  open(os.path.join(OUT, 'states.json'), 'w'), indent=1)
        print('errors:', errors[:5])
        await b.close()

asyncio.run(main())
