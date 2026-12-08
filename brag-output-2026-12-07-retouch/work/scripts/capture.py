"""Drives the REAL Clippster Image Editor (Vite harness: Tauri shim + fixture backend)
through a retouch session with real pointer/keyboard input, and records:
  OUT/shots/NNN_label.jpg   screenshots at DPR 2 (canvas device px == image px)
  OUT/capture.json          per-shot cursor position, canvas box, element boxes, notes
  OUT/raster/*.png          the mic layer's actual pixels after each committed edit
  OUT/export/*              the exported PNG written by ImageExportDialog
Usage: python3 capture.py OUT [stop_after_step]
"""
import asyncio, base64, json, math, os, sys, time
from playwright.async_api import async_playwright

BASE = "http://localhost:5199"
OUT = sys.argv[1]
STOP = sys.argv[2] if len(sys.argv) > 2 else None
CORE = "/@fs/home/claude/film/client/src/editor/core/index.ts"
TOOLS = "/@fs/home/claude/film/client/src/editor/composables/useImageEditorTools.ts"
for d in ("shots", "raster", "export"):
    os.makedirs(f"{OUT}/{d}", exist_ok=True)

shots, notes, logs = [], [], []
cursor = {"x": 960, "y": 540, "down": False, "alt": False}
t0 = time.time()


async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path="/usr/bin/google-chrome",
                                    args=["--force-color-profile=srgb", "--font-render-hinting=none"])
        ctx = await b.new_context(viewport={"width": 1920, "height": 1080}, device_scale_factor=2)
        pg = await ctx.new_page()
        pg.on("console", lambda m: logs.append(f"{m.type}: {m.text}"[:400]))
        pg.on("pageerror", lambda e: logs.append(f"PAGEERROR: {e}"[:600]))

        async def box(sel_or_loc):
            loc = pg.locator(sel_or_loc) if isinstance(sel_or_loc, str) else sel_or_loc
            try:
                bb = await loc.first.bounding_box(timeout=500)
            except Exception:
                return None
            return None if not bb else [round(bb["x"], 2), round(bb["y"], 2), round(bb["width"], 2), round(bb["height"], 2)]

        async def shot(label, **extra):
            n = len(shots)
            path = f"{OUT}/shots/{n:04d}_{label}.jpg"
            await pg.screenshot(path=path, type="jpeg", quality=90)
            rec = {"i": n, "label": label, "file": os.path.basename(path), "t": round(time.time() - t0, 2),
                   "cursor": dict(cursor), "canvas": await box("canvas.block"), **extra}
            shots.append(rec)
            return rec

        async def move(x, y, steps=1):
            await pg.mouse.move(x, y, steps=steps)
            cursor.update(x=x, y=y)

        def cv(px, py):
            """project pixel -> CSS px on screen (canvas box measured live)"""
            c = canvas_box[0]
            return c[0] + px * c[2] / 1280.0, c[1] + py * c[3] / 720.0

        async def raster(name):
            data = await pg.evaluate("""async ([core, name]) => {
              const { EditorCore } = await import(core);
              const a = EditorCore.getInstance().media.getAssets().find(x => x.type === 'image' && x.name.startsWith(name));
              if (!a) return null;
              const buf = new Uint8Array(await a.file.arrayBuffer());
              let s = ''; for (let i = 0; i < buf.length; i += 0x8000) s += String.fromCharCode(...buf.subarray(i, i + 0x8000));
              return btoa(s);
            }""", [CORE, "mic-shoot"])
            if data:
                open(f"{OUT}/raster/{name}.png", "wb").write(base64.b64decode(data))
            notes.append({"raster": name, "shot": len(shots) - 1})

        async def history():
            return await pg.evaluate("""async (core) => {
              const { EditorCore } = await import(core);
              const d = EditorCore.getInstance().project.getActiveOrNull()?.settings.imageDocument;
              return (d?.history || []).map(h => h.name);
            }""", CORE)

        async def tool_state():
            return await pg.evaluate("""async (tools) => {
              const { useImageEditorTools } = await import(tools);
              const t = useImageEditorTools();
              return { tool: t.activeTool.value, size: t.brushSize.value, hardness: t.brushHardness.value,
                       opacity: t.brushOpacity.value, wandTol: t.wandTolerance.value, contiguous: t.wandContiguous.value,
                       selection: t.getLiveSelection() };
            }""", TOOLS)

        async def wait_idle(ms=350):
            await pg.wait_for_timeout(ms)

        def stop(step):
            return STOP == step

        # ---------------------------------------------------------------- boot
        await pg.goto(f"{BASE}/design-studio/edit?tour=1", timeout=180000)
        await pg.wait_for_selector("text=Export image", timeout=120000)
        await pg.wait_for_timeout(1500)
        # Rename the design (header title is the real rename field if present)
        # Turn off title-safe guides for a clean canvas
        await pg.click("button:has-text('Guides')")
        await pg.wait_for_timeout(300)

        # ---------------------------------------------------------------- set up the design file (fixture state)
        # The renderer always paints the main track first, so the backdrop for the final
        # composition is imported first (lands on the main track) and hidden with its eye toggle.
        await pg.click("text=Media")
        await pg.wait_for_timeout(500)
        async def upload(path, n_expected):
            await pg.evaluate(f"window.__harnessNextOpen = ['{path}']")
            await pg.locator("button.border-dashed").first.click()
            await pg.wait_for_function("""async ([core, n]) => {
                const { EditorCore } = await import(core);
                return EditorCore.getInstance().media.getAssets().filter(a => a.type === 'image').length >= n;
            }""", arg=[CORE, n_expected], timeout=30000)
            await pg.wait_for_timeout(1200)
        await upload("C:/Users/creator/Pictures/studio-backdrop.png", 1)
        await pg.locator("button[aria-label='Hide layer']").first.click()
        await pg.wait_for_timeout(400)
        await upload("C:/Users/creator/Pictures/mic-shoot.png", 2)
        await shot("imported")
        await pg.locator("button:has-text('mic-shoot.png')").first.click()
        await pg.wait_for_timeout(300)
        await raster("00_original")
        await pg.click("text=Properties")
        await pg.wait_for_timeout(400)
        canvas_box = [await box("canvas.block")]
        notes.append({"canvas_box": canvas_box[0]})
        await move(1400, 600)
        await shot("s1_original", tools=await tool_state())
        if stop("import"):
            return await finish(b)

        # ---------------------------------------------------------------- S2 Magic Eraser
        eraser_slot = pg.locator("[data-tool-slot] button[aria-label^='Eraser Tool']")
        eb = await box(eraser_slot)
        await move(eb[0] + eb[2] / 2, eb[1] + eb[3] / 2, steps=12)
        await shot("s2_hover_eraser", slot=eb)
        await pg.wait_for_timeout(650)  # hover opens the flyout after 450 ms
        await shot("s2_flyout_open", slot=eb, flyout=await box("[data-tool-flyout]"))
        item = pg.locator("[data-tool-flyout] [role=menuitem]:has-text('Magic Eraser Tool')")
        ib = await box(item)
        await move(ib[0] + 40, ib[1] + ib[3] / 2, steps=8)
        await shot("s2_flyout_pick", flyout=await box("[data-tool-flyout]"), item=ib)
        await pg.mouse.down(); cursor["down"] = True
        await pg.mouse.up(); cursor["down"] = False
        await wait_idle(300)
        tol = pg.locator("label:has-text('Tolerance') input[type=range]")
        await shot("s2_magic_selected", options=await box("label:has-text('Tolerance')"), tools=await tool_state())
        # set tolerance 32 -> 40 by dragging the real slider thumb
        tb = await box(tol)
        x32 = tb[0] + 8 + (tb[2] - 16) * 32 / 128
        x40 = tb[0] + 8 + (tb[2] - 16) * 56 / 128
        await move(x32, tb[1] + tb[3] / 2, steps=10)
        await pg.mouse.down(); cursor["down"] = True
        for k in range(1, 7):
            await move(x32 + (x40 - x32) * k / 6, tb[1] + tb[3] / 2)
            await shot("s2_tolerance_drag", slider=tb, tools=await tool_state())
        await pg.mouse.up(); cursor["down"] = False
        ts = await tool_state()
        if ts["wandTol"] != 56:
            notes.append({"slider_fill_fallback": "wandTolerance", "from": ts["wandTol"], "value": 56})
            await tol.fill("56")
            ts = await tool_state()
        await shot("s2_tolerance_set", slider=tb, tools=ts)
        # click the backdrop
        cx, cy = cv(980, 300)
        await move(cx, cy, steps=20)
        await shot("s2_aim", tools=ts, target_px=[980, 300])
        await pg.mouse.down(); cursor["down"] = True
        await shot("s2_click_down", target_px=[980, 300])
        await pg.mouse.up(); cursor["down"] = False
        await pg.wait_for_function("""async (core) => {
            const { EditorCore } = await import(core);
            const d = EditorCore.getInstance().project.getActiveOrNull()?.settings.imageDocument;
            return (d?.history || []).some(h => h.name === 'Magic eraser');
        }""", arg=CORE, timeout=20000)
        await pg.wait_for_timeout(700)
        await shot("s2_after_magic", history=await history())
        await raster("01_magic_eraser")
        if stop("magic"):
            return await finish(b)

        # ---------------------------------------------------------------- S3 Background Eraser on the contact shadow
        await move(eb[0] + eb[2] / 2, eb[1] + eb[3] / 2, steps=16)
        await pg.wait_for_timeout(650)
        await shot("s3_flyout_open", flyout=await box("[data-tool-flyout]"))
        item = pg.locator("[data-tool-flyout] [role=menuitem]:has-text('Background Eraser Tool')")
        ib = await box(item)
        await move(ib[0] + 40, ib[1] + ib[3] / 2, steps=8)
        await shot("s3_flyout_pick", item=ib)
        await pg.mouse.down(); await pg.mouse.up()
        await wait_idle(300)

        async def drag_slider(label, frm, to, lo, hi, shotlabel, frames=6, step=1):
            inp = pg.locator(f"label:has-text('{label}') input[type=range]").first
            sb = await box(inp)
            # thumb travel ~ track minus thumb width; aim at the value position
            xa = sb[0] + 8 + (sb[2] - 16) * (frm - lo) / (hi - lo)
            xb = sb[0] + 8 + (sb[2] - 16) * (to - lo) / (hi - lo)
            await move(xa, sb[1] + sb[3] / 2, steps=10)
            await pg.mouse.down(); cursor["down"] = True
            for k in range(1, frames + 1):
                await move(xa + (xb - xa) * k / frames, sb[1] + sb[3] / 2)
                await shot(shotlabel, slider=sb, tools=await tool_state())
            await pg.mouse.up(); cursor["down"] = False
            # nudge to the exact value with the arrow keys (focus stays on the range input)
            got = float(await inp.input_value())
            n = round((to - got) / step)
            for _ in range(abs(n)):
                await pg.keyboard.press("ArrowRight" if n > 0 else "ArrowLeft")
                await pg.wait_for_timeout(30)
            if n:
                notes.append({"slider_arrow_nudge": label, "from": got, "to": to, "presses": n})
                await shot(shotlabel + "_nudge", slider=sb, tools=await tool_state())
            return inp, sb

        async def ensure(inp, key, val, fillval):
            ts = await tool_state()
            if abs(ts[key] - val) > 1e-6:
                await inp.fill(str(fillval))
                notes.append({"slider_fill_fallback": key, "value": val})

        await shot("s3_bg_selected", tools=await tool_state())
        inp, _ = await drag_slider("Size", 24, 64, 1, 200, "s3_size_drag")
        await ensure(inp, "size", 64, 64)
        inp, _ = await drag_slider("Hardness", 0.8, 1.0, 0, 1, "s3_hard_drag", frames=4, step=0.05)
        await ensure(inp, "hardness", 1.0, 1)
        # Tolerance lives in useImageBackgroundEraser (not in tool_state); read the label text instead
        inp, tb = await drag_slider("Tolerance", 32, 96, 0, 128, "s3_tol_drag")
        tolv = await pg.locator("label:has-text('Tolerance') span").first.inner_text()
        if tolv.strip() != "96":
            await inp.fill("96"); notes.append({"slider_fill_fallback": "bgTolerance", "value": 96})
        samp = pg.locator("div.h-9 select").nth(0)
        lim = pg.locator("div.h-9 select").nth(1)
        sbx = await box(samp)
        await move(sbx[0] + sbx[2] / 2, sbx[1] + sbx[3] / 2, steps=10)
        await shot("s3_sampling_aim", select=sbx)
        await samp.select_option("once")
        await shot("s3_sampling_once", select=sbx)
        lbx = await box(lim)
        await move(lbx[0] + lbx[2] / 2, lbx[1] + lbx[3] / 2, steps=8)
        await lim.select_option("discontiguous")
        await shot("s3_limits_disc", select=lbx, options_bar=await box("div.h-9.border-b"))
        await pg.evaluate("document.activeElement && document.activeElement.blur()")

        async def stroke(points, label, every=2, settle=900):
            x, y = cv(*points[0])
            await move(x, y, steps=14)
            await shot(label + "_aim", px=list(points[0]), tools=await tool_state())
            await pg.mouse.down(); cursor["down"] = True
            await pg.wait_for_timeout(60)
            await shot(label, px=list(points[0]))
            for k, (px, py) in enumerate(points[1:], 1):
                x, y = cv(px, py)
                await move(x, y)
                if k % every == 0 or k == len(points) - 1:
                    await pg.wait_for_timeout(16)
                    await shot(label, px=[px, py])
            await pg.mouse.up(); cursor["down"] = False
            await pg.wait_for_timeout(settle)
            await shot(label + "_up", px=list(points[-1]), history=await history())

        def base_path(x0, x1, off, n):
            pts = []
            for k in range(n + 1):
                x = x0 + (x1 - x0) * k / n
                u = (x - 560) / 150
                yb = 600 + 24 * math.sqrt(max(0, 1 - u * u)) if abs(u) < 1 else 600
                pts.append((round(x, 1), round(yb + off, 1)))
            return pts

        shadow = [(round(470 - 65 * k / 8, 1), round(630 - 8 * k / 8, 1)) for k in range(9)] + base_path(405, 748, 16, 70)
        notes.append({"bg_stroke_px": shadow})
        await stroke(shadow, "s3_stroke")
        await raster("02_bg_eraser")
        if stop("bg"):
            return await finish(b)

        # ---------------------------------------------------------------- S4 Lasso -> Clone Stamp
        lasso_slot = pg.locator("[data-tool-slot] button[aria-label^='Lasso Tool']")
        lb = await box(lasso_slot)
        await move(lb[0] + lb[2] / 2, lb[1] + lb[3] / 2, steps=16)
        await pg.mouse.down(); await pg.mouse.up()
        await pg.wait_for_timeout(250)
        await shot("s4_lasso_selected", slot=lb, tools=await tool_state())
        ring = [(588, 384), (612, 380), (632, 381), (641, 390), (640, 402), (634, 413), (622, 421), (604, 423), (590, 414), (584, 398)]
        # Catmull-Rom densify (~6 px spacing; the tool drops points closer than 0.004 of the canvas)
        def cr(pts, per=4):
            out = []
            n = len(pts)
            for i in range(n):
                p0, p1, p2, p3 = pts[i - 1], pts[i], pts[(i + 1) % n], pts[(i + 2) % n]
                for t in [j / per for j in range(per)]:
                    t2, t3 = t * t, t * t * t
                    out.append(tuple(round(0.5 * ((2 * p1[c]) + (-p0[c] + p2[c]) * t + (2 * p0[c] - 5 * p1[c] + 4 * p2[c] - p3[c]) * t2 + (-p0[c] + 3 * p1[c] - 3 * p2[c] + p3[c]) * t3), 1) for c in (0, 1)))
            out.append(out[0])
            return out
        lasso_pts = cr(ring)
        notes.append({"lasso_px": lasso_pts})
        await stroke(lasso_pts, "s4_lasso", every=2, settle=500)
        sel = (await tool_state())["selection"]
        notes.append({"selection_after_lasso": sel})

        clone_slot = pg.locator("[data-tool-slot] button[aria-label^='Clone Stamp Tool']")
        cb = await box(clone_slot)
        await move(cb[0] + cb[2] / 2, cb[1] + cb[3] / 2, steps=18)
        await pg.mouse.down(); await pg.mouse.up()
        await pg.wait_for_timeout(250)
        await shot("s4_clone_selected", slot=cb, tools=await tool_state())
        inp, _ = await drag_slider("Size", 64, 22, 1, 200, "s4_size_drag", frames=5)
        await ensure(inp, "size", 22, 22)
        inp, _ = await drag_slider("Hardness", 1.0, 0.7, 0, 1, "s4_hard_drag", frames=4, step=0.05)
        await ensure(inp, "hardness", 0.7, 0.7)
        await pg.evaluate("document.activeElement && document.activeElement.blur()")
        # Alt-click the source: clean body 40 px above the fleck, same x (shading runs along x only)
        sx, sy = cv(614, 360)
        await move(sx, sy, steps=18)
        await shot("s4_source_aim", px=[614, 360])
        await pg.keyboard.down("Alt"); cursor["alt"] = True
        await pg.wait_for_timeout(80)
        await shot("s4_alt_held", px=[614, 360])
        await pg.mouse.down(); cursor["down"] = True
        await shot("s4_alt_click", px=[614, 360])
        await pg.mouse.up(); cursor["down"] = False
        await pg.keyboard.up("Alt"); cursor["alt"] = False
        await pg.wait_for_timeout(250)
        await shot("s4_source_set", px=[614, 360], marker=await box("div.size-3.rounded-full.bg-brand"))
        # the stamp stroke over the fleck (offset fixed at stroke start: (0, -40))
        cpath = [(614, 400), (618, 399), (622, 398), (626, 398), (629, 395), (632, 394), (635, 398), (637, 402), (636, 405),
                 (633, 408), (629, 409), (625, 409), (621, 409), (617, 408), (614, 406), (612, 403)]
        dense = []
        for (a, c), (b2, d) in zip(cpath, cpath[1:]):
            for j in range(3):
                dense.append((round(a + (b2 - a) * j / 3, 1), round(c + (d - c) * j / 3, 1)))
        dense.append(cpath[-1])
        notes.append({"clone_px": dense, "clone_source_px": [614, 360]})
        await stroke(dense, "s4_clone", every=2, settle=1000)
        await raster("03_clone")
        await pg.keyboard.press("Escape")
        await pg.wait_for_timeout(300)
        await shot("s4_deselected", tools=await tool_state(), history=await history())
        if stop("clone"):
            return await finish(b)

        # ---------------------------------------------------------------- S5 composition
        eye = pg.locator("button[aria-label='Show layer']").first
        eyb = await box(eye)
        await move(eyb[0] + eyb[2] / 2, eyb[1] + eyb[3] / 2, steps=20)
        await shot("s5_eye_aim", eye=eyb, layers=await box("text=Layers"))
        await pg.mouse.down(); await pg.mouse.up()
        await pg.wait_for_timeout(900)
        await shot("s5_backdrop_shown", eye=eyb)
        # Type tool → click the canvas → headline
        tslot = pg.locator("[data-tool-slot] button[aria-label^='Horizontal Type Tool']")
        tb2 = await box(tslot)
        await move(tb2[0] + tb2[2] / 2, tb2[1] + tb2[3] / 2, steps=18)
        await pg.mouse.down(); await pg.mouse.up()
        await pg.wait_for_timeout(200)
        tx, ty = cv(985, 330)
        await move(tx, ty, steps=20)
        await shot("s5_type_aim", px=[985, 330])
        await pg.mouse.down(); await pg.mouse.up()
        await pg.wait_for_timeout(900)
        await shot("s5_text_inserted")
        trow = pg.locator("button:has-text('Text')").last
        trb = await box(trow)
        await move(trb[0] + trb[2] / 2, trb[1] + trb[3] / 2, steps=16)
        await pg.mouse.down(); await pg.mouse.up()
        await pg.wait_for_timeout(300)
        await pg.click("text=Properties")
        await pg.wait_for_timeout(400)
        ta = pg.locator("textarea[aria-label='Text content']")
        tab = await box(ta)
        await move(tab[0] + tab[2] / 2, tab[1] + tab[3] / 2, steps=14)
        await ta.click()
        await pg.keyboard.press("Control+A")
        for i, ch in enumerate("NEW MIC"):
            await pg.keyboard.type(ch)
            await pg.wait_for_timeout(40)
            await shot("s5_typing", field=tab)
        # Font: Montserrat 900, size 120
        ff = pg.locator("[aria-label='Font family']")
        fb = await box(ff)
        await move(fb[0] + fb[2] / 2, fb[1] + fb[3] / 2, steps=10)
        await ff.click()
        await pg.wait_for_timeout(400)
        opt = pg.locator("[role=option]:has-text('Montserrat')").first
        ob = await box(opt)
        if ob:
            await move(ob[0] + 30, ob[1] + ob[3] / 2, steps=8)
            await shot("s5_font_menu", option=ob)
            await opt.click()
        else:
            await pg.keyboard.press("Escape")
            notes.append({"font_menu": "Montserrat option not found"})
        await pg.wait_for_timeout(400)
        wsel = pg.locator("[aria-label='Font weight']").first
        wb = await box(wsel)
        await move(wb[0] + wb[2] / 2, wb[1] + wb[3] / 2, steps=10)
        try:
            tag = await wsel.evaluate("e => e.tagName")
            if tag == "SELECT":
                await wsel.select_option("900")
            else:
                await wsel.click(); await pg.wait_for_timeout(300)
                await pg.locator("[role=option]:has-text('Black'), [role=option]:has-text('900')").first.click()
        except Exception as e:
            notes.append({"weight_error": str(e)[:200]})
        await pg.wait_for_timeout(300)
        await shot("s5_weight")
        size_rng = pg.locator("input[type=range][aria-label='Size']").first
        size_txt = pg.locator("input[aria-label='Size']:not([type=range])").first
        try:
            rb3 = await box(size_rng)
            cur = float(await size_rng.input_value())
            xa = rb3[0] + 8 + (rb3[2] - 16) * (cur - 8) / 292
            xb = rb3[0] + 8 + (rb3[2] - 16) * (120 - 8) / 292
            await move(xa, rb3[1] + rb3[3] / 2, steps=10)
            await pg.mouse.down(); cursor["down"] = True
            for k in range(1, 9):
                await move(xa + (xb - xa) * k / 8, rb3[1] + rb3[3] / 2)
                await pg.wait_for_timeout(30)
                await shot("s5_size_drag", slider=rb3)
            await pg.mouse.up(); cursor["down"] = False
            got = float(await size_rng.input_value()); n = round(120 - got)
            for _ in range(abs(n)):
                await pg.keyboard.press("ArrowRight" if n > 0 else "ArrowLeft"); await pg.wait_for_timeout(30)
            if n: notes.append({"slider_arrow_nudge": "font Size", "from": got, "to": 120, "presses": n})
            await pg.wait_for_timeout(200)
            v = await size_txt.input_value()
            notes.append({"font_size_after_drag": v})
            if v.strip() != "120":
                await size_txt.fill("120"); await pg.keyboard.press("Enter")
                notes.append({"font_size_fill_fallback": v})
        except Exception as e:
            notes.append({"size_error": str(e)[:200]})
        await pg.wait_for_timeout(600)
        await pg.evaluate("document.activeElement && document.activeElement.blur()")
        await shot("s5_text_styled")
        # Move tool, click empty area to drop the selection handles for a clean look
        await pg.keyboard.press("v")
        await pg.wait_for_timeout(200)
        await move(1400, 940, steps=16)
        await pg.mouse.down(); await pg.mouse.up()
        await pg.wait_for_timeout(500)
        await shot("s5_composed", history=await history())
        if stop("compose"):
            return await finish(b)

        # ---------------------------------------------------------------- S6 Export
        exb = pg.locator("button:has-text('Export image')").first
        xb2 = await box(exb)
        await move(xb2[0] + xb2[2] / 2, xb2[1] + xb2[3] / 2, steps=20)
        await shot("s6_export_aim", button=xb2)
        await exb.click()
        await pg.wait_for_selector("text=Destination", timeout=10000)
        await pg.wait_for_timeout(500)
        await shot("s6_dialog", dialog=await box("[role=dialog]"))
        go = pg.locator("[role=dialog] button:has-text('Save and export')").last
        gb = await box(go)
        await move(gb[0] + gb[2] / 2, gb[1] + gb[3] / 2, steps=18)
        await shot("s6_go_aim", button=gb, dialog=await box("[role=dialog]"))
        await pg.mouse.down(); await pg.mouse.up()
        for k in range(6):
            await pg.wait_for_timeout(120)
            await shot("s6_exporting", dialog=await box("[role=dialog]"))
            if await pg.locator("text=Export complete").count():
                break
        await pg.wait_for_selector("text=Export complete", timeout=30000)
        await pg.wait_for_timeout(400)
        await shot("s6_done", dialog=await box("[role=dialog]"))
        ipc = await pg.evaluate("window.__harness.ipcLog.filter(e => e.cmd.includes('write_file') || e.cmd.includes('dialog'))")
        notes.append({"export_ipc": ipc})
        notes.append({"stopped": "end"})
        await finish(b)


async def finish(b):
    json.dump({"shots": shots, "notes": notes}, open(f"{OUT}/capture.json", "w"), indent=1)
    open(f"{OUT}/console.log", "w").write("\n".join(logs))
    await b.close()

async def runner():
    try:
        await main()
    finally:
        json.dump({"shots": shots, "notes": notes}, open(f"{OUT}/capture.json", "w"), indent=1)
        open(f"{OUT}/console.log", "w").write("\n".join(logs))
asyncio.run(runner())
