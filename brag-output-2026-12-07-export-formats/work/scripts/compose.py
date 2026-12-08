"""Compose the 25 s film from the captured REAL-component states.

UI frames: screenshots of the real components (states/*.png, DPR 3), cropped by
a moving camera. The cursor replays the recorded click/drag coordinates; drag
frames were captured mid-drag with the mouse button held. The hook composites
the fixture master into the player rect. The final scene plays the three
exported files (master + 2 fixture variants) frame-locked to one source clock.
Usage: compose.py states_dir media_dir out_frames_dir [--only t0 t1] [--every n]
"""
import json, math, os, subprocess, sys
from functools import lru_cache
from PIL import Image, ImageDraw, ImageFilter, ImageFont

ST, MEDIA, OUT = sys.argv[1:4]
os.makedirs(OUT, exist_ok=True)
FPS, DUR, W, H, DPR = 30, 25.0, 1920, 1080, 3
FONTS = os.path.join(os.path.dirname(__file__), '..', 'fonts')
states = json.load(open(os.path.join(ST, 'states.json')))
BG = (10, 12, 16)
BRAND = (56, 189, 248)
FG, MUTED, SUBTLE = (238, 240, 244), (149, 157, 171), (105, 113, 129)


def F(size, w=600):
    return ImageFont.truetype(os.path.join(FONTS, f'Inter-{w}.ttf'), size)


MONO = '/usr/share/fonts/truetype/dejavu/DejaVuSansMono.ttf'


def ease(x):
    x = max(0.0, min(1.0, x))
    return x * x * x * (x * (x * 6 - 15) + 10)


def lerp(a, b, x):
    return a + (b - a) * x


# ── 1. timeline: when each recorded action happens on screen ───────────────
# One entry per recorded action, in capture order: click time, or (start, end) for drags.
TIMES = [
    2.9,                          # Export
    3.9, 4.5,                     # 9:16, 1:1
    5.5,                          # Prepare video
    7.5,                          # 9:16 Set framing
    8.05, 8.5, 8.95,              # seek, Add region, unlock
    (9.35, 9.75), (9.85, 10.25),  # top, bottom
    (10.35, 10.75), (10.85, 11.25),  # left, right
    11.75, (11.95, 12.45),        # select output, fill frame
    12.85,                        # Apply configuration
    13.25,                        # 1:1 Set framing
    13.55, 13.8, 14.05,           # seek, add, unlock
    (14.3, 14.5), (14.55, 14.75), (14.8, 15.05), (15.1, 15.35),
    15.6, (15.75, 16.05),         # output select, fill
    16.4,                         # Apply
    16.85,                        # Export selected formats
]
EXTRA = {4: 5.56, 5: 6.25, 6: 6.95, 26: 17.75}   # timed (non-click) state changes
MODAL_FADE = {1, 7, 15, 16, 24}                   # states that arrive with a modal open/close
END_UI = 18.5

actions = [(s['i'], a) for s in states for a in s.get('actions', [])]
assert len(actions) == len(TIMES), (len(actions), len(TIMES))

images = [(0.0, states[0]['file'], False)]   # (time, file, crossfade)
cursor_keys = []   # (time, x, y)
presses = []       # (time, x, y)
clicks_audio = []
for k, ((si, a), tm) in enumerate(zip(actions, TIMES)):
    last_of_state = (k + 1 == len(actions)) or actions[k + 1][0] != si
    if a['kind'] == 'click':
        x, y = a['at']
        cursor_keys.append((tm, x, y)); presses.append((tm, x, y)); clicks_audio.append(tm)
        if last_of_state and si + 1 < len(states):
            images.append((tm + 0.07, states[si + 1]['file'], (si + 1) in MODAL_FADE))
    else:
        t0, t1 = tm
        (fx, fy), (tx, ty) = a['from'], a['to']
        cursor_keys.append((t0, fx, fy)); presses.append((t0, fx, fy)); clicks_audio.append(t0)
        for frac, fn in a['frames']:
            images.append((lerp(t0, t1, frac), fn, False))
        cursor_keys.append((t1, tx, ty))
        if last_of_state:
            images.append((t1 + 0.04, states[si + 1]['file'], False))
for si, tm in EXTRA.items():
    images.append((tm, states[si]['file'], False))
images.sort()
json.dump(clicks_audio, open(os.path.join(OUT, '..', 'clicks.json'), 'w'))

# camera keyframes: (time, cx, cy, view width) in CSS px of the 1920x1080 app window
CAM = [
    (0.0, 1020, 436, 1300), (1.9, 1020, 436, 1250), (2.6, 960, 540, 1920), (3.05, 960, 540, 1920),
    (3.5, 960, 560, 1100), (7.5, 960, 558, 1100),
    (7.9, 960, 558, 1420), (8.95, 960, 558, 1420),
    (9.3, 690, 450, 640), (11.35, 690, 450, 640),          # source panel close-up
    (11.75, 1228, 478, 760), (12.5, 1228, 478, 760),       # pan to the 9:16 output preview
    (12.85, 960, 558, 1420), (13.2, 960, 560, 1100),
    (13.5, 960, 558, 1300), (14.05, 960, 558, 1300),
    (14.3, 690, 450, 640), (15.4, 690, 450, 640),
    (15.65, 1228, 478, 700), (16.1, 1228, 478, 700),
    (16.4, 960, 558, 1300), (16.7, 960, 560, 1100), (18.5, 960, 558, 1150),
]

CAPTIONS = [
    (0.25, 2.55, 'One finished 16:9 video.'),
    (3.3, 5.4, 'Pick 9:16 and 1:1 alongside it.'),
    (5.6, 7.4, 'It renders the finished video first.'),
    (7.7, 9.3, 'Framing is set by hand.'),
    (9.4, 11.5, 'Drag the crop onto the subject.'),
    (11.6, 13.15, 'Fill the 9:16 frame. Apply.'),
    (13.35, 16.5, 'Then the square gets its own crop.'),
    (16.65, 18.4, 'Then it exports each framed copy.'),
]


def at(keys, t):
    if t <= keys[0][0]: return keys[0][1:]
    for (a, *va), (b, *vb) in zip(keys, keys[1:]):
        if a <= t <= b:
            x = ease((t - a) / (b - a)) if b > a else 1
            return [lerp(p, q, x) for p, q in zip(va, vb)]
    return keys[-1][1:]


def camera(t):
    cx, cy, w = at(CAM, t)
    h = w * 9 / 16
    cx = min(max(cx, w / 2), 1920 - w / 2); cy = min(max(cy, h / 2), 1080 - h / 2)
    return cx - w / 2, cy - h / 2, w, h


@lru_cache(maxsize=4)
def load(fn):
    return Image.open(os.path.join(ST, fn)).convert('RGB')


def image_at(t):
    cur = images[0]; prev = None
    for ev in images:
        if ev[0] <= t: prev, cur = cur, ev
    return cur, prev


# master frames for the hook (player rect in state 0)
def master_frame(src_t):
    i = max(0, min(359, int(round(src_t * FPS))))
    return Image.open(os.path.join(MEDIA, 'master_frames', f'{i:04d}.png')).convert('RGB')


def cursor_sprite(scale):
    s = 4
    pts = [(0, 0), (0, 21), (5, 16), (9, 25), (12, 24), (8, 15), (15, 15)]
    im = Image.new('RGBA', (int(20 * scale * s), int(30 * scale * s)), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    P = [(x * scale * s + 2 * s, y * scale * s + 2 * s) for x, y in pts]
    d.polygon(P, fill=(255, 255, 255, 255), outline=(0, 0, 0, 255), width=max(1, int(1.4 * scale * s)))
    return im.resize((im.width // s, im.height // s), Image.LANCZOS)


CURSORS = {}


def draw_cursor(img, t, cam):
    if t < 2.15 or t > END_UI: return
    x0, y0, w, h = cam
    k = W / w
    # path: hold until 0.45 s before each key, then ease toward it
    pos = (1500, 760)
    last_t = 2.15
    for (tk, x, y) in cursor_keys:
        if t >= tk:
            pos, last_t = (x, y), tk
            continue
        start = max(last_t, tk - 0.45)
        if t <= start:
            break
        f = ease((t - start) / (tk - start))
        pos = (lerp(pos[0], x, f), lerp(pos[1], y, f))
        break
    # during a drag, move linearly with the captured mouse steps
    for (si, a), tm in zip(actions, TIMES):
        if a['kind'] == 'drag' and tm[0] <= t <= tm[1]:
            f = (t - tm[0]) / (tm[1] - tm[0])
            pos = (lerp(a['from'][0], a['to'][0], f), lerp(a['from'][1], a['to'][1], f))
    sx, sy = (pos[0] - x0) * k, (pos[1] - y0) * k
    scale = round(min(2.0, max(1.0, k * 0.9)) * 4) / 4
    if scale not in CURSORS: CURSORS[scale] = cursor_sprite(scale)
    # click ripple
    ov = Image.new('RGBA', img.size, (0, 0, 0, 0)); d = ImageDraw.Draw(ov)
    for (tp, px, py) in presses:
        if 0 <= t - tp < 0.35:
            f = (t - tp) / 0.35
            r = (10 + 26 * f) * scale
            cx, cy = (px - x0) * k, (py - y0) * k
            d.ellipse([cx - r, cy - r, cx + r, cy + r], outline=BRAND + (int(220 * (1 - f)),), width=int(3 * scale))
    img.paste(ov, (0, 0), ov)
    spr = CURSORS[scale]
    shadow = spr.split()[3].filter(ImageFilter.GaussianBlur(3)).point(lambda v: v * 0.45)
    img.paste((0, 0, 0), (int(sx - 2 * scale + 2), int(sy - 2 * scale + 4)), shadow)
    img.paste(spr, (int(sx - 2 * scale), int(sy - 2 * scale)), spr)


def caption(img, t):
    for a, b, text in CAPTIONS:
        if a <= t <= b:
            fi = ease((t - a) / 0.22) * ease((b - t) / 0.22)
            f = F(38, 600)
            tw = f.getlength(text)
            pw, ph = tw + 92, 78
            x = (W - pw) / 2; y = H - 54 - ph + (1 - fi) * 14
            ov = Image.new('RGBA', img.size, (0, 0, 0, 0)); d = ImageDraw.Draw(ov)
            d.rounded_rectangle([x + 4, y + 10, x + pw + 4, y + ph + 12], ph / 2, fill=(0, 0, 0, int(110 * fi)))
            ov = ov.filter(ImageFilter.GaussianBlur(10)); d = ImageDraw.Draw(ov)
            d.rounded_rectangle([x, y, x + pw, y + ph], ph / 2, fill=(8, 10, 14, int(240 * fi)),
                                outline=(56, 189, 248, int(140 * fi)), width=2)
            d.ellipse([x + 30, y + ph / 2 - 6, x + 42, y + ph / 2 + 6], fill=BRAND + (int(255 * fi),))
            d.text((x + 58, y + ph / 2 + 1), text, font=f, fill=FG + (int(255 * fi),), anchor='lm')
            img.paste(ov, (0, 0), ov)


def ui_frame(t):
    cam = camera(t)
    x0, y0, w, h = cam
    (tc, fn, fade), prev = image_at(t)
    box = (x0 * DPR, y0 * DPR, (x0 + w) * DPR, (y0 + h) * DPR)
    img = load(fn).resize((W, H), Image.LANCZOS, box=box, reducing_gap=2.0)
    if fade and prev is not None and t - tc < 0.2:
        old = load(prev[1]).resize((W, H), Image.LANCZOS, box=box, reducing_gap=2.0)
        img = Image.blend(old, img, ease((t - tc) / 0.2))
    if fn == states[0]['file']:
        pr = states[0]['playerRect']; k = W / w
        rx, ry, rw, rh = (pr['x'] - x0) * k, (pr['y'] - y0) * k, pr['w'] * k, pr['h'] * k
        fr = master_frame(3.5 + t).resize((int(round(rw)), int(round(rh))), Image.LANCZOS)
        img.paste(fr, (int(round(rx)), int(round(ry))))
    return img, cam


# ── final comparison ──────────────────────────────────────────────────────
LAYOUT = {  # output px: x, y, w, h
    '16:9': (73, 297.5, 720, 405),
    '9:16': (873, 150, 394, 700),
    '1:1': (1347, 250, 500, 500),
}
FILES = {'16:9': 'lantern-street-ep-4.mp4', '9:16': 'lantern-street-ep-4_9x16.mp4', '1:1': 'lantern-street-ep-4_1x1.mp4'}
LABEL = {'16:9': ('16:9', 'original'), '9:16': ('9:16', 'framed by hand'), '1:1': ('1:1', 'framed by hand')}
BEZEL = {'16:9': (12, 20), '9:16': (14, 46), '1:1': (12, 26)}
SRC0, T0 = 5.0, 19.0   # final scene: source time = SRC0 + (t - T0)


def src_time(t):
    return SRC0 + (t - T0)


@lru_cache(maxsize=12)
def variant_frame(ratio, idx):
    return Image.open(os.path.join(MEDIA, 'vframes', ratio.replace(':', 'x'), f'{idx:04d}.png')).convert('RGB')


def backdrop():
    im = Image.new('RGB', (W, H), BG)
    glow = Image.new('RGB', (W, H), (0, 0, 0)); d = ImageDraw.Draw(glow)
    d.ellipse([360, 180, 1560, 1000], fill=(14, 40, 58))
    glow = glow.filter(ImageFilter.GaussianBlur(160))
    return Image.fromarray(__import__('numpy').minimum(255, __import__('numpy').asarray(im, dtype='int16') + __import__('numpy').asarray(glow, dtype='int16')).astype('uint8'))


BACK = None


def final_frame(t):
    global BACK
    if BACK is None: BACK = backdrop()
    img = BACK.copy()
    # the app window shrinks away behind the frames
    if t < 19.2:
        ui, cam = ui_frame(min(t, END_UI))
        f = ease((t - END_UI) / 0.7)
        s = lerp(1.0, 0.86, f)
        ui = ui.resize((int(W * s), int(H * s)), Image.LANCZOS)
        ui = Image.blend(Image.new('RGB', ui.size, BG), ui, 1 - f * 0.92)
        img.paste(ui, (int((W - ui.width) / 2), int((H - ui.height) / 2)))
    st = src_time(t)
    idx = max(0, min(359, int(round(st * FPS))))
    d = ImageDraw.Draw(img)
    for n, ratio in enumerate(['16:9', '9:16', '1:1']):
        x, y, w, h = LAYOUT[ratio]
        g = ease((t - END_UI - 0.1 - n * 0.08) / 0.75)
        if g <= 0: continue
        # expand from the centre of the export dialog
        sx, sy, sw, sh = 960 - w * 0.12, 560 - h * 0.12, w * 0.24, h * 0.24
        X, Y, Wd, Hd = lerp(sx, x, g), lerp(sy, y, g), lerp(sw, w, g), lerp(sh, h, g)
        bz, rad = BEZEL[ratio]
        k = Wd / w
        ov = Image.new('RGBA', img.size, (0, 0, 0, 0)); od = ImageDraw.Draw(ov)
        od.rounded_rectangle([X - bz * k + 6, Y - bz * k + 18, X + Wd + bz * k + 6, Y + Hd + bz * k + 26], rad * k, fill=(0, 0, 0, int(150 * g)))
        ov = ov.filter(ImageFilter.GaussianBlur(18)); od = ImageDraw.Draw(ov)
        od.rounded_rectangle([X - bz * k, Y - bz * k, X + Wd + bz * k, Y + Hd + bz * k], rad * k, fill=(26, 29, 36, int(255 * g)),
                             outline=(255, 255, 255, int(28 * g)), width=2)
        img.paste(ov, (0, 0), ov)
        fr = variant_frame(ratio, idx)
        fr = fr.resize((max(1, int(round(Wd))), max(1, int(round(Hd)))), Image.LANCZOS)
        inner = max(2, (rad - bz) * k)
        mask = Image.new('L', fr.size, 0); ImageDraw.Draw(mask).rounded_rectangle([0, 0, fr.width - 1, fr.height - 1], inner, fill=int(255 * g))
        img.paste(fr, (int(round(X)), int(round(Y))), mask)
        if ratio == '9:16':  # phone speaker pill: decoration on the bezel, not app UI
            d.rounded_rectangle([X + Wd / 2 - 34 * k, Y - bz * k + 4 * k, X + Wd / 2 + 34 * k, Y - bz * k + 9 * k], 3, fill=(52, 56, 66))
        if g >= 0.999:
            # shared-clock progress line, drawn on the bezel under each picture
            p = (st - 0) / 12.0
            d.rounded_rectangle([x, y + h + bz + 14, x + w, y + h + bz + 18], 2, fill=(40, 44, 54))
            d.rounded_rectangle([x, y + h + bz + 14, x + w * p, y + h + bz + 18], 2, fill=BRAND)
            name, note = LABEL[ratio]
            ly = y + h + bz + 34
            d.text((x, ly), name, font=F(30, 700), fill=FG)
            nx = x + F(30, 700).getlength(name) + 12
            d.text((nx, ly + 5), note, font=F(24, 500), fill=MUTED)
            d.text((x, ly + 42), FILES[ratio], font=ImageFont.truetype(MONO, 17), fill=SUBTLE)
    # headline + shared timecode
    a = ease((t - 19.2) / 0.4)
    if a > 0:
        ov = Image.new('RGBA', img.size, (0, 0, 0, 0)); od = ImageDraw.Draw(ov)
        od.text((W / 2, 74 + (1 - a) * 12), 'One video. Three shapes. Same moment.', font=F(56, 700), fill=FG + (int(255 * a),), anchor='mm')
        tc = f'all three at source 0:{st:05.2f}'
        od.text((W / 2, 990), tc, font=ImageFont.truetype(MONO, 22), fill=BRAND + (int(255 * a),), anchor='mm')
        b = ease((t - 19.7) / 0.4)
        od.text((W / 2, 1046), 'Fictional demo footage. The 9:16 and 1:1 files are fixture renders of the crops set in the editor.',
                font=F(19, 400), fill=SUBTLE + (int(255 * b),), anchor='mm')
        img.paste(ov, (0, 0), ov)
    return img


def frame(t):
    if t < END_UI:
        img, cam = ui_frame(t)
        draw_cursor(img, t, cam)
        caption(img, t)
        return img
    return final_frame(t)


if __name__ == '__main__':
    a, b, every = 0.0, DUR, 1
    if '--only' in sys.argv:
        i = sys.argv.index('--only'); a, b = float(sys.argv[i + 1]), float(sys.argv[i + 2])
    if '--every' in sys.argv:
        every = int(sys.argv[sys.argv.index('--every') + 1])
    shard = int(os.environ.get('SHARD', '0')); shards = int(os.environ.get('SHARDS', '1'))
    for n in range(int(round(a * FPS)), int(round(b * FPS)), every):
        if n % shards != shard: continue
        frame(n / FPS).save(os.path.join(OUT, f'{n:04d}.png'), compress_level=1)
        if n % 60 == 0: print('frame', n, flush=True)
