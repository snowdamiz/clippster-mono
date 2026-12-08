"""Builds the film timeline (film.json) from capture.json: which real-UI screenshot is
on screen when, camera keyframes, cursor path/clicks, captions and overlays.
All times in seconds; 120 BPM → clicks/cuts on the 0.25 s grid."""
import json, sys

CAP = json.load(open(sys.argv[1]))
OUT = sys.argv[2]
shots = CAP["shots"]

def by(label):
    return [s for s in shots if s["label"] == label]

def one(label, which=0):
    return by(label)[which]

def ctr(label, key, which=0, fx=0.5, fy=0.5):
    b = one(label, which)["boxes"][key]
    return [round(b[0] + b[2] * fx, 1), round(b[1] + b[3] * fy, 1)]

images, cam, cursor, clicks, texts, scenes = [], [], [], [], [], []

def img(t, label, which=0, fade=0.12):
    images.append({"t": round(t, 4), "file": one(label, which)["file"], "fade": fade})

def seq(t0, t1, label):
    ss = by(label)
    n = len(ss)
    for k, s in enumerate(ss):
        images.append({"t": round(t0 + (t1 - t0) * k / n, 4), "file": s["file"], "fade": 0})

def cm(t, cx, cy, z, ease="io"):
    cam.append({"t": t, "cx": cx, "cy": cy, "z": z, "ease": ease})

def cur(t, xy, ease="io"):
    cursor.append({"t": t, "x": xy[0], "y": xy[1], "ease": ease})

def click(t, xy):
    cur(t, xy)
    clicks.append({"t": t, "x": xy[0], "y": xy[1]})

def txt(t0, t1, text, kind="caption", **kw):
    texts.append({"t0": t0, "t1": t1, "text": text, "kind": kind, **kw})

FULL = 1 / 0.9  # full-bleed zoom

# ------------------------------------------------------------------ S1 Hook 0–4.75
scenes.append({"name": "s1_hook", "t0": 0.0, "t1": 4.75})
img(0.0, "landing", fade=0)
cm(0.0, 720, 405, 1.0); cm(0.55, 720, 405, 1.0)
cur(0.0, [980, 330]); click(0.75, ctr("landing", "new_btn"))
img(0.85, "quick_dialog_open")
cm(0.85, 720, 405, 1.0); cm(1.5, 720, 420, 1.45)
click(1.5, ctr("quick_dialog_open", "thumb"))
img(1.58, "quick_dialog_thumb")
cm(1.75, 720, 420, 1.45); cm(2.5, 720, 458, 2.05)
cur(2.6, ctr("quick_dialog_thumb", "editable", fx=0.62, fy=0.55))
cur(3.5, ctr("quick_dialog_thumb", "quick", fx=0.45, fy=0.62))
cm(4.75, 720, 455, 2.1)
txt(1.75, 4.65, "A finished thumbnail—or room to make it yours.", "headline")

# ------------------------------------------------------------------ S2 Quick 4.75–12.25
scenes.append({"name": "s2_quick", "t0": 4.75, "t1": 12.25})
click(5.0, ctr("quick_dialog_thumb", "quick", fx=0.45, fy=0.62))
img(5.05, "quick_dialog_mode")
cm(5.0, 720, 455, 2.1); cm(5.5, 720, 440, 1.5)
cur(5.4, ctr("quick_dialog_name", "field", fx=0.3))
seq(5.45, 5.95, "quick_dialog_name")
img(6.0, "quick_dialog_ready", fade=0)
click(6.25, ctr("quick_dialog_ready", "create"))
img(6.35, "quick_session_empty", fade=0)
cm(6.25, 720, 440, 1.5, ease="o"); cm(6.35, 215, 610, 1.55, ease="cut"); cm(7.6, 215, 640, 1.65)
cur(6.5, ctr("quick_session_empty", "composer", fx=0.4))
seq(6.55, 7.6, "quick_brief")
img(7.65, "quick_sending", fade=0)
img(8.0, "quick_plan")
cm(8.0, 215, 560, 1.55)
click(8.5, ctr("quick_plan", "generate", fx=0.5))
img(8.55, "quick_generating_1")
cm(8.6, 215, 560, 1.55); cm(9.0, 760, 430, 1.15)
img(9.0, "quick_generating_2", fade=0)
img(9.5, "quick_results", fade=0)
cm(9.5, 760, 430, 1.15); cm(10.1, 800, 420, 1.42)
txt(8.55, 12.2, "Sped up · sample artwork staged for this demo", "disclose")
full = one("quick_results")["boxes"]["full"]
on_text = [full[0] + full[2] * 0.62, full[1] + full[3] * 0.2]
cur(10.25, on_text)
click(10.5, on_text)
img(10.55, "quick_click_text", fade=0)
txt(9.75, 12.2, "Quick: text baked into the image", "caption")
cm(10.75, 800, 420, 1.42); cm(11.5, 880, 360, 1.18)
click(11.75, ctr("quick_results", "accept"))
img(11.82, "quick_accepted")
cm(12.1, 880, 360, 1.12)
txt(4.9, 6.3, "1 · Quick", "tag")

# ------------------------------------------------------------------ S3 transition 12.25–14.75
scenes.append({"name": "s3_switch", "t0": 12.25, "t1": 14.75})
img(12.25, "landing_with_quick", fade=0)
cm(12.25, 720, 405, 0.9, ease="cut"); cm(12.6, 720, 405, 1.0)
cur(12.3, [700, 300])
txt(12.4, 14.65, "New project, same brief", "caption")
txt(12.4, 14.55, "2 · Editable", "tag")
click(12.75, ctr("landing_with_quick", "new_btn"))
img(12.85, "editable_dialog_open")
cm(12.85, 720, 405, 1.0); cm(13.25, 720, 430, 1.45)
click(13.25, ctr("editable_dialog_open", "thumb"))
img(13.32, "editable_dialog_thumb")
cm(13.4, 720, 440, 1.6); cm(13.75, 720, 455, 1.75)
click(13.75, ctr("editable_dialog_thumb", "editable", fx=0.45, fy=0.62))
img(13.8, "editable_dialog_mode", fade=0)
cur(13.95, ctr("editable_dialog_name", "field", fx=0.3))
seq(14.0, 14.3, "editable_dialog_name")
img(14.32, "editable_dialog_ready", fade=0)
click(14.5, ctr("editable_dialog_ready", "create"))
cm(14.5, 720, 455, 1.75)

# ------------------------------------------------------------------ S4 Editable 14.75–18.75
scenes.append({"name": "s4_editable", "t0": 14.75, "t1": 18.75})
img(14.6, "editable_session_empty", fade=0)
cm(14.6, 215, 640, 1.65, ease="cut")
cur(14.75, ctr("editable_session_empty", "composer", fx=0.4))
seq(14.8, 15.55, "editable_brief")
img(15.6, "editable_sending", fade=0)
img(15.9, "editable_plan")
cm(15.9, 215, 560, 1.55)
click(16.25, ctr("editable_plan", "generate", fx=0.5))
img(16.3, "editable_generating_1")
cm(16.3, 215, 560, 1.55); cm(16.6, 760, 430, 1.15)
img(16.75, "editable_results", fade=0)
cm(16.75, 760, 430, 1.15); cm(17.3, 915, 400, 1.5)
txt(16.3, 18.72, "Sped up · sample artwork staged for this demo", "disclose")
txt(16.8, 18.72, "Editable: text-free plate + recipe", "caption")
cm(17.9, 1000, 330, 1.35)
click(18.0, ctr("editable_results", "accept"))
img(18.05, "editable_accepted")
click(18.5, ctr("editable_accepted", "open_editor"))

# ------------------------------------------------------------------ S5 Editor 18.75–25.0
scenes.append({"name": "s5_editor", "t0": 18.75, "t1": 25.0})
img(18.75, "editor_open", fade=0)
cm(18.75, 720, 405, 1.0, ease="cut"); cm(19.2, 860, 420, 1.2)
txt(18.85, 20.6, "2 · Editable · Image Editor", "tag")
click(19.25, ctr("editor_open", "hook_row", fx=0.3))
img(19.3, "editor_hook_selected")
cm(19.3, 860, 420, 1.2); cm(19.8, 835, 405, 1.39)
txt(19.3, 20.85, "Live text layer", "caption")
click(20.0, ctr("editor_hook_selected", "content", fx=0.5, fy=0.4))
img(20.05, "editor_hook_selectall", fade=0)
img(20.25, "editor_hook_cleared", fade=0)
seq(20.3, 20.95, "editor_hook_type")
img(21.0, "editor_hook_rewritten", fade=0)
txt(20.6, 21.65, "Rewrite", "step")
d0 = one("editor_drag_start")["boxes"]["cursor"]
cm(21.0, 835, 405, 1.39); cm(21.4, 640, 420, 1.75)
cur(21.25, d0[:2])
clicks.append({"t": 21.5, "x": d0[0], "y": d0[1], "hold": 0.75})
drags = by("editor_drag")
for k, s in enumerate(drags):
    tt = 21.5 + 0.75 * (k + 1) / len(drags)
    images.append({"t": round(tt - 0.075, 4), "file": s["file"], "fade": 0})
    cursor.append({"t": round(tt, 4), "x": s["boxes"]["cursor"][0], "y": s["boxes"]["cursor"][1], "ease": "lin"})
img(22.3, "editor_dragged", fade=0)
txt(21.55, 22.6, "Reposition", "step")
cm(22.3, 640, 420, 1.75); cm(22.75, 820, 380, 1.3)
click(22.75, ctr("editor_color_field", "color"))
img(22.8, "editor_color_field", fade=0)
img(22.82, "editor_color_open", fade=0.1)
cur(23.0, ctr("editor_color_open", "hex", fx=0.4))
seq(23.05, 23.55, "editor_color_type")
img(23.6, "editor_color_set", fade=0)
txt(22.9, 24.0, "Restyle", "step")
img(24.05, "editor_styled", fade=0.12)
cm(24.05, 820, 380, 1.3); cm(24.5, 640, 430, 1.62)
cur(24.3, [900, 640])

# ------------------------------------------------------------------ S6 Export 25.0–26.75
scenes.append({"name": "s6_export", "t0": 25.0, "t1": 26.75})
cm(25.0, 900, 260, 1.05)
click(25.0, ctr("editor_styled", "export"))
img(25.1, "export_dialog")
cm(25.15, 900, 260, 1.05); cm(25.45, 720, 430, 1.55)
click(25.5, ctr("export_dialog", "save"))
img(25.55, "export_progress")
img(25.9, "export_done", fade=0.15)
cm(25.9, 720, 430, 1.55); cm(26.4, 720, 425, 1.8)

# ------------------------------------------------------------------ S7 End card 26.75–30
scenes.append({"name": "s7_end", "t0": 26.75, "t1": 30.0})
cm(26.75, 720, 425, 1.8, ease="cut"); cm(30.0, 720, 425, 1.8)
texts.append({"t0": 26.75, "t1": 30.0, "kind": "endcard", "text": ""})

# Cursor holds still, then travels in the last 0.5 s before its next target
cursor.sort(key=lambda x: x["t"])
held = []
for a, b in zip(cursor, cursor[1:]):
    held.append(a)
    if b["ease"] != "lin" and b["t"] - a["t"] > 0.65:
        held.append({"t": round(b["t"] - 0.5, 4), "x": a["x"], "y": a["y"], "ease": "io"})
held.append(cursor[-1])
cursor[:] = held
images.sort(key=lambda x: x["t"])
cam.sort(key=lambda x: x["t"])
cursor.sort(key=lambda x: x["t"])
json.dump({"duration": 30.0, "fps": 30, "bpm": 120, "images": images, "cam": cam, "cursor": cursor,
           "clicks": clicks, "texts": texts, "scenes": scenes,
           "cursorHide": [[26.75, 30.0]]}, open(OUT, "w"), indent=1)
print(len(images), "image events;", len(clicks), "clicks")
