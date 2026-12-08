"""Deterministic compositor for the Clippster film.

Every frame is a pure function of t. Inputs:
  states/NN_*.png + states.json  - real component renders captured by capture_states.py
  frames/src, frames/bld         - fixture video frames (gen_media.py)
  media/logo_lockup.png          - rendered from client/public/logo*.svg
Usage: compose.py OUTDIR [start_frame end_frame]
"""
import json, math, os, sys
from functools import lru_cache
from PIL import Image, ImageDraw, ImageFilter, ImageFont, ImageChops

W, H, FPS = 1920, 1080, 30
DUR = 35.0
WORK = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ST = json.load(open(os.path.join(WORK, 'states', 'states.json')))['states']
S0 = 1600 / 1440  # screen px per CSS px at zoom 1

INTER_SB = '/usr/share/fonts/opentype/inter/Inter-SemiBold.otf'
INTER_M = '/usr/share/fonts/opentype/inter/Inter-Medium.otf'
INTER_B = '/usr/share/fonts/opentype/inter/Inter-Bold.otf'
BRAND = (56, 189, 248)
AI = (167, 139, 250)
FG = (238, 240, 244)
MUTED = (149, 157, 171)


def font(path, size):
    return _font(path, int(size))


@lru_cache(maxsize=64)
def _font(path, size):
    return ImageFont.truetype(path, size)


@lru_cache(maxsize=6)
def state_img(i):
    return Image.open(os.path.join(WORK, 'states', ST[i]['file'])).convert('RGB')


@lru_cache(maxsize=8)
def src_frame(n):
    n = max(1, min(720, n))
    return Image.open(os.path.join(WORK, 'frames', 'src', f'{n:04d}.jpg')).convert('RGB')


@lru_cache(maxsize=8)
def bld_frame(n):
    n = max(1, min(720, n))
    return Image.open(os.path.join(WORK, 'frames', 'bld', f'{n:04d}.jpg')).convert('RGB')


def ease(x):
    x = max(0.0, min(1.0, x))
    return x * x * (3 - 2 * x)


def ease_out(x):
    x = max(0.0, min(1.0, x))
    return 1 - (1 - x) ** 3


def lerp(a, b, u):
    return a + (b - a) * u


def click_at(state, k=0):
    return ST[state]['clicks'][k]['at']


# ── Timeline ────────────────────────────────────────────────────────────
# State changes (t, state index, crossfade seconds)
STATES = [
    (2.0, 0, 0.0), (4.05, 1, 0.15), (4.75, 2, 0.08), (5.35, 3, 0.08), (5.85, 4, 0.06),
    (6.65, 5, 0.18), (9.0, 6, 0.2), (11.0, 7, 0.12), (11.45, 8, 0.15), (12.05, 9, 0.1),
    (13.25, 10, 0.06), (13.95, 11, 0.15), (14.55, 12, 0.06), (15.05, 13, 0.06), (15.55, 14, 0.12),
    (16.15, 15, 0.18), (17.95, 16, 0.08), (18.45, 17, 0.08), (20.0, 18, 0.15), (20.45, 19, 0.1),
    (20.95, 20, 0.1), (21.55, 21, 0.12), (22.35, 22, 0.15), (23.1, 23, 0.15), (24.0, 24, 0.15),
    (25.4, 25, 0.0), (26.0, 26, 0.15), (26.35, 27, 0.06), (26.85, 28, 0.06), (27.25, 29, 0.06),
    (27.7, 30, 0.06), (28.45, 31, 0.08), (28.85, 32, 0.12), (29.65, 33, 0.18), (30.45, 34, 0.15),
]

# Clicks (t, x, y) in window CSS px. Taken from the real interaction coordinates.
CLICKS = [
    (4.0, *click_at(0)), (4.7, *click_at(1)), (5.3, *click_at(2)), (5.8, *click_at(3)), (6.6, *click_at(4)),
    (10.9, *click_at(6)), (11.4, *click_at(7)), (12.0, *click_at(8)), (13.2, *click_at(9)), (13.9, *click_at(10)),
    (14.5, *click_at(11)), (15.0, *click_at(12)), (15.5, *click_at(13)), (16.1, *click_at(14)),
    (17.9, *click_at(15)), (18.4, *click_at(16)), (19.95, *click_at(17)), (20.4, *click_at(18)), (20.9, *click_at(19)),
    (21.5, *click_at(20)), (23.9, *click_at(23)),
    (26.3, *click_at(26)), (26.8, *click_at(27)), (27.2, *click_at(28)), (27.65, *click_at(29)),
    (28.05, *click_at(30, 0)), (28.4, *click_at(30, 2)), (28.8, *click_at(31)), (29.6, *click_at(32)), (30.4, *click_at(33)),
]
DRAG = ST[24]['drag']
DRAG_T0, DRAG_T1 = 24.65, 25.4
CURSOR_ON = (3.0, 31.2)

# Camera keyframes (t, cx, cy, zoom) in CSS px of the 1440x810 window
CAM = [
    (2.0, 720, 405, 1.0), (3.2, 720, 405, 1.0), (3.9, 600, 320, 1.4), (4.1, 600, 320, 1.4),
    (4.5, 720, 300, 1.32), (6.1, 720, 300, 1.32), (6.45, 720, 520, 1.32), (6.7, 720, 520, 1.32),
    (7.1, 720, 405, 1.0), (9.0, 720, 405, 1.0), (9.5, 1120, 300, 1.55), (10.2, 1120, 300, 1.55),
    (10.6, 720, 405, 1.0), (12.1, 720, 405, 1.0), (12.5, 760, 330, 1.22), (13.95, 760, 330, 1.22),
    (14.2, 720, 380, 1.6), (15.9, 720, 380, 1.6), (16.3, 720, 405, 1.0),
    (16.45, 600, 390, 1.42), (16.95, 600, 390, 1.42), (17.35, 960, 400, 1.45), (17.55, 960, 400, 1.45),
    (17.85, 720, 430, 1.12), (18.5, 720, 430, 1.12), (18.85, 960, 470, 1.5), (19.55, 960, 470, 1.5),
    (19.85, 900, 560, 1.15), (20.05, 720, 400, 1.6), (21.6, 720, 400, 1.6),
    (21.9, 430, 255, 1.75), (23.0, 430, 255, 1.75), (23.3, 720, 405, 1.0), (24.0, 720, 405, 1.0), (24.4, 680, 330, 1.3), (25.6, 680, 330, 1.3),
    (26.05, 720, 430, 1.2), (27.5, 720, 430, 1.2), (27.75, 720, 520, 1.25), (29.4, 720, 520, 1.25), (29.75, 720, 405, 1.0), (30.6, 720, 405, 1.0),
    (30.95, 1010, 330, 1.45), (31.5, 1010, 330, 1.45), (32.4, 1026, 405, 0.8), (35.0, 1026, 405, 0.8),
]

CAPTIONS = [
    (0.3, 1.85, 'One moment from a live stream.'),
    (2.6, 3.9, 'Track the channel. Start Auto.'),
    (4.4, 6.5, 'Default prompt · creator layout on.'),
    (9.4, 10.6, 'Detected at 38:12 · 91% viral.'),
    (11.0, 12.9, 'It lands in its Auto Clip project.'),
    (13.0, 14.2, 'Review it, then build.'),
    (14.35, 16.0, 'Build for 9:16.'),
    (16.4, 17.85, 'Facecam on top. Gameplay below.'),
    (18.6, 19.85, "Subtitles from the clip's transcript."),
    (20.1, 21.5, 'Export settings, then build.'),
    (21.75, 23.2, 'Built locally. Nothing posted yet.'),
    (24.1, 25.7, 'Drag the build onto a day.'),
    (26.1, 29.5, 'TikTok · @clippster.demo · 6:30 PM'),
    (30.85, 31.95, 'Scheduled. Not published.'),
]

# ── Static layers ───────────────────────────────────────────────────────
def make_bg():
    bg = Image.new('RGB', (W, H), (7, 9, 13))
    glow = Image.new('L', (W, H), 0)
    d = ImageDraw.Draw(glow)
    d.ellipse([W * 0.15, -H * 0.4, W * 0.85, H * 0.55], fill=60)
    glow = glow.filter(ImageFilter.GaussianBlur(160))
    tint = Image.new('RGB', (W, H), (14, 32, 46))
    return Image.composite(tint, bg, glow)


BG = make_bg()
LOGO = Image.open(os.path.join(WORK, 'media', 'logo_lockup.png')).convert('RGBA')


@lru_cache(maxsize=4)
def shadow_sprite(w, h, r):
    pad = 80
    m = Image.new('L', (w + pad * 2, h + pad * 2), 0)
    ImageDraw.Draw(m).rounded_rectangle([pad, pad + 18, pad + w, pad + h + 18], radius=r, fill=170)
    return m.filter(ImageFilter.GaussianBlur(34)), pad


@lru_cache(maxsize=8)
def round_mask(w, h, r):
    m = Image.new('L', (w * 2, h * 2), 0)
    ImageDraw.Draw(m).rounded_rectangle([0, 0, w * 2 - 1, h * 2 - 1], radius=r * 2, fill=255)
    return m.resize((w, h), Image.LANCZOS)


def camera(t):
    if t <= CAM[0][0]:
        return CAM[0][1:]
    for a, b in zip(CAM, CAM[1:]):
        if a[0] <= t <= b[0]:
            u = ease((t - a[0]) / (b[0] - a[0]))
            return (lerp(a[1], b[1], u), lerp(a[2], b[2], u), lerp(a[3], b[3], u))
    return CAM[-1][1:]


def to_screen(p, cam):
    cx, cy, z = cam
    k = S0 * z
    return ((p[0] - cx) * k + W / 2, (p[1] - cy) * k + H / 2)


def window_layer(img, cam):
    """Return (RGB crop resized, screen box) for a state image under the camera."""
    cx, cy, z = cam
    k = S0 * z
    x0, y0 = to_screen((0, 0), cam)
    x1, y1 = to_screen((1440, 810), cam)
    sx0, sy0 = max(0, math.floor(x0)), max(0, math.floor(y0))
    sx1, sy1 = min(W, math.ceil(x1)), min(H, math.ceil(y1))
    # source coords (DPR 2)
    u0 = ((sx0 - W / 2) / k + cx) * 2
    v0 = ((sy0 - H / 2) / k + cy) * 2
    u1 = ((sx1 - W / 2) / k + cx) * 2
    v1 = ((sy1 - H / 2) / k + cy) * 2
    u0, v0 = max(0.0, u0), max(0.0, v0)
    u1, v1 = min(2880.0, u1), min(1620.0, v1)
    crop = img.resize((sx1 - sx0, sy1 - sy0), Image.BILINEAR if k < 1.0 else Image.LANCZOS, box=(u0, v0, u1, v1))
    return crop, (sx0, sy0, sx1, sy1), (x0, y0, x1, y1)


def state_at(t):
    cur = None
    prev = None
    for (ts, i, fade) in STATES:
        if t >= ts:
            prev = cur
            cur = (ts, i, fade)
    return cur, prev


def render_window(frame, t, cam, extra=None, alpha=1.0):
    cur, prev = state_at(t)
    if cur is None:
        return
    ts, i, fade = cur
    img = state_img(i)
    crop, sbox, full = window_layer(img, cam)
    if prev is not None and fade > 0 and t < ts + fade:
        pimg = state_img(prev[1])
        pcrop, _, _ = window_layer(pimg, cam)
        u = (t - ts) / fade
        dark = Image.new('RGB', crop.size, (9, 11, 15))
        # dip through the panel colour instead of a muddy double exposure
        if u < 0.5:
            crop = Image.blend(pcrop, dark, 0.6 * ease(u * 2))
        else:
            crop = Image.blend(crop, dark, 0.6 * (1 - ease((u - 0.5) * 2)))
    if extra:
        crop = extra(crop, sbox, cam, i)
    x0, y0, x1, y1 = full
    ww, wh = int(round(x1 - x0)), int(round(y1 - y0))
    r = int(16 * S0 * cam[2])
    # shadow
    if alpha > 0:
        sh, pad = shadow_sprite(min(ww, 4000), min(wh, 3000), r)
        if ww < 4000 and wh < 3000:
            black = Image.new('RGB', sh.size, (0, 0, 0))
            frame.paste(black, (int(x0) - pad, int(y0) - pad), sh.point(lambda v: int(v * alpha)))
    mask_full = round_mask(ww, wh, r)
    mx, my = int(sbox[0] - round(x0)), int(sbox[1] - round(y0))
    m = mask_full.crop((mx, my, mx + crop.width, my + crop.height))
    if m.size != crop.size:
        m = m.resize(crop.size)
    if alpha < 1:
        m = m.point(lambda v: int(v * alpha))
    frame.paste(crop, (sbox[0], sbox[1]), m)
    # hairline border like the app's window edge
    d = ImageDraw.Draw(frame, 'RGBA')
    d.rounded_rectangle([x0, y0, x1, y1], radius=r, outline=(255, 255, 255, int(28 * alpha)), width=1)


# ── Overlays ────────────────────────────────────────────────────────────
def draw_cursor(frame, pos, press=0.0):
    x, y = pos
    s = 1.15
    pts = [(0, 0), (0, 25), (6.5, 19.5), (10.5, 28.5), (14.5, 26.8), (10.6, 18.2), (19, 18)]
    pts = [(x + px * s, y + py * s) for px, py in pts]
    sh = Image.new('L', (80, 80), 0)
    ImageDraw.Draw(sh).polygon([(p[0] - x + 20, p[1] - y + 22) for p in pts], fill=110)
    sh = sh.filter(ImageFilter.GaussianBlur(4))
    frame.paste(Image.new('RGB', (80, 80), (0, 0, 0)), (int(x - 20), int(y - 20)), sh)
    d = ImageDraw.Draw(frame, 'RGBA')
    d.polygon(pts, fill=(255, 255, 255, 255), outline=(10, 10, 12, 255))
    d.line(pts + [pts[0]], fill=(10, 10, 12, 255), width=2, joint='curve')


def cursor_pos(t):
    """Cursor glides to each click, arriving ~0.12s before it."""
    seq = [(c[0], c[1], c[2]) for c in CLICKS]
    seq.append((DRAG_T0, *DRAG['from']))
    seq.sort()
    if t < seq[0][0] - 0.6:
        first = seq[0]
        return (first[1] + 160, first[2] + 120)
    # drag segment
    if DRAG_T0 <= t <= DRAG_T1 + 0.4:
        u = ease((t - DRAG_T0) / (DRAG_T1 - DRAG_T0))
        return (lerp(DRAG['from'][0], DRAG['to'][0], u), lerp(DRAG['from'][1], DRAG['to'][1], u))
    prev = None
    for ev in seq:
        if t < ev[0]:
            if prev is None:
                return (ev[1], ev[2])
            p0 = (prev[1], prev[2]) if prev[0] != DRAG_T0 else tuple(DRAG['to'])
            start = max(prev[0] + 0.05, ev[0] - 0.62)
            arrive = ev[0] - 0.1
            u = ease_out((t - start) / max(0.01, arrive - start)) if t > start else 0
            return (lerp(p0[0], ev[1], u), lerp(p0[1], ev[2], u))
        prev = ev
    last = seq[-1]
    return (last[1], last[2])


def draw_ripples(frame, t, cam):
    d = ImageDraw.Draw(frame, 'RGBA')
    for (tc, x, y) in CLICKS:
        if tc <= t < tc + 0.4:
            u = (t - tc) / 0.4
            sx, sy = to_screen((x, y), cam)
            r = 8 + 30 * ease_out(u)
            a = int(170 * (1 - u))
            d.ellipse([sx - r, sy - r, sx + r, sy + r], outline=(*BRAND, a), width=3)


def caption(frame, t):
    for (a, b, text) in CAPTIONS:
        if a - 0.01 <= t <= b + 0.2:
            fin = ease((t - a) / 0.22)
            fout = 1 - ease((t - b) / 0.2)
            al = max(0.0, min(fin, fout))
            if al <= 0:
                continue
            f = font(INTER_SB, 34)
            tw = f.getlength(text)
            padx, h = 26, 64
            w = int(tw + padx * 2 + 22)
            x = 80
            y = int(H - 70 - h + (1 - fin) * 12)
            layer = Image.new('RGBA', (w, h), (0, 0, 0, 0))
            ld = ImageDraw.Draw(layer)
            ld.rounded_rectangle([0, 0, w - 1, h - 1], radius=16, fill=(12, 14, 19, 250), outline=(255, 255, 255, 34))
            ld.ellipse([padx - 2, h / 2 - 5, padx + 8, h / 2 + 5], fill=(*BRAND, 255))
            ld.text((padx + 22, h / 2), text, font=f, fill=(*FG, 255), anchor='lm')
            if al < 1:
                layer.putalpha(layer.getchannel('A').point(lambda v: int(v * al)))
            frame.paste(layer, (x, y), layer)


def hook(frame, t):
    # Fixture stream, clip-time 13.2 → 15.7 (the third elimination)
    n = int((13.2 + t) * FPS) + 1
    img = src_frame(n).resize((W, H), Image.LANCZOS)
    frame.paste(img, (0, 0))
    # live chip
    d = ImageDraw.Draw(frame, 'RGBA')
    f = font(INTER_B, 22)
    d.rounded_rectangle([1600, 966, 1840, 1010], radius=10, fill=(239, 68, 68, 240))
    d.ellipse([1618, 982, 1630, 994], fill=(255, 255, 255, 255))
    d.text((1642, 988), 'LIVE · nova_plays', font=f, fill=(255, 255, 255, 255), anchor='lm')


def compression_overlay(frame, t):
    a0, a1 = 7.05, 8.95
    if not (a0 <= t <= a1):
        return
    fin = ease((t - a0) / 0.25)
    fout = 1 - ease((t - (a1 - 0.25)) / 0.25)
    al = min(fin, fout)
    dim = Image.new('RGB', (W, H), (5, 6, 9))
    frame.paste(dim, (0, 0), Image.new('L', (W, H), int(150 * al)))
    u = ease((t - (a0 + 0.2)) / 1.35)
    secs = int(round(u * (38 * 60 + 12)))
    clock = f'+{secs // 60:02d}:{secs % 60:02d}'
    pw, ph = 760, 300
    layer = Image.new('RGBA', (pw, ph), (0, 0, 0, 0))
    d = ImageDraw.Draw(layer)
    d.rounded_rectangle([0, 0, pw - 1, ph - 1], radius=24, fill=(25, 28, 35, 245), outline=(255, 255, 255, 36))
    fb = font(INTER_SB, 22)
    d.rounded_rectangle([40, 38, 196, 76], radius=10, fill=(*AI, 34), outline=(*AI, 90))
    d.ellipse([56, 52, 66, 62], fill=(*AI, 255))
    d.text((76, 57), 'Detecting', font=fb, fill=(*AI, 255), anchor='lm')
    d.text((pw - 40, 57), 'time compressed', font=font(INTER_M, 22), fill=(*MUTED, 255), anchor='rm')
    fc = font(INTER_B, 96)
    x = 40
    for ch in clock:  # fixed-width digits
        cw = 58 if ch.isdigit() else fc.getlength(ch)
        d.text((x + cw / 2, 150), ch, font=fc, fill=(*FG, 255), anchor='mm')
        x += cw
    d.text((x + 16, 166), 'into the session', font=font(INTER_M, 26), fill=(*MUTED, 255), anchor='lm')
    # tick bar: one tick per 30s window
    bx, by, bw = 40, 222, pw - 80
    d.rounded_rectangle([bx, by, bx + bw, by + 6], radius=3, fill=(255, 255, 255, 25))
    d.rounded_rectangle([bx, by, bx + bw * u, by + 6], radius=3, fill=(*BRAND, 255))
    d.text((40, 262), 'Each tick sends the last 30 s of transcript to the AI.', font=font(INTER_M, 24), fill=(*MUTED, 255), anchor='lm')
    if al < 1:
        layer.putalpha(layer.getchannel('A').point(lambda v: int(v * al)))
    frame.paste(layer, ((W - pw) // 2, (H - ph) // 2 - 20), layer)


def inline_player(crop, sbox, cam, i):
    """Play the fixture clip inside the real inline player rect (states 9-10)."""
    t = _T[0]
    if i not in (9, 10) or t < 12.1:
        return crop
    r = ST[9]['playerRect']
    n = int((t - 12.05) * FPS) + 1
    v = src_frame(n)
    p0 = to_screen((r['x'], r['y']), cam)
    p1 = to_screen((r['x'] + r['w'], r['y'] + r['h']), cam)
    vw, vh = int(p1[0] - p0[0]), int(p1[1] - p0[1])
    v = v.resize((vw, vh), Image.LANCZOS)
    out = crop.copy()
    out.paste(v, (int(p0[0] - sbox[0]), int(p0[1] - sbox[1])))
    if i == 10:  # menu is above the list, not the player; nothing else to redraw
        pass
    return out


def drag_ghost(crop, sbox, cam, i):
    if i != 24:
        return crop
    t = _T[0]
    if t < DRAG_T0 + 0.05:
        return crop
    u = ease((t - DRAG_T0) / (DRAG_T1 - DRAG_T0))
    to = DRAG['to']
    # crop the real drag ghost from the dragging-state screenshot
    g = state_img(25).crop((int((to[0] - 62) * 2), int((to[1] - 62) * 2), int((to[0] + 62) * 2), int((to[1] + 38) * 2)))
    px = lerp(DRAG['from'][0], to[0], u) - 62
    py = lerp(DRAG['from'][1], to[1], u) - 62
    s0 = to_screen((px, py), cam)
    k = S0 * cam[2]
    g = g.resize((int(124 * k), int(100 * k)), Image.LANCZOS)
    out = crop.copy()
    out.paste(g, (int(s0[0] - sbox[0]), int(s0[1] - sbox[1])))
    return out


def window_extra(crop, sbox, cam, i):
    crop = inline_player(crop, sbox, cam, i)
    crop = drag_ghost(crop, sbox, cam, i)
    return crop


_T = [0.0]

PHONE = (1420, 140, 1870, 940)  # x0,y0,x1,y1 of screen area (9:16)


def phone(frame, t):
    t0 = 31.5
    if t < t0:
        return
    u = ease((t - t0) / 0.85)
    # matched transition: fly from the day-panel thumbnail (state 34) to the phone screen
    cam = camera(t)
    a0 = to_screen((1156, 236), cam)
    a1 = to_screen((1419, 385), cam)
    x0 = lerp(a0[0], PHONE[0], u)
    y0 = lerp(a0[1], PHONE[1], u)
    x1 = lerp(a1[0], PHONE[2], u)
    y1 = lerp(a1[1], PHONE[3], u)
    n = int((14.0 + (t - t0)) * FPS) + 1
    v = bld_frame(n)
    bw, bh = int(x1 - x0), int(y1 - y0)
    # while flying, show a centered 16:9-ish crop growing into the full 9:16 frame
    src_h = int(lerp(1280 * 0.33, 1280, u))
    top = int(lerp(1280 * 0.34, 0, u))
    vv = v.crop((0, top, 720, top + src_h)).resize((max(2, bw), max(2, bh)), Image.LANCZOS)
    d = ImageDraw.Draw(frame, 'RGBA')
    bez = 16 * u
    if u > 0.02:
        d.rounded_rectangle([x0 - bez, y0 - bez, x1 + bez, y1 + bez], radius=int(18 + 40 * u), fill=(20, 22, 28, 255), outline=(255, 255, 255, int(40 * u)), width=2)
    m = round_mask(max(2, bw), max(2, bh), int(8 + 26 * u))
    frame.paste(vv, (int(x0), int(y0)), m)


def end_text(frame, t):
    if t < 32.1:
        return
    al = ease((t - 32.1) / 0.5)
    d = ImageDraw.Draw(frame, 'RGBA')
    # logo top-left
    lg = LOGO.resize((int(LOGO.width * 0.36), int(LOGO.height * 0.36)), Image.LANCZOS)
    if al < 1:
        lg.putalpha(lg.getchannel('A').point(lambda v: int(v * al)))
    frame.paste(lg, (52, 52), lg)
    a = int(255 * al)
    f1 = font(INTER_SB, 34)
    f2 = font(INTER_M, 26)
    y = 884
    d.ellipse([84, y + 12, 98, y + 26], fill=(*BRAND, a))
    d.text((112, y + 19), 'Scheduled · Wed, Dec 9 · 6:30 PM', font=f1, fill=(*FG, a), anchor='lm')
    d.text((112, y + 66), 'TikTok @clippster.demo · status: scheduled, not yet published', font=f2, fill=(*MUTED, a), anchor='lm')
    if t > 33.0:
        b = int(255 * ease((t - 33.0) / 0.5))
        d.text((W - 72, H - 40), 'Demo: fixture channel, account and services. No real post was created.',
               font=font(INTER_M, 19), fill=(105, 113, 129, b), anchor='rm')
        d.text((1645, 988), '1v3 Clutch on 2 HP · 0:24 · 9:16', font=font(INTER_M, 22), fill=(*MUTED, b), anchor='mm')


def render(t):
    _T[0] = t
    frame = BG.copy()
    if t < 2.0:
        hook(frame, t)
        caption(frame, t)
        return frame
    cam = camera(t)
    if t < 2.55:  # hook → app: stream shrinks away while the window settles in
        u = ease((t - 2.0) / 0.55)
        render_window(frame, t, (720, 405 + 60 * (1 - u), 0.92 + 0.08 * u), window_extra, alpha=u)
        hk = BG.copy()
        hook(hk, t)
        s = 1 - 0.5 * u
        hk = hk.resize((int(W * s), int(H * s)), Image.BILINEAR)
        frame.paste(hk, ((W - hk.width) // 2, (H - hk.height) // 2), Image.new('L', hk.size, int(255 * (1 - u))))
    else:
        render_window(frame, t, cam, window_extra)
    compression_overlay(frame, t)
    phone(frame, t)
    end_text(frame, t)
    if CURSOR_ON[0] <= t <= CURSOR_ON[1]:
        draw_ripples(frame, t, cam)
        p = cursor_pos(t)
        draw_cursor(frame, to_screen(p, cam))
    caption(frame, t)
    return frame


if __name__ == '__main__':
    out = sys.argv[1]
    os.makedirs(out, exist_ok=True)
    a = int(sys.argv[2]) if len(sys.argv) > 2 else 0
    b = int(sys.argv[3]) if len(sys.argv) > 3 else int(DUR * FPS)
    for n in range(a, b):
        t = n / FPS
        render(t).save(os.path.join(out, f'{n:05d}.png'), compress_level=1)
        if n % 60 == 0:
            print('frame', n, flush=True)
