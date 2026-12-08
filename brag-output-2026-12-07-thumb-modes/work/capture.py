"""Drives the REAL Clippster client (harness: fixture backend + Tauri shim) through
both thumbnail workflows and records screenshots + element boxes for the film.

Output: OUT/shots/<n>_<label>.jpg (3840x2160, DPR 2) and OUT/capture.json
"""
import asyncio, json, sys, time
from playwright.async_api import async_playwright

BASE = "http://localhost:5199"
OUT = sys.argv[1]
DPR = float(sys.argv[2]) if len(sys.argv) > 2 else 2
BRIEF = ("Video: “I Climbed Mount Cinder Overnight.” Hook text: 12 HOURS UP. "
         "Me small on the ridge at sunrise, crater glowing, text on the right.")

shots, logs = [], []
t0 = time.time()


async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path="/usr/bin/google-chrome",
                                    args=["--force-color-profile=srgb", "--font-render-hinting=none"])
        ctx = await b.new_context(viewport={"width": 1440, "height": 810}, device_scale_factor=DPR)
        pg = await ctx.new_page()
        pg.on("console", lambda m: logs.append(f"{m.type}: {m.text}"[:400]))
        pg.on("pageerror", lambda e: logs.append(f"PAGEERROR: {e}"[:600]))

        async def box(loc):
            bb = await loc.bounding_box()
            return None if not bb else [round(bb["x"], 1), round(bb["y"], 1), round(bb["width"], 1), round(bb["height"], 1)]

        async def shot(label, **boxes):
            n = len(shots)
            path = f"{OUT}/shots/{n:03d}_{label}.jpg"
            await pg.screenshot(path=path, type="jpeg", quality=92)
            rec = {"i": n, "label": label, "file": path.split("/")[-1], "url": pg.url,
                   "t": round(time.time() - t0, 2), "boxes": {}}
            for k, loc in boxes.items():
                rec["boxes"][k] = await box(loc) if not isinstance(loc, list) else loc
            shots.append(rec)
            print(f"[{rec['t']:6.1f}s] {n:03d} {label}", flush=True)
            return rec

        async def type_slow(loc, text, every=3, label="type", extra=None):
            await loc.click()
            for i, ch in enumerate(text):
                await pg.keyboard.type(ch)
                if (i + 1) % every == 0 or i == len(text) - 1:
                    await pg.wait_for_timeout(30)
                    await shot(label, field=loc, **(extra or {}))

        async def settle(ms=450):
            await pg.wait_for_timeout(ms)

        # ---------------------------------------------------------------- landing
        await pg.goto(f"{BASE}/ai-image")
        await pg.wait_for_selector("text=Explore on my own", timeout=15000)
        await pg.get_by_text("Explore on my own").click()
        await settle(900)
        new_btn = pg.get_by_role("button", name="New project").first
        await shot("landing", new_btn=new_btn)

        async def open_dialog_and_create(mode, name):
            await new_btn.click()
            dlg = pg.get_by_role("dialog")
            await dlg.wait_for()
            await settle(450)
            thumb = dlg.get_by_role("radio", name="Thumbnail")
            await shot(f"{mode}_dialog_open", dialog=dlg, thumb=thumb, image=dlg.get_by_role("radio", name="Image"))
            await thumb.click()
            await settle(450)
            quick = dlg.get_by_role("radio", name="Quick")
            editable = dlg.get_by_role("radio", name="Editable")
            await shot(f"{mode}_dialog_thumb", dialog=dlg, quick=quick, editable=editable,
                       workflow=dlg.get_by_role("radiogroup", name="Thumbnail workflow"))
            if mode == "quick":
                await quick.click()
                await settle(350)
                await shot(f"{mode}_dialog_mode", dialog=dlg, quick=quick, editable=editable)
            else:
                await shot(f"{mode}_dialog_mode", dialog=dlg, quick=quick, editable=editable)
            name_in = dlg.get_by_label("Project name")
            create = dlg.get_by_role("button", name="Create")
            await type_slow(name_in, name, every=3, label=f"{mode}_dialog_name", extra={"create": create, "dialog": dlg})
            await shot(f"{mode}_dialog_ready", dialog=dlg, create=create, quick=quick, editable=editable)
            await create.click()
            await pg.wait_for_url("**/ai-image/thumbnail**", timeout=10000)
            await pg.wait_for_selector("textarea", timeout=10000)
            await settle(800)

        async def thumbnail_flow(mode):
            comp = pg.locator("textarea").last
            mode_seg = pg.locator("[role=radiogroup], [role=tablist]").first
            await shot(f"{mode}_session_empty", composer=comp)
            await type_slow(comp, BRIEF, every=4, label=f"{mode}_brief")
            await pg.keyboard.press("Enter")
            await settle(250)
            await shot(f"{mode}_sending", composer=comp)
            gen = pg.get_by_role("button", name=f"Generate {mode} thumbnail")
            await gen.wait_for(timeout=10000)
            await settle(500)
            plan = pg.get_by_text("Thumbnail plan").first
            await shot(f"{mode}_plan", generate=gen, plan=plan)
            await gen.click()
            await settle(350)
            await shot(f"{mode}_generating_1", status=pg.get_by_text("Generating thumbnail…").first)
            await pg.wait_for_timeout(1100)
            await shot(f"{mode}_generating_2", status=pg.get_by_text("Generating thumbnail…").first)

        # ---------------------------------------------------------------- QUICK
        await open_dialog_and_create("quick", "Mount Cinder — Quick")
        await thumbnail_flow("quick")
        accept = pg.get_by_role("button", name="Accept & save to library")
        await accept.wait_for(timeout=15000)
        await settle(900)
        cands = pg.locator("button[aria-pressed]")
        full = pg.get_by_alt_text("Full preview")
        await shot("quick_results", accept=accept, cand0=cands.nth(0), cand1=cands.nth(1), full=full)
        await cands.nth(1).click(); await settle(500)
        await shot("quick_cand1", accept=accept, cand0=cands.nth(0), cand1=cands.nth(1), full=full)
        await cands.nth(0).click(); await settle(500)
        await shot("quick_cand0", accept=accept, cand0=cands.nth(0), cand1=cands.nth(1), full=full)
        # Hover over the baked hook text in the full preview: it is an <img>, nothing selects.
        fb = await full.bounding_box()
        await pg.mouse.move(fb["x"] + fb["width"] * 0.72, fb["y"] + fb["height"] * 0.18)
        await pg.mouse.down(); await pg.mouse.up()
        await settle(300)
        await shot("quick_click_text", full=full, accept=accept)
        await accept.click()
        await pg.get_by_role("button", name="Accepted").wait_for(timeout=10000)
        await settle(600)
        await shot("quick_accepted", accepted=pg.get_by_role("button", name="Accepted"), full=full)
        postgen = pg.get_by_text("Edit", exact=False)
        await pg.mouse.wheel(0, 900); await settle(600)
        await shot("quick_postgen_scroll", full=full)
        await pg.mouse.wheel(0, -2000); await settle(500)

        # ---------------------------------------------------------------- back → EDITABLE
        await pg.get_by_role("button", name="Back to projects").first.click()
        await pg.wait_for_url("**/ai-image", timeout=10000)
        await settle(1200)
        await shot("landing_with_quick", new_btn=new_btn)
        await open_dialog_and_create("editable", "Mount Cinder — Editable")
        await thumbnail_flow("editable")
        acc_e = pg.get_by_role("button", name="Accept editable")
        await acc_e.wait_for(timeout=15000)
        await settle(1200)
        await shot("editable_results", accept=acc_e,
                   plate=pg.get_by_alt_text("Plate"), feed=pg.get_by_alt_text("Editable feed preview"),
                   layers=pg.get_by_text("Text layers").first)
        await acc_e.click()
        open_ed = pg.get_by_role("button", name="Open in Image Editor").last
        await open_ed.wait_for(timeout=20000)
        await settle(700)
        await shot("editable_accepted", open_editor=open_ed)
        # HARNESS WORKAROUND (documented): the local SQLite copy written during Accept is
        # stale (ProjectManager.isLoading stays true after createNewProject, so SaveManager
        # skips saves). Write the document that Accept serialized and sent to the backend
        # into that local row — i.e. the save SaveManager skipped. (Deleting the row instead
        # cascades to opencut_media_assets and loses the plate.)
        stale = await pg.evaluate("""async () => {
          const api = window.__harnessApi; const p = [...api.imageProjects.values()].pop();
          const id = p.project_data.metadata.id; const db = await window.__harness.getDb();
          const before = db.exec("select project_data from opencut_projects where id = '" + id + "'");
          const localTracks = before.length ? JSON.parse(before[0].values[0][0]).scenes.map(s => s.tracks.length) : null;
          db.run("update opencut_projects set project_data = ? where id = ?", [JSON.stringify(p.project_data), id]);
          return {id, localTracks, backendTracks: p.project_data.scenes.map(s => s.tracks.length)};
        }""")
        print("stale-local workaround:", stale, flush=True)
        await open_ed.click()
        await pg.wait_for_url("**/design-studio/edit**", timeout=15000)
        layers_hdr = pg.get_by_text("Layers", exact=True).first
        hook_row = pg.get_by_role("button", name="hook", exact=True)
        await hook_row.wait_for(timeout=20000)
        await settle(2500)
        canvas = pg.locator("canvas").first
        cvs = await pg.evaluate("""() => { const cs=[...document.querySelectorAll('canvas')].map(c=>{const r=c.getBoundingClientRect(); return [r.x,r.y,r.width,r.height]}); cs.sort((a,b)=>b[2]*b[3]-a[2]*a[3]); return cs[0]; }""")
        export_btn = pg.get_by_role("button", name="Export image").first
        await shot("editor_open", hook_row=hook_row, layers=layers_hdr, canvas=list(cvs), export=export_btn)
        await hook_row.click()
        await settle(700)
        content = pg.get_by_label("Text content")
        await shot("editor_hook_selected", hook_row=hook_row, content=content, canvas=list(cvs))
        # Rewrite the hook text
        await content.click()
        await pg.keyboard.press("Control+A")
        await settle(200)
        await shot("editor_hook_selectall", content=content, canvas=list(cvs))
        await pg.keyboard.press("Backspace")
        await settle(200)
        await shot("editor_hook_cleared", content=content, canvas=list(cvs))
        for i, ch in enumerate("I MADE IT!"):
            await pg.keyboard.type(ch)
            await pg.wait_for_timeout(40)
            await shot("editor_hook_type", content=content, canvas=list(cvs))
        await settle(500)
        await shot("editor_hook_rewritten", content=content, canvas=list(cvs))
        # Reposition by dragging on the canvas (Move tool)
        x0, y0, w0, h0 = cvs
        sx = x0 + w0 * 0.665; sy = y0 + h0 * 0.30
        tx = x0 + w0 * 0.615; ty = y0 + h0 * 0.205
        await pg.mouse.move(sx, sy); await settle(200)
        await shot("editor_drag_start", canvas=list(cvs), cursor=[sx, sy, 0, 0])
        await pg.mouse.down()
        steps = 10
        for k in range(1, steps + 1):
            cx = sx + (tx - sx) * k / steps; cy = sy + (ty - sy) * k / steps
            await pg.mouse.move(cx, cy)
            await pg.wait_for_timeout(40)
            await shot("editor_drag", canvas=list(cvs), cursor=[cx, cy, 0, 0])
        await pg.mouse.up()
        await settle(500)
        posx = pg.locator("text=X").first
        await shot("editor_dragged", canvas=list(cvs), cursor=[tx, ty, 0, 0])
        # Adjust one supported style property: text Color
        color_sw = pg.get_by_role("button", name="Pick color").first
        await color_sw.scroll_into_view_if_needed()
        await settle(300)
        await shot("editor_color_field", color=color_sw, canvas=list(cvs))
        await color_sw.click()
        await settle(400)
        hex_in = pg.locator(".color-picker-popup input").first
        await shot("editor_color_open", hex=hex_in, color=color_sw, canvas=list(cvs))
        await hex_in.click(); await pg.keyboard.press("Control+A")
        for ch in "#FFD23F":
            await pg.keyboard.type(ch)
            await pg.wait_for_timeout(40)
            await shot("editor_color_type", hex=hex_in, canvas=list(cvs))
        await settle(500)
        await shot("editor_color_set", hex=hex_in, canvas=list(cvs))
        await pg.keyboard.press("Escape")
        await pg.mouse.click(x0 + w0 * 0.5, y0 + h0 + 40)  # click empty stage area to close picker
        await settle(600)
        await shot("editor_styled", canvas=list(cvs), export=export_btn)
        # Export
        await export_btn.click()
        dlg = pg.get_by_role("dialog")
        await dlg.wait_for(); await settle(500)
        save_btn = dlg.get_by_role("button", name="Save and export")
        await shot("export_dialog", dialog=dlg, save=save_btn)
        await save_btn.click()
        await settle(150)
        await shot("export_progress", dialog=dlg)
        await dlg.get_by_text("Export complete").wait_for(timeout=20000)
        await settle(500)
        await shot("export_done", dialog=dlg)
        info = await pg.evaluate("() => ({saved: window.__harness.savedDialogPaths, ipc: window.__harness.ipcLog.filter(x => x.cmd === 'plugin:fs|write_file')})")
        print("export:", info, flush=True)
        with open(f"{OUT}/export_info.json", "w") as f:
            json.dump({"stale_workaround": stale, **info}, f, indent=1)

        with open(f"{OUT}/capture.json", "w") as f:
            json.dump({"dpr": DPR, "shots": shots}, f, indent=1)
        await b.close()

try:
    asyncio.run(main())
finally:
    with open(f"{OUT}/console.log", "w") as f:
        f.write("\n".join(logs))
    with open(f"{OUT}/capture.partial.json", "w") as f:
        json.dump({"dpr": DPR, "shots": shots}, f, indent=1)
