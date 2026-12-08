# Composites the film from real editor captures (cap/*.jpg, 3x density of a 1280x720 CSS viewport).
# Overlays added here: camera crop, cursor, selection->interval connector, captions, keycaps,
# the disclosed ripple interpolation (S5), and the end card.
import json, math, os, sys
from PIL import Image, ImageDraw, ImageFont, ImageFilter

FPS = 30; DUR = 25.0; N = int(DUR * FPS); W, H = 1920, 1080; DPR = 3
CAP = "cap/"; OUT = "film/frames/"; os.makedirs(OUT, exist_ok=True)
M = json.load(open(CAP + "meta.json")); S = M["states"]
BRAND = (56, 189, 248); PANEL = (14, 16, 21); CANVAS = (10, 12, 16); FG = (238, 240, 244); MUTED = (149, 157, 171)
IF = "/usr/share/fonts/opentype/inter/"
def font(w, s): return ImageFont.truetype(IF + f"Inter-{w}.otf", s)

# ---------- schedule (seconds) ----------
T_HOOK_END = 2.5
T_PLAY0 = 2.5; DUR0 = M["dur0"]           # original take playback 2.5 -> 8.8
T_SEL = 9.0
T_PRESS = 9.6; T_STEP = 0.15             # mousedown on "and", then one word per step
T_RELEASE = T_PRESS + 6 * T_STEP + 0.1   # 10.6
T_TO_DEL = 11.45; T_DEL_CLICK = 11.95
T_DIALOG = 12.05; T_TO_CONF = 12.7; T_CONF_CLICK = 13.25
T_RIPPLE = 13.35; RIP = 1.35             # interpolation 13.35 -> 14.7
T_PLAY1 = 15.6; DUR1 = M["dur1"]         # edited take 15.6 -> 19.83
T_UNDO_KEY = 20.45; T_UNDO = 20.55; T_REDO_KEY = 21.75; T_REDO = 21.85
T_END = 23.0

# ---------- camera ----------
MAIN = (0, 0, 1280)  # full viewport; height = width*9/16
def cam_at(t):
    x, y, w = MAIN
    if t < T_HOOK_END:  # slow push-in on establish
        k = ease(t / T_HOOK_END); return (x + 40 * (1 - k), y + 22 * (1 - k), w - 80 * (1 - k))
    if T_SEL <= t < T_RIPPLE + RIP + 0.6:  # gentle push toward transcript+timeline during the edit
        k = ease(min(1, (t - T_SEL) / 0.6)) * (1 - ease(max(0, (t - (T_RIPPLE + RIP)) / 0.6)))
        return (x + 20 * k, y + 12 * k, w - 40 * k)
    return (x, y, w)

def ease(x): x = max(0.0, min(1.0, x)); return x * x * (3 - 2 * x)
def lerp(a, b, k): return a + (b - a) * k

_cache = {}
def img(name):
    if name not in _cache:
        if len(_cache) > 12: _cache.clear()
        _cache[name] = Image.open(CAP + name + ".jpg").convert("RGB")
    return _cache[name]

def crop(src, cam):
    x, y, w = cam; h = w * 9 / 16
    return src.resize((W, H), Image.LANCZOS, box=(x * DPR, y * DPR, (x + w) * DPR, (y + h) * DPR))

def to_out(cam, px, py):  # CSS px -> output px
    x, y, w = cam; s = W / w; return ((px - x) * s, (py - y) * s)

# ---------- overlays ----------
def cursor(d, cam, px, py, pressed=False):
    ox, oy = to_out(cam, px, py); s = 1.25 * (0.9 if pressed else 1.0)
    pts = [(0, 0), (0, 22), (6, 17), (10, 26), (14, 24), (10, 15.5), (17, 15.5)]
    P = [(ox + a * s, oy + b * s) for a, b in pts]
    d.polygon([(a + 1.5, b + 2) for a, b in P], fill=(0, 0, 0, 90))
    d.polygon(P, fill=(255, 255, 255, 255), outline=(10, 10, 12, 255))
    if pressed: d.ellipse([ox - 16, oy - 16, ox + 16, oy + 16], outline=BRAND + (150,), width=3)

def pill(d, xy, text, size=30, anchor="la", fill=(14, 16, 21, 225), fg=FG, accent=None):
    f = font("SemiBold", size); bb = d.textbbox((0, 0), text, font=f)
    tw, th = bb[2] - bb[0], bb[3] - bb[1]; padx, pady = 22, 14
    x, y = xy
    if anchor[0] == "m": x -= (tw + 2 * padx + (22 if accent else 0)) / 2
    if anchor[0] == "r": x -= (tw + 2 * padx + (22 if accent else 0))
    w = tw + 2 * padx + (22 if accent else 0)
    d.rounded_rectangle([x, y, x + w, y + th + 2 * pady + 6], radius=12, fill=fill, outline=(255, 255, 255, 30), width=1)
    tx = x + padx
    if accent:
        d.ellipse([tx, y + pady + th / 2 - 5, tx + 12, y + pady + th / 2 + 7], fill=accent); tx += 22
    d.text((tx, y + pady - bb[1] + 3), text, font=f, fill=fg)

def keycap(d, cx, cy, keys, alpha=255):
    f = font("SemiBold", 34); x = cx; caps = []
    for k in keys:
        bb = d.textbbox((0, 0), k, font=f); caps.append((k, bb[2] - bb[0] + 40))
    total = sum(c[1] for c in caps) + 14 * (len(caps) - 1); x = cx - total / 2
    for k, w in caps:
        d.rounded_rectangle([x, cy - 34, x + w, cy + 34], radius=12, fill=(30, 33, 42, alpha), outline=(255, 255, 255, int(alpha * .25)), width=2)
        d.text((x + w / 2, cy - 2), k, font=f, fill=FG + (alpha,), anchor="mm"); x += w + 14

def caption(d, text, t, t0, t1, y=1004, keys=None):
    if not (t0 <= t < t1): return
    a = int(255 * min(1, (t - t0) / 0.15, (t1 - t) / 0.15))
    f = font("SemiBold", 38); bb = d.textbbox((0, 0), text, font=f); tw = bb[2] - bb[0]
    kf = font("SemiBold", 28); kw = [d.textbbox((0, 0), k, font=kf)[2] + 26 for k in (keys or [])]
    kt = sum(kw) + 8 * max(0, len(kw) - 1) + (22 if keys else 0)
    x0 = W / 2 - (tw + kt) / 2
    d.rounded_rectangle([x0 - 28, y - 40, x0 + tw + kt + 28, y + 30], radius=16, fill=(8, 10, 14, int(a * .88)))
    x = x0
    for k, w in zip(keys or [], kw):
        d.rounded_rectangle([x, y - 27, x + w, y + 17], radius=8, fill=(34, 38, 48, a), outline=(255, 255, 255, int(a * .3)), width=2)
        d.text((x + w / 2, y - 5), k, font=kf, fill=FG + (a,), anchor="mm"); x += w + 8
    if keys: x += 14
    d.text((x, y - 5), text, font=f, fill=FG + (a,), anchor="lm")

def word_box(state, i): return S[state]["words"][i]["b"]
def elbox(state, idx=0): return S[state]["elements"][idx]["b"]

def interval_px(state, t0, t1):
    x, y, w, h = elbox(state); pps = w / M["dur0"]; return (x + t0 * pps, y, x + t1 * pps, y + h)

FX = json.load(open("fixture.json")); CUT0 = FX["words"][8]["start"]; CUT1 = FX["words"][14]["end"]

def connector(d, cam, state, upto, alpha):
    """Selection -> its time interval on the timeline (band + thin elbow line)."""
    if upto < 8: return
    t1 = FX["words"][upto]["end"]
    bx0, by0, bx1, by1 = interval_px(state, CUT0, t1)
    a0 = to_out(cam, bx0, by0); a1 = to_out(cam, bx1, by1)
    d.rectangle([a0[0], a0[1], a1[0], a1[1]], fill=BRAND + (int(46 * alpha / 255),), outline=BRAND + (alpha,), width=3)
    # time labels
    f = font("Medium", 24)
    for tx, txt, anc in [(a0[0] + 8, f"{CUT0:.2f}s", "la"), (a1[0] - 8, f"{t1:.2f}s", "ra")]:
        bb = d.textbbox((tx, a0[1] + 8), txt, font=f, anchor=anc)
        d.rounded_rectangle([bb[0] - 6, bb[1] - 4, bb[2] + 6, bb[3] + 4], radius=6, fill=(8, 10, 14, int(alpha * .85)))
        d.text((tx, a0[1] + 8), txt, font=f, fill=BRAND + (alpha,), anchor=anc)
    wb = word_box(state, upto); cx = wb[0] + wb[2] / 2; cy = wb[1] + wb[3]
    exc = (bx0 + bx1) / 2
    pts = [(cx, cy + 3), (cx, 238), (300, 238), (300, 500), (exc, 500), (exc, by0)]
    col = BRAND + (int(alpha * .7),)
    P = [to_out(cam, *p) for p in pts]
    d.line(P, fill=col, width=2, joint="curve")
    d.ellipse([P[0][0] - 5, P[0][1] - 5, P[0][0] + 5, P[0][1] + 5], fill=col)

def disclosure(d, alpha=200):
    f = font("Medium", 22); txt = "Fictional clip · synthesized voice · real Clippster editor"
    d.text((W / 2, 14), txt, font=f, fill=MUTED + (alpha,), anchor="ma")

# ---------- ripple interpolation (S5) ----------
REG = (222, 495, 1280, 640)  # CSS region holding ruler + clip rows (right of track headers)
def region(src): return src.crop(tuple(v * DPR for v in REG))
def ripple_region(k):
    """k in [0,1]. Real 'before' region -> interval darkens -> right part slides left -> rescale + crossfade into real 'after'."""
    before = region(img("sel_done")); after = region(img("after_cut"))
    bw, bh = before.size
    ex, ey, ew, eh = elbox("sel_done"); pps = ew / M["dur0"]
    x0 = (ex + CUT0 * pps - REG[0]) * DPR; x1 = (ex + CUT1 * pps - REG[0]) * DPR; xe = (ex + ew - REG[0]) * DPR
    ytop = (ey - REG[1]) * DPR; ybot = (ey + eh - REG[1]) * DPR
    out = before.copy(); dd = ImageDraw.Draw(out, "RGBA")
    k1, k2, k3 = ease(k / .26), ease((k - .26) / .44), ease((k - .70) / .30)
    if k < .26 or k2 == 0:
        dd.rectangle([x0, ytop, x1, ybot], fill=PANEL + (int(225 * k1),), outline=BRAND + (255,), width=6)
        return out
    # slide right part left
    bg = Image.new("RGB", (bw, bh), PANEL); bg.paste(before.crop((0, 0, bw, int(ytop))), (0, 0))
    bg.paste(before.crop((0, int(ytop), int(x0), int(ybot) + 1)), (0, int(ytop)))
    shift = (x1 - x0) * k2
    gapw = (x1 - x0) - shift
    right = before.crop((int(x1), int(ytop), int(xe) + 3, int(ybot) + 1))
    bg.paste(right, (int(x1 - shift), int(ytop)))
    dg = ImageDraw.Draw(bg, "RGBA")
    if gapw > 2: dg.rectangle([x0, ytop, x0 + gapw, ybot], fill=PANEL + (255,), outline=BRAND + (int(255 * (1 - k2)),), width=6)
    dg.line([(x0, ytop - 18), (x0, ybot + 18)], fill=BRAND + (int(255 * min(1, k2 * 2) * (1 - k3)),), width=5)
    if k3 <= 0: return bg
    # rescale collapsed strip to the app's re-fitted zoom while crossfading to the real after state
    ax, _, aw, _ = elbox("after_cut", 0); bx2, _, bw2, _ = elbox("after_cut", 1)
    after_end = (bx2 + bw2 - REG[0]) * DPR; collapsed_end = xe - (x1 - x0)
    sc = lerp(1, (after_end - (ex - REG[0]) * DPR) / (collapsed_end - (ex - REG[0]) * DPR), k3)
    ox = (ex - REG[0]) * DPR
    clip = bg.crop((int(ox), 0, bw, bh)); clip = clip.resize((max(1, int(clip.width * sc)), bh), Image.LANCZOS)
    scaled = Image.new("RGB", (bw, bh), PANEL); scaled.paste(bg.crop((0, 0, int(ox), bh)), (0, 0)); scaled.paste(clip, (int(ox), 0))
    return Image.blend(scaled, after, k3)

# ---------- frame builder ----------
def base_state(t):
    """Return (state_name, extra) for the real capture underlying time t."""
    if t < T_PLAY0: return "establish"
    if t < T_SEL:
        f = min(int(round((t - T_PLAY0) * FPS)), int(DUR0 * FPS)); return f"before_{f:03d}"
    if t < T_PRESS: return "rest_before"
    if t < T_RELEASE:
        i = min(14, 8 + int((t - T_PRESS) / T_STEP)); return f"sel_{i:02d}"
    if t < T_TO_DEL + 0.3: return "sel_done"
    if t < T_DEL_CLICK + 0.1: return "del_hover"
    if t < T_TO_CONF + 0.35: return "dialog"
    if t < T_CONF_CLICK + 0.1: return "dialog_hover"
    if t < T_PLAY1: return "after_cut"
    if t < T_UNDO:
        f = min(int(round((t - T_PLAY1) * FPS)), int(DUR1 * FPS)); return f"after_{f:03d}"
    if t < T_REDO: return "undo"
    return "redo_end"

def frame(n):
    t = n / FPS; cam = cam_at(t); st = base_state(t)
    src = img(st)
    if T_CONF_CLICK + 0.1 <= t < T_PLAY1 and t < T_RIPPLE + RIP + 0.01:
        k = max(0.0, (t - T_RIPPLE) / RIP)
        src = src.copy(); src.paste(ripple_region(k), (REG[0] * DPR, REG[1] * DPR))
    if T_DIALOG <= t < T_DIALOG + 0.18:  # dialog fade-in (real dialog state, blended in)
        src = Image.blend(img("del_hover"), img("dialog"), ease((t - T_DIALOG) / 0.18))
    for a, b, ta in [("after_end", "undo", T_UNDO), ("undo", "redo_end", T_REDO)]:
        if ta <= t < ta + 0.12: src = Image.blend(img(a), img(b), ease((t - ta) / 0.12))
    if T_UNDO_KEY - 0.6 <= t < T_UNDO: src = img("after_end")
    fr = crop(src, cam).convert("RGBA"); ov = Image.new("RGBA", (W, H), (0, 0, 0, 0)); d = ImageDraw.Draw(ov)

    # S1 hook
    if t < T_HOOK_END:
        a = ease(min(1, (T_HOOK_END - t) / 0.35))
        d.rectangle([0, 0, W, H], fill=(6, 8, 12, int(200 * a)))
        ta = int(255 * a * ease(t / 0.25))
        d.text((W / 2, H / 2 - 52), "Cut the words.", font=font("Bold", 104), fill=FG + (ta,), anchor="mm")
        d.text((W / 2, H / 2 + 62), "The video follows.", font=font("Bold", 104), fill=BRAND + (ta,), anchor="mm")
    else:
        disclosure(d, 170 if t < T_END else int(170 * max(0, 1 - (t - T_END) / .3)))

    # S2 / S6 pills
    if T_PLAY0 <= t < T_SEL: pill(d, (46, 1000), f"Original take · {DUR0:.1f} s", accent=(149, 157, 171))
    if T_PLAY1 - 0.2 <= t < T_UNDO_KEY - 0.1: pill(d, (46, 1000), f"Edited take · {DUR1:.1f} s", accent=BRAND)

    # S3 selection: cursor + connector
    if T_SEL <= t < T_DEL_CLICK + 0.25:
        w8 = word_box("rest_before", 8); start = (700, 420); p_and = (w8[0] + 4, w8[1] + w8[3] * .6)
        if t < T_PRESS: k = ease((t - T_SEL) / (T_PRESS - T_SEL - 0.05)); cx, cy = lerp(start[0], p_and[0], k), lerp(start[1], p_and[1], k)
        elif t < T_RELEASE:
            u = (t - T_PRESS) / T_STEP; i = min(14, 8 + int(u)); fpart = u - int(u)
            b0 = word_box("rest_before", min(14, i)); b1 = word_box("rest_before", min(14, i + 1))
            p0 = (b0[0] + b0[2] * .6, b0[1] + b0[3] * .6) if i > 8 else p_and
            p1 = (b1[0] + b1[2] * .6, b1[1] + b1[3] * .6) if i < 14 else p0
            k = ease(fpart * 1.4); cx, cy = lerp(p0[0], p1[0], k), lerp(p0[1], p1[1], k)
        else:
            w14 = word_box("rest_before", 14); pe = (w14[0] + w14[2] * .6, w14[1] + w14[3] * .6)
            db = M["deleteBtn"]; pd = (db[0] + db[2] * .45, db[1] + db[3] * .55)
            k = ease((t - T_TO_DEL) / (T_DEL_CLICK - 0.1 - T_TO_DEL)); cx, cy = lerp(pe[0], pd[0], k), lerp(pe[1], pd[1], k)
        upto = 7 if t < T_PRESS else min(14, 8 + int((t - T_PRESS) / T_STEP))
        ca = 255 if t < T_TO_DEL + 0.2 else int(255 * max(0, 1 - (t - T_TO_DEL - 0.2) / 0.3))
        stn = base_state(t) if base_state(t).startswith("sel") else "sel_done"
        if upto >= 8: connector(d, cam, stn, upto, ca)
        pressed = (T_PRESS <= t < T_RELEASE) or (T_DEL_CLICK <= t < T_DEL_CLICK + 0.12)
        cursor(d, cam, cx, cy, pressed)
        caption(d, "Select the words you don't need", t, T_PRESS - 0.1, T_TO_DEL + 0.4)
    # S4 dialog cursor
    if T_DEL_CLICK + 0.25 <= t < T_CONF_CLICK + 0.3:
        db = M["deleteBtn"]; cb = M["confirmBtn"]; pd = (db[0] + db[2] * .45, db[1] + db[3] * .55); pc = (cb[0] + cb[2] * .5, cb[1] + cb[3] * .55)
        k = ease((t - T_TO_CONF) / (T_CONF_CLICK - 0.15 - T_TO_CONF)); cursor(d, cam, lerp(pd[0], pc[0], k), lerp(pd[1], pc[1], k), T_CONF_CLICK <= t < T_CONF_CLICK + 0.12)
    # S5 caption
    caption(d, "Their spoken interval is ripple-deleted", t, T_RIPPLE + 0.05, T_PLAY1 - 0.15)
    # S7 undo / redo
    if T_UNDO_KEY - 0.05 <= t < T_REDO_KEY - 0.1:
        caption(d, "Undo restores the section", t, T_UNDO_KEY - 0.05, T_REDO_KEY - 0.1, keys=["Ctrl", "Z"])
    if T_REDO_KEY - 0.05 <= t < T_END:
        caption(d, "Redo keeps the cleaner edit", t, T_REDO_KEY - 0.05, T_END, keys=["Ctrl", "Shift", "Z"])
    # S8 end card
    if t >= T_END:
        k = ease((t - T_END) / 0.4)
        d.rectangle([0, 0, W, H], fill=(6, 8, 12, int(214 * k)))
        a = int(255 * ease((t - T_END - 0.15) / 0.35))
        lg = Image.open("film/logo.png"); lg = lg.resize((int(lg.width * .9), int(lg.height * .9)), Image.LANCZOS)
        if a > 0:
            la = lg.copy(); la.putalpha(la.getchannel("A").point(lambda v: v * a // 255)); ov.alpha_composite(la, (int(W / 2 - la.width / 2), 330))
        d.text((W / 2, 610), "Edit the take by editing its transcript.", font=font("SemiBold", 58), fill=FG + (a,), anchor="mm")
        d.text((W / 2, 690), "Transcript panel · select words · Delete", font=font("Medium", 34), fill=MUTED + (a,), anchor="mm")
    fr.alpha_composite(ov)
    return fr.convert("RGB")

if __name__ == "__main__":
    a, b = (int(sys.argv[1]), int(sys.argv[2])) if len(sys.argv) > 2 else (0, N)
    for n in range(a, b):
        frame(n).save(OUT + f"f{n:04d}.png", compress_level=1)
