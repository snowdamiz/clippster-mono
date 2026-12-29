"""Deterministic compositor for the Clippster Recording studio film. Every frame is a pure function of t.

Inputs
  states_clean/NN_*.png, rec_tick_*.png, states.json - real component renders (capture_states.py)
  frames/rec/NNNN.jpg  - frames of the file the app's own canvas recorder saved
                         (capture_final/studio_20261208_001547.webm, resampled to 30 fps)
  media/voice_env.json - level envelope of the fictional mic track (caption meter)
  brand/lockup.png     - AppBrand lockup rendered from client/public/logo*.svg
Usage: compose.py OUTDIR [start end]
"""
import json, math, os, sys
from functools import lru_cache
from PIL import Image, ImageDraw, ImageFilter, ImageFont

W, H, FPS = 1920, 1080, 30
DUR = 29.5
WORK = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SD = os.path.join(WORK, 'states_clean')
ST = {s['name']: s for s in json.load(open(os.path.join(SD, 'states.json')))['states']}
ENV = json.load(open(os.path.join(WORK, 'media', 'voice_env.json')))['env']
NREC = len(os.listdir(os.path.join(WORK, 'frames', 'rec')))
REC_LEN = NREC / 30.0

INTER = '/usr/share/fonts/opentype/inter/Inter-%s.otf'
BRAND = (56, 189, 248); FG = (238, 240, 244); MUTED = (149, 157, 171); CANVAS = (10, 12, 16); LIVE = (239, 68, 68)


@lru_cache(maxsize=32)
def font(w, size):
    return ImageFont.truetype(INTER % w, int(size))


@lru_cache(maxsize=6)
def state_img(name):
    return Image.open(os.path.join(SD, ST[name]['file'])).convert('RGB')


@lru_cache(maxsize=10)
def tick_img(k):
    return Image.open(os.path.join(SD, f'rec_tick_{k:02d}.png')).convert('RGB')


@lru_cache(maxsize=6)
def rec_frame(n):
    n = max(1, min(NREC, n))
    return Image.open(os.path.join(WORK, 'frames', 'rec', f'{n:04d}.jpg')).convert('RGB')


LOCKUP = Image.open(os.path.join(WORK, 'brand', 'lockup.png')).convert('RGBA')


def ease(u):
    u = max(0.0, min(1.0, u))
    return u * u * (3 - 2 * u)


def eio(u):
    u = max(0.0, min(1.0, u))
    return 4 * u ** 3 if u < 0.5 else 1 - (-2 * u + 2) ** 3 / 2


def lerp(a, b, u):
    return a + (b - a) * u


# ─────────────────────────── timeline ───────────────────────────
# (time, state) - the screen shown from that time on. Every change is a real captured state.
SCENES = [
    (0.00, 'library_empty'), (2.50, 'session_open'), (4.00, 'mode_open'), (4.75, 'mode_set'),
    (5.25, 'aspect_open'), (5.75, 'mode_set'), (6.50, 'screen_shared'), (7.75, 'camera_open'),
    (8.25, 'screen_shared'), (8.50, 'mic_open'), (9.00, 'sources_set'),
    *[(9.75 + k * 0.125, f'mic_drag{k + 1}') for k in range(6)],
    *[(10.75 + k * 0.125, f'share_drag{k + 1}') for k in range(6)],
    (11.50, 'mixer_set'), (12.50, 'overlay_prompt'), (13.25, 'overlay_named'), (13.75, 'overlay_applied'),
    (15.25, 'ready'), (16.00, 'REC'), (20.75, 'save_dialog'), (21.75, 'save_named'),
    (23.25, 'saved_library'), (25.00, 'saved_library_settled'), (25.75, 'PLAYBACK'),
]
REC_T0, REC_SPEED = 16.0, 2.0
PLAY_T0 = 25.75  # tile expands into the saved file

# Clicks: (time, css_x, css_y) - coordinates recorded by Playwright for each real click.
C = {s['name']: s.get('clicks', []) for s in ST.values()}
CLICKS = [
    (2.25, *C['library_empty'][0]['at']), (4.00, *C['session_open'][0]['at']),
    (4.75, *C['mode_open'][0]['at']), (5.25, *C['mode_open'][1]['at']), (5.75, *C['aspect_open'][0]['at']),
    (6.50, *C['mode_set'][0]['at']), (7.75, *C['screen_shared'][0]['at']), (8.25, *C['camera_open'][0]['at']),
    (8.50, *C['camera_open'][1]['at']), (9.00, *C['mic_open'][0]['at']),
    (12.50, *C['mixer_set'][0]['at']), (13.75, *C['overlay_named'][0]['at']),
    (16.00, *C['ready'][0]['at']), (20.75, *C['recording_late'][0]['at']), (23.25, *C['save_named'][0]['at']),
]
DRAGS = [  # (t0, t1, from, to)
    (9.75, 10.50, C['sources_set'][0]['at'], C['sources_set'][0]['drag_to']),
    (10.75, 11.50, C['mic_drag6'][0]['at'], C['mic_drag6'][0]['drag_to']),
]
TYPING = [(13.0, 'overlay input', (720, 408)), (21.25, 'title input', (720, 371))]  # cursor parks at the field

# Camera keys: (t, cx, cy, w) in CSS px of the 1440x810 app. h = w*9/16.
CAM = [
    (0.0, 720, 322, 1860), (1.95, 720, 322, 1790), (2.5, 720, 405, 1440), (3.55, 720, 405, 1440),
    (4.0, 320, 300, 640), (6.5, 320, 300, 640), (7.1, 580, 430, 1160), (7.55, 580, 430, 1160),
    (7.95, 320, 470, 640), (9.25, 320, 470, 640), (9.7, 280, 560, 560), (11.85, 280, 560, 560),
    (12.45, 820, 461, 1240), (12.55, 820, 461, 1240), (13.05, 720, 423, 840), (13.8, 720, 423, 840),
    (14.5, 820, 461, 1240), (16.2, 820, 461, 1240), (20.6, 850, 470, 1180), (20.9, 850, 470, 1180),
    (21.5, 720, 423, 780), (23.25, 720, 423, 780),
    (23.26, 720, 405, 1440), (24.5, 720, 405, 1440), (25.25, 364, 290, 560), (25.75, 364, 258, 400),
]


def cam_at(t):
    if t <= CAM[0][0]:
        return CAM[0][1:]
    for (t0, *a), (t1, *b) in zip(CAM, CAM[1:]):
        if t0 <= t <= t1:
            u = eio((t - t0) / (t1 - t0)) if t1 - t0 > 0.02 else 1.0
            return tuple(lerp(x, y, u) for x, y in zip(a, b))
    return CAM[-1][1:]


def state_at(t):
    cur = SCENES[0][1]
    for ts, name in SCENES:
        if t >= ts:
            cur = name
    return cur


def rec_t(t):
    return max(0.0, min(REC_LEN - 1 / 30, (t - REC_T0) * REC_SPEED))


# ─────────────────────────── app plane ───────────────────────────
PREV = ST['session_open']['boxes']['preview']  # css rect of the preview canvas
FOOT = ST['recording']['boxes']['footer']


def app_plane(t, name):
    """Full-res (2880x1620) screen for time t."""
    if name != 'REC':
        return state_img(name)
    rt = rec_t(t)
    base = (state_img('recording') if rt < 8.5 else state_img('recording_late')).copy()
    fr = rec_frame(int(rt * 30) + 1).resize((int(PREV['w'] * 2), int(PREV['h'] * 2)), Image.BILINEAR)
    base.paste(fr, (int(PREV['x'] * 2), int(PREV['y'] * 2)))
    k = int(rt)
    if 1 <= k <= 8 and rt < 8.5:
        base.paste(tick_img(k), (int(FOOT['x'] * 2), int(FOOT['y'] * 2)))
    return base


@lru_cache(maxsize=1)
def bg_plate():
    im = Image.new('RGB', (W, H), CANVAS)
    g = Image.new('L', (W, H), 0)
    d = ImageDraw.Draw(g)
    d.ellipse([W * 0.15, -H * 0.55, W * 0.85, H * 0.45], fill=70)
    g = g.filter(ImageFilter.GaussianBlur(160))
    im.paste(Image.new('RGB', (W, H), (18, 52, 74)), (0, 0), g)
    return im


def render_app(t, frame, plane, cam):
    cx, cy, vw = cam
    vh = vw * 9 / 16
    s = W / vw  # film px per css px
    x0, y0 = cx - vw / 2, cy - vh / 2
    # visible part of app
    ax0, ay0 = max(0, x0), max(0, y0)
    ax1, ay1 = min(1440, x0 + vw), min(810, y0 + vh)
    if ax1 <= ax0 or ay1 <= ay0:
        return
    crop = plane.crop((int(ax0 * 2), int(ay0 * 2), int(math.ceil(ax1 * 2)), int(math.ceil(ay1 * 2))))
    dw, dh = int(round((ax1 - ax0) * s)), int(round((ay1 - ay0) * s))
    crop = crop.resize((dw, dh), Image.LANCZOS if s < 2 else Image.BICUBIC)
    px, py = int(round((ax0 - x0) * s)), int(round((ay0 - y0) * s))
    zoomed_out = vw > 1440.5
    if zoomed_out:
        r = int(14 * s)
        sh = Image.new('L', (W, H), 0)
        ImageDraw.Draw(sh).rounded_rectangle([px + 10, py + 30, px + dw - 10, py + dh + 40], r, fill=150)
        sh = sh.filter(ImageFilter.GaussianBlur(36))
        frame.paste(Image.new('RGB', (W, H), (0, 0, 0)), (0, 0), sh)
        mask = Image.new('L', (dw, dh), 0)
        ImageDraw.Draw(mask).rounded_rectangle([0, 0, dw - 1, dh - 1], r, fill=255)
        frame.paste(crop, (px, py), mask)
        ImageDraw.Draw(frame, 'RGBA').rounded_rectangle([px, py, px + dw - 1, py + dh - 1], r, outline=(255, 255, 255, 30), width=2)
    else:
        frame.paste(crop, (px, py))


def to_film(cam, x, y):
    cx, cy, vw = cam
    s = W / vw
    return ((x - (cx - vw / 2)) * s, (y - (cy - vw * 9 / 32)) * s)


# ─────────────────────────── cursor ───────────────────────────
def cursor_css(t):
    evs = [(tc, x, y) for tc, x, y in CLICKS] + [(d[0], *d[2]) for d in DRAGS] + [(tt, *p) for tt, _, p in TYPING]
    evs.sort()
    for d0, d1, a, b in DRAGS:
        if d0 <= t <= d1:
            u = (t - d0) / (d1 - d0)
            return lerp(a[0], b[0], u), lerp(a[1], b[1], u)
    prev = None
    for ev in evs:
        if t < ev[0]:
            if prev is None:
                return ev[1] + 220, ev[2] + 170
            p = prev[1:]
            for d0, d1, a, b in DRAGS:
                if abs(prev[0] - d0) < 1e-6:
                    p = b
            start = max(prev[0] + 0.08, ev[0] - 0.55)
            arrive = ev[0] - 0.06
            u = eio((t - start) / max(0.01, arrive - start)) if t > start else 0
            return lerp(p[0], ev[1], u), lerp(p[1], ev[2], u)
        prev = ev
    return prev[1], prev[2]


def draw_cursor(frame, pos, press):
    x, y = pos
    sc = 1.25 * (1 - 0.12 * press)
    pts = [(0, 0), (0, 25), (6.5, 19.5), (10.5, 28.5), (14.5, 26.8), (10.6, 18.2), (19, 18)]
    pts = [(x + px * sc, y + py * sc) for px, py in pts]
    sh = Image.new('L', (90, 90), 0)
    ImageDraw.Draw(sh).polygon([(p[0] - x + 20, p[1] - y + 24) for p in pts], fill=120)
    sh = sh.filter(ImageFilter.GaussianBlur(4))
    frame.paste(Image.new('RGB', (90, 90), (0, 0, 0)), (int(x - 20), int(y - 20)), sh)
    d = ImageDraw.Draw(frame, 'RGBA')
    d.polygon(pts, fill=(255, 255, 255, 255))
    d.line(pts + [pts[0]], fill=(12, 12, 14, 255), width=2, joint='curve')


def draw_ripples(frame, t, cam):
    d = ImageDraw.Draw(frame, 'RGBA')
    for tc, x, y in CLICKS:
        if tc <= t < tc + 0.45:
            u = (t - tc) / 0.45
            fx, fy = to_film(cam, x, y)
            r = 10 + 34 * ease(u)
            d.ellipse([fx - r, fy - r, fx + r, fy + r], outline=BRAND + (int(200 * (1 - u)),), width=3)


def press_amount(t):
    for tc, *_ in CLICKS:
        if tc - 0.06 <= t < tc + 0.12:
            return 1 - abs(t - tc) / 0.12
    for d0, d1, *_ in DRAGS:
        if d0 <= t <= d1:
            return 1.0
    return 0.0


# ─────────────────────────── motion graphics ───────────────────────────
CAPTIONS = [  # (t0, t1, text)
    (2.6, 4.0, 'The Recording studio'),
    (4.1, 6.4, 'Screen + camera PiP, 16:9'),
    (6.6, 9.45, 'Share a screen, pick camera and mic'),
    (9.6, 12.3, 'Mix mic and screen audio'),
    (12.5, 15.7, 'Save a reusable overlay template'),
    (15.9, 20.6, 'Record slides, camera and frame in one take'),
    (20.8, 23.15, 'Name it and save'),
    (23.4, 25.5, 'Saved to your recording library'),
]


def alpha_text(frame, xy, text, fnt, fill, a, anchor='la'):
    if a <= 0:
        return
    d = ImageDraw.Draw(frame, 'RGBA')
    d.text(xy, text, font=fnt, fill=fill + (int(255 * a),), anchor=anchor)


def draw_caption(frame, t):
    for t0, t1, text in CAPTIONS:
        if t0 <= t <= t1:
            a = min(1, (t - t0) / 0.22, (t1 - t) / 0.22)
            slide = (1 - ease((t - t0) / 0.3)) * 18
            f = font('SemiBold', 40)
            meter = text.startswith('Mix')
            tw = f.getlength(text)
            pad_l = 52 + (80 if meter else 0)
            x, y = 72, H - 132 + slide
            w = tw + pad_l + 34
            layer = Image.new('RGBA', (W, H), (0, 0, 0, 0))
            d = ImageDraw.Draw(layer)
            d.rounded_rectangle([x, y, x + w, y + 76], 38, fill=(14, 17, 23, int(232 * a)), outline=(255, 255, 255, int(28 * a)), width=2)
            d.ellipse([x + 26, y + 32, x + 38, y + 44], fill=BRAND + (int(255 * a),)) if not meter else None
            if meter:  # level bars driven by the fictional mic track; decorative, not app UI
                n = int((t * 30)) % len(ENV)
                for k in range(7):
                    lv = ENV[(n - k * 2) % len(ENV)] * (1.19 if k < 5 else 0.46)
                    hgt = 8 + 40 * min(1, lv) * (0.6 + 0.4 * math.sin(k * 1.7 + t * 9) ** 2)
                    bx = x + 30 + k * 12
                    d.rounded_rectangle([bx, y + 38 - hgt / 2, bx + 6, y + 38 + hgt / 2], 3, fill=BRAND + (int(230 * a),))
            d.text((x + pad_l, y + 38), text, font=f, fill=FG + (int(255 * a),), anchor='lm')
            frame.paste(layer, (0, 0), layer)


def draw_hook(frame, t):
    if t > 2.1:
        return
    a = min(1, t / 0.2 + 0.999 * (t == 0), (2.1 - t) / 0.18)
    alpha_text(frame, (W / 2, 88), 'Present it once.', font('Bold', 76), FG, a, 'mm')
    alpha_text(frame, (W / 2, 158), 'Screen + camera recording in Clippster.', font('Medium', 34), MUTED, a, 'mm')


def draw_speed_chip(frame, t):
    if not (16.3 <= t <= 20.55):
        return
    a = min(1, (t - 16.3) / 0.2, (20.55 - t) / 0.2)
    layer = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(layer)
    txt = '2× speed'
    f = font('SemiBold', 30)
    tw = f.getlength(txt)
    x1 = W - 64; x0 = x1 - tw - 48
    d.rounded_rectangle([x0, 52, x1, 110], 29, fill=(14, 17, 23, int(225 * a)), outline=(255, 255, 255, int(30 * a)), width=2)
    d.text(((x0 + x1) / 2, 81), txt, font=f, fill=FG + (int(255 * a),), anchor='mm')
    frame.paste(layer, (0, 0), layer)


def draw_slider_glow(frame, t, cam):
    """Soft halo on the real slider thumb while it is dragged."""
    for d0, d1, a, b in DRAGS:
        if d0 - 0.15 <= t <= d1 + 0.25:
            u = max(0, min(1, (t - d0) / (d1 - d0)))
            x, y = lerp(a[0], b[0], u), a[1]
            fx, fy = to_film(cam, x, y)
            al = min(1, (t - d0 + 0.15) / 0.15, (d1 + 0.25 - t) / 0.25)
            g = Image.new('L', (200, 200), 0)
            ImageDraw.Draw(g).ellipse([60, 60, 140, 140], fill=int(150 * al))
            g = g.filter(ImageFilter.GaussianBlur(18))
            frame.paste(Image.new('RGB', (200, 200), BRAND), (int(fx - 100), int(fy - 100)), g)


def tile_rect_film(cam):
    a = to_film(cam, 254, 197); b = to_film(cam, 473.5, 318.5)
    return a[0], a[1], b[0], b[1]


END_RECT = (744, 236, 744 + 1056, 236 + 594)  # where the saved file settles for the end card


def render_playback(t, frame, cam):
    """Saved tile's thumbnail grows into the saved file playing back (1x), then settles right for the end card."""
    u = eio((t - PLAY_T0) / 0.6)
    tx0, ty0, tx1, ty1 = tile_rect_film(cam)
    r0 = (lerp(tx0, 0, u), lerp(ty0, 0, u), lerp(tx1, W, u), lerp(ty1, H, u))
    v = eio((t - 26.6) / 0.6)
    if v > 0:
        frame.paste(bg_plate(), (0, 0))
    fx0, fy0, fx1, fy1 = (lerp(r0[k], END_RECT[k], v) for k in range(4))
    pt = 1.0 + (t - PLAY_T0)  # thumbnail was taken at 00:00:01 (storage.rs generate_thumbnail)
    fr = rec_frame(int(pt * 30) + 1)
    w, h = int(fx1 - fx0), int(fy1 - fy0)
    if w < 4:
        return
    img = fr.resize((w, h), Image.BILINEAR)
    r = int(lerp(lerp(10, 0, u), 18, v))
    if v > 0:
        sh = Image.new('L', (W, H), 0)
        ImageDraw.Draw(sh).rounded_rectangle([fx0, fy0 + 24, fx1, fy1 + 34], r, fill=int(160 * v))
        sh = sh.filter(ImageFilter.GaussianBlur(40))
        frame.paste(Image.new('RGB', (W, H), (0, 0, 0)), (0, 0), sh)
    mask = Image.new('L', (w, h), 0)
    ImageDraw.Draw(mask).rounded_rectangle([0, 0, w - 1, h - 1], r, fill=255)
    frame.paste(img, (int(fx0), int(fy0)), mask)
    if v > 0:
        ImageDraw.Draw(frame, 'RGBA').rounded_rectangle([fx0, fy0, fx1 - 1, fy1 - 1], r, outline=(255, 255, 255, int(36 * v)), width=2)


def draw_endcard(frame, t):
    if t < 26.9:
        return
    a = min(1, (t - 26.9) / 0.35)
    sl = (1 - ease((t - 26.9) / 0.45)) * 24
    layer = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    lk = LOCKUP.resize((int(LOCKUP.width * 0.6), int(LOCKUP.height * 0.6)), Image.LANCZOS)
    lk.putalpha(lk.split()[3].point(lambda q: int(q * a)))
    layer.alpha_composite(lk, (114, int(382 + sl)))
    dd = ImageDraw.Draw(layer)
    dd.text((120, 520 + sl), 'Recording studio', font=font('Bold', 64), fill=FG + (int(255 * a),))
    dd.text((122, 610 + sl), 'Screen + camera recording, built in.', font=font('Medium', 32), fill=MUTED + (int(255 * a),))
    dd.text((END_RECT[0], END_RECT[3] + 40), 'The saved file, playing back', font=font('Medium', 22), fill=MUTED + (int(220 * a),))
    dd.text((W - 96, H - 56), 'Demo content is fictional', font=font('Regular', 20), fill=MUTED + (int(200 * a),), anchor='rs')
    frame.paste(layer, (0, 0), layer)


def render(t):
    frame = bg_plate().copy()
    name = state_at(t)
    cam = cam_at(t)
    if name == 'PLAYBACK':
        render_app(t, frame, state_img('saved_library_settled'), cam)
        render_playback(t, frame, cam)
        draw_endcard(frame, t)
        return frame
    render_app(t, frame, app_plane(t, name), cam)
    draw_slider_glow(frame, t, cam)
    draw_hook(frame, t)
    draw_ripples(frame, t, cam)
    if 0.3 < t < PLAY_T0:
        cx, cy = cursor_css(t)
        draw_cursor(frame, to_film(cam, cx, cy), press_amount(t))
    draw_caption(frame, t)
    draw_speed_chip(frame, t)
    return frame


if __name__ == '__main__':
    out = sys.argv[1]
    os.makedirs(out, exist_ok=True)
    a = int(sys.argv[2]) if len(sys.argv) > 2 else 0
    b = int(sys.argv[3]) if len(sys.argv) > 3 else int(DUR * FPS)
    for i in range(a, b):
        render(i / FPS).save(os.path.join(out, f'{i:04d}.png'), compress_level=1)
