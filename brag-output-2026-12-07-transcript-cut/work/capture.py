# Drives the real Clippster editor (EditorCore + EditorLayout) in headless Chrome and captures
# every state the film uses. All edits go through the UI: drag-select, Delete, ConfirmDialog, Ctrl+Z, Ctrl+Shift+Z.
import asyncio, json, time, sys
from playwright.async_api import async_playwright
OUT="/home/claude/clip/cap/"; FPS=30
GEO_JS = """() => {
 const r = el => { if(!el) return null; const b = el.getBoundingClientRect(); return [b.x,b.y,b.width,b.height]; };
 const e = window.__film.editor;
 return {
  words: [...document.querySelectorAll('span.inline-block.cursor-pointer')].map(s => ({t: s.innerText.trim(), b: r(s), cls: s.className})),
  elements: [...document.querySelectorAll('[data-element-id]')].map(s => ({id: s.dataset.elementId, b: r(s)})),
  canvas: r(document.querySelector('[data-tour-id=tour-editor-preview] canvas')),
  previewPane: r(document.querySelector('[data-tour-id=tour-editor-preview]')),
  timelinePane: r(document.querySelector('[data-tour-id=tour-editor-timeline]')),
  transcriptPane: r(document.querySelector('span.inline-block.cursor-pointer')?.closest('.flex.h-full.flex-col')),
  dialog: r(document.querySelector('[role=dialog]')),
  time: e.playback.getCurrentTime(),
  model: { words: e.transcript.getWords(), tracks: e.timeline.getTracks().map(t => ({ name: t.name, elements: t.elements.map(x => ({ id: x.id, name: x.name, startTime: x.startTime, duration: x.duration, trimStart: x.trimStart, trimEnd: x.trimEnd })) })), undo: e.command.getUndoStackSize(), redo: e.command.getRedoStackSize() }
 };}"""
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--use-gl=swiftshader","--enable-unsafe-swiftshader","--hide-scrollbars"])
        pg = await b.new_page(viewport={"width":1280,"height":720}, device_scale_factor=3)
        errs=[]; pg.on("pageerror", lambda e: errs.append(str(e)[:300]))
        await pg.goto("http://localhost:5199/", wait_until="networkidle"); await pg.wait_for_timeout(2500)
        await pg.get_by_role("button", name="Transcript").first.click(); await pg.wait_for_timeout(600)
        await pg.get_by_role("button", name="Collapse properties panel").first.click(); await pg.wait_for_timeout(1200)
        meta = {"states": {}, "errors": errs}
        async def shot(name, extra=None):
            await pg.wait_for_timeout(60)
            await pg.screenshot(path=OUT+name+".jpg", type="jpeg", quality=93)
            g = await pg.evaluate(GEO_JS)
            if extra: g.update(extra)
            meta["states"][name] = g
        async def seek(t):
            await pg.evaluate(f"()=>window.__film.editor.playback.seek({{time:{t}}})")
            await pg.evaluate("()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))")
            await pg.wait_for_timeout(230)
        async def set_playing(on):
            await pg.evaluate("""(on)=>{const pb=window.__film.editor.playback; if(!pb.__o) pb.__o=pb.getIsPlaying.bind(pb); pb.getIsPlaying = on?(()=>true):pb.__o;}""", on)
        async def playback(prefix, dur):
            n = int(dur*FPS)+1
            await set_playing(True)
            for f in range(n):
                await seek(round(f/FPS, 4)); await shot(f"{prefix}_{f:03d}")
            await set_playing(False)
        t0=time.time()
        await seek(0); await shot("establish")
        dur0 = await pg.evaluate("()=>Math.max(...window.__film.editor.timeline.getTracks().flatMap(t=>t.elements.map(e=>e.startTime+e.duration)))")
        await playback("before", dur0)
        await seek(0); await shot("rest_before")
        words = pg.locator("span.inline-block.cursor-pointer")
        a = await words.nth(8).bounding_box()
        await pg.mouse.move(a["x"]+3, a["y"]+a["height"]/2); await pg.mouse.down(); await shot("sel_08")
        for i in range(9,15):
            bb = await words.nth(i).bounding_box()
            await pg.mouse.move(bb["x"]+bb["width"]*0.6, bb["y"]+bb["height"]/2, steps=3); await shot(f"sel_{i:02d}")
        await pg.mouse.up(); await pg.wait_for_timeout(200); await shot("sel_done")
        delb = pg.get_by_role("button", name="Delete").first
        db = await delb.bounding_box(); meta["deleteBtn"]=[db["x"],db["y"],db["width"],db["height"]]
        await delb.hover(); await pg.wait_for_timeout(250); await shot("del_hover")
        await delb.click(); await pg.wait_for_timeout(700); await shot("dialog")
        cb = pg.get_by_role("dialog").get_by_role("button", name="Delete")
        c = await cb.bounding_box(); meta["confirmBtn"]=[c["x"],c["y"],c["width"],c["height"]]
        await cb.hover(); await pg.wait_for_timeout(250); await shot("dialog_hover")
        await cb.click(); await pg.wait_for_timeout(2500); await shot("after_cut")
        await pg.mouse.move(1000, 600)
        dur1 = await pg.evaluate("()=>Math.max(...window.__film.editor.timeline.getTracks().flatMap(t=>t.elements.map(e=>e.startTime+e.duration)))")
        await playback("after", dur1)
        await seek(dur1); await shot("after_end")
        await pg.keyboard.press("Control+z"); await pg.wait_for_timeout(2500); await shot("undo")
        await pg.keyboard.press("Control+Shift+z"); await pg.wait_for_timeout(2500); await shot("redo")
        await seek(dur1); await shot("redo_end")
        meta["dur0"]=dur0; meta["dur1"]=dur1
        json.dump(meta, open(OUT+"meta.json","w"))
        print("done", round(time.time()-t0), "s; errors:", errs[:5])
        await b.close()
asyncio.run(main())
