"""Compositor for the Clippster retouch film.
Every UI pixel comes from screenshots of the real editor (cap/shots, DPR 2, CSS 1920x1080).
The compositor adds camera moves, the cursor, click ripples, brush/sample rings, the clone
stroke trail, captions, the before/after card and the end card. Every frame is a pure function of t.

python3 film.py frames      -> raw RGB to stdout (pipe into ffmpeg)
python3 film.py still T OUT -> one PNG at time T
"""
import json, math, sys, os, functools
import numpy as np, cv2
from PIL import Image, ImageDraw, ImageFont, ImageFilter

ROOT = "/home/claude/film"
CAP = f"{ROOT}/cap"
FPS, DUR, W, H = 30, 25.0, 1920, 1080
BEAT = 60 / 96
D = json.load(open(f"{CAP}/capture.json"))
SH = D["shots"]
CB = [522, 420, 640, 360]                      # canvas box (CSS px), 1 CSS px = 2 image px
BRAND = (56, 189, 248)
PANEL = (17, 19, 24)
CANVAS_BG = (11, 12, 16)
FONT_DIR = "/usr/share/fonts/opentype/inter"
F = lambda w, s: ImageFont.truetype(f"{FONT_DIR}/Inter-{w}.otf", s)


def p2c(px, py):
    return CB[0] + px * CB[2] / 1280.0, CB[1] + py * CB[3] / 720.0


def ease(u):
    u = min(1.0, max(0.0, u))
    return u * u * (3 - 2 * u)


def ease_out(u):
    u = min(1.0, max(0.0, u))
    return 1 - (1 - u) ** 3


def lerp(a, b, u):
    return a + (b - a) * u


def B(n):
    return n * BEAT


def cur(i):
    c = SH[i]["cursor"]
    return (c["x"], c["y"])


# ------------------------------------------------------------------ timeline of UI segments
SEG = []          # dicts: t0,t1,img,cfrom,cto,move (fraction of segment used for travel), lin
_last = [cur(1)]


def add(t0, t1, img, to=None, move=0.75, lin=False, frm=None):
    to = to if to is not None else cur(img)
    f = frm if frm is not None else _last[0]
    SEG.append(dict(t0=t0, t1=t1, img=img, cfrom=f, cto=to, move=move, lin=lin))
    _last[0] = to


def add_range(t0, t1, a, b):
    """shots a..b inclusive spread evenly; cursor moves linearly shot to shot (strokes/drags)."""
    n = b - a + 1
    for k in range(n):
        add(t0 + (t1 - t0) * k / n, t0 + (t1 - t0) * (k + 1) / n, a + k, move=1.0, lin=True)


# S1 hook
add(0.0, B(4), 1, move=0.0)
# S2 Magic Eraser (beats 4-10)
def travel(t0, t1, img, to, move=0.9):
    SEG.append(dict(t0=t0, t1=t1, img=img, cfrom=_last[0], cto=to, move=move, lin=False)); _last[0] = to
travel(2.50, 2.85, 1, cur(2))
add(2.85, 3.15, 3, move=0.0)                 # hover opens the flyout
add(3.15, 3.35, 4, move=0.8)                 # to "Magic Eraser Tool"
add(3.35, 3.45, 5, move=0.0)                 # click → options bar: Tolerance 32, Contiguous
travel(3.45, 3.55, 5, cur(6), move=1.0)
add_range(3.55, 3.95, 6, 11)                 # drag Tolerance 32 → 56
add(3.95, 4.05, 12, move=0.0)
add(4.05, B(7) - 0.01, 13, move=0.9)         # aim at the backdrop
add(B(7) - 0.01, B(7) + 0.05, 14, move=0.0)  # mouse down
add(B(7) + 0.05, B(10), 15, move=0.0)        # result
# S3 Background Eraser (beats 10-16)
travel(B(10), 6.55, 15, cur(16))
add(6.55, 6.80, 16, move=0.0)
add(6.80, 6.95, 17, move=0.8)
add(6.95, 7.02, 18, move=0.0)
travel(7.02, 7.08, 18, cur(19), move=1.0)
add_range(7.08, 7.33, 19, 25)                # Size 24 → 64 (+1 arrow key)
add_range(7.33, 7.45, 26, 29)                # Hardness 80 → 100 %
add_range(7.45, 7.68, 30, 36)                # Tolerance 32 → 96 (+1 arrow key)
add(7.68, 7.86, 38, to=cur(37), move=0.6)    # Sampling: Once
add(7.86, 8.02, 39, move=0.6)                # Limits: Discontiguous
add(8.02, 8.26, 40, move=0.9)                # aim under the base
add(8.26, 8.28, 41, move=0.0)
add_range(8.28, 9.68, 42, 81)                # the stroke (live checkerboard preview)
add(9.68, B(16), 82, move=0.0)               # released, committed
# S4 Lasso → Clone Stamp (beats 16-26)
add(B(16), 10.40, 83, move=0.85)             # Lasso tool
add(10.40, 10.70, 84, move=0.85)             # aim
add_range(10.70, 11.50, 85, 106)             # draw the lasso
add(11.50, 11.85, 107, move=0.85)            # Clone Stamp tool
travel(11.85, 11.92, 107, cur(108), move=1.0)
add_range(11.92, 12.22, 108, 113)            # Size 64 → 22 (2 arrow keys)
add_range(12.22, 12.42, 114, 117)            # Hardness 100 → 70 %
add(12.42, 12.80, 118, move=0.85)            # aim at the source
add(12.80, 12.98, 119, move=0.0)             # Alt held
add(12.98, 13.06, 120, move=0.0)             # Alt-click
add(13.06, 13.35, 121, move=0.0)             # source marker shown
add(13.35, 13.60, 122, move=0.9)             # aim at the lint
add_range(13.60, 14.70, 123, 146)            # stamp stroke (no live preview in the app)
add(14.70, 15.50, 147, move=0.0)             # released → committed
add(15.50, B(26), 148, move=0.0)             # Esc: deselect
# S5 composition, sped up (beats 26-31)
add(B(26), B(26) + 0.45, 149, move=0.85)
add(B(26) + 0.45, B(27) + 0.10, 150, move=0.0)
add(B(27) + 0.10, B(27) + 0.45, 151, move=0.85)
add(B(27) + 0.45, B(27) + 0.60, 152, move=0.0)
add(B(27) + 0.60, B(27) + 0.75, 153, move=0.8)
add_range(B(27) + 0.75, B(28) + 0.75, 154, 159)   # typing NEW MIC
add(B(28) + 0.75, B(29) + 0.10, 160, move=0.8)    # font menu → Montserrat
add(B(29) + 0.10, B(29) + 0.32, 161, move=0.8)    # weight Black
add_range(B(29) + 0.32, B(30) + 0.05, 162, 169)   # size → 120
add(B(30) + 0.05, B(30) + 0.20, 170, move=0.0)
add(B(30) + 0.20, B(31), 171, move=0.8)
# S6 export (beats 31-34)
add(B(31), B(31) + 0.45, 172, move=0.85)
add(B(31) + 0.45, B(32) + 0.20, 173, move=0.0)
add(B(32) + 0.20, B(32) + 0.55, 174, move=0.85)
add(B(32) + 0.55, B(32) + 0.75, 175, move=0.0)
add(B(32) + 0.75, B(34), 176, move=0.0)
UI_END = B(34)

# mouse-down moments (ripples + sfx): t, css x, y
CLICKS = [
    (3.35, *cur(4)), (3.55, *cur(6)), (B(7) - 0.01, *cur(14)),
    (6.95, *cur(17)), (7.08, *cur(19)), (7.33, *cur(26)), (7.45, *cur(30)), (7.70, *cur(37)), (7.88, *cur(39)),
    (8.26, *cur(41)),
    (10.38, *cur(83)), (10.70, *cur(85)), (11.83, *cur(107)), (11.92, *cur(108)), (12.22, *cur(114)),
    (12.98, *cur(120)), (13.60, *cur(123)),
    (B(26) + 0.43, *cur(149)), (B(27) + 0.43, *cur(151)), (B(27) + 0.62, *cur(153)), (B(28) + 0.95, *cur(160)),
    (B(29) + 0.28, *cur(161)), (B(29) + 0.34, *cur(162)), (B(30) + 0.40, *cur(171)),
    (B(31) + 0.43, *cur(172)), (B(32) + 0.55, *cur(174)),
]
CLICKS = [(round(t / (BEAT / 8)) * (BEAT / 8), x, y) for (t, x, y) in CLICKS]  # on the 1/32 grid (matches the sfx)
RELEASES = [9.68, 14.70]   # bg-eraser commit, clone commit
STROKES = [(8.28, 9.68), (10.70, 11.50), (13.60, 14.70)]
TYPING = [B(27) + 0.75 + k * (1.0 * BEAT) / 6 for k in range(6)]
EXPORT_DONE = B(32) + 0.75

# ------------------------------------------------------------------ camera keyframes (t, cx, cy, z)
CF = (842, 600)  # canvas centre (CSS)
WIDE = (700, 452, 1.40)
OPTS = (560, 262, 2.1)
CAM = [
    (0.00, CF[0] + 10, CF[1] - 10, 2.30), (B(4) - 0.03, CF[0] - 10, CF[1] - 25, 1.95),
    (B(4), *WIDE), (3.55, *WIDE), (3.95, 640, 420, 1.45), (4.30, 760, 520, 1.55),
    (4.60, 760, 520, 1.55), (5.40, CF[0], CF[1] - 5, 2.05), (B(10), CF[0], CF[1] - 5, 2.12),
    (B(10), *WIDE), (6.98, *WIDE), (7.12, *OPTS), (7.95, 600, 262, 2.1),
    (8.24, 805, 718, 3.6), (9.70, 805, 718, 3.6), (B(16), 800, 712, 3.72),
    (B(16), *WIDE), (10.42, *WIDE), (10.72, 835, 612, 5.2), (11.50, 835, 612, 5.2),
    (11.62, *OPTS), (12.42, *OPTS), (12.78, 832, 607, 5.4),
    (15.40, 832, 607, 5.4), (B(26), 834, 608, 5.6),
    (B(26), 1060, 540, 1.12), (B(30) + 0.10, 1060, 540, 1.12), (B(31) - 0.02, CF[0], CF[1], 1.75), (B(31), CF[0], CF[1], 1.80),
    (B(31), 960, 540, 1.0), (B(31) + 0.45, 960, 540, 1.0), (B(32) + 0.05, 960, 558, 1.65), (B(34), 960, 558, 1.70),
]


def camera(t):
    ks = CAM
    for i in range(len(ks) - 1):
        a, b = ks[i], ks[i + 1]
        if a[0] <= t < b[0] or (i == len(ks) - 2 and t >= a[0]):
            if b[0] == a[0]:
                return b[1:]
            u = ease((t - a[0]) / (b[0] - a[0]))
            return (lerp(a[1], b[1], u), lerp(a[2], b[2], u), lerp(a[3], b[3], u))
    return ks[-1][1:]


def seg_at(t):
    for s in SEG:
        if s["t0"] <= t < s["t1"]:
            return s
    return SEG[-1]


def cursor_at(t):
    s = seg_at(t)
    u = (t - s["t0"]) / max(1e-6, s["t1"] - s["t0"])
    if s["move"] <= 0:
        return s["cto"]
    v = min(1.0, u / s["move"])
    v = v if s["lin"] else ease(v)
    return (lerp(s["cfrom"][0], s["cto"][0], v), lerp(s["cfrom"][1], s["cto"][1], v))


# ------------------------------------------------------------------ image cache / camera warp
@functools.lru_cache(maxsize=8)
def shot_img(i):
    return cv2.cvtColor(cv2.imread(f"{CAP}/shots/{SH[i]['file']}"), cv2.COLOR_BGR2RGB)


def warp(src, cx, cy, z):
    s = z / 2.0  # device px → output px
    if s < 1:
        f = s
        small = cv2.resize(src, None, fx=f, fy=f, interpolation=cv2.INTER_AREA)
        M = np.float32([[1, 0, W / 2 - cx * 2 * f], [0, 1, H / 2 - cy * 2 * f]])
        return cv2.warpAffine(small, M, (W, H), flags=cv2.INTER_LINEAR, borderValue=CANVAS_BG)
    M = np.float32([[s, 0, W / 2 - s * cx * 2], [0, s, H / 2 - s * cy * 2]])
    return cv2.warpAffine(src, M, (W, H), flags=cv2.INTER_CUBIC, borderValue=CANVAS_BG)


def to_out(x, y, cam):
    cx, cy, z = cam
    return ((x - cx) * z + W / 2, (y - cy) * z + H / 2)


# ------------------------------------------------------------------ sprites
def make_arrow(size=26):
    S = 8
    pts = [(0, 0), (0, 17), (4.2, 13.2), (7.2, 20), (10, 18.8), (7.1, 12.2), (12.6, 12.2)]
    im = Image.new("RGBA", (int(16 * S), int(22 * S)), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    P = [(1.2 * S + x * S, 1.0 * S + y * S) for x, y in pts]
    d.polygon(P, fill=(0, 0, 0, 255))
    # inner white (shrink toward centroid)
    cxp = sum(p[0] for p in P) / len(P); cyp = sum(p[1] for p in P) / len(P)
    Q = [(cxp + (x - cxp) * 0.80, cyp + (y - cyp) * 0.80) for x, y in P]
    Q[0] = (P[0][0] + 1.3 * S, P[0][1] + 2.6 * S)
    d.polygon(Q, fill=(255, 255, 255, 255))
    sh = im.filter(ImageFilter.GaussianBlur(S * 1.2))
    sh = Image.fromarray(np.dstack([np.zeros(np.asarray(sh).shape[:2] + (3,), np.uint8), (np.asarray(sh)[..., 3] * 0.35).astype(np.uint8)]))
    out = Image.new("RGBA", im.size, (0, 0, 0, 0))
    out.alpha_composite(sh, (int(S * 0.6), int(S * 1.0)))
    out.alpha_composite(im)
    scale = size / (22 * S)
    return out.resize((max(1, int(im.size[0] * scale)), max(1, int(im.size[1] * scale))), Image.LANCZOS), (1.2 * S * scale, 1.0 * S * scale)


@functools.lru_cache(maxsize=16)
def arrow_sprite(size):
    return make_arrow(size)


def paste_rgba(frame, sprite, x, y, alpha=1.0):
    sp = np.asarray(sprite).astype(np.float32)
    h, w = sp.shape[:2]
    x0, y0 = int(round(x)), int(round(y))
    xa, ya, xb, yb = max(0, x0), max(0, y0), min(W, x0 + w), min(H, y0 + h)
    if xa >= xb or ya >= yb:
        return
    s = sp[ya - y0:yb - y0, xa - x0:xb - x0]
    a = s[..., 3:4] / 255.0 * alpha
    roi = frame[ya:yb, xa:xb].astype(np.float32)
    frame[ya:yb, xa:xb] = (roi * (1 - a) + s[..., :3] * a).astype(np.uint8)


def blend_layer(frame, layer_fn, alpha):
    """draw with cv2 on a copy then blend (for translucent AA strokes)."""
    if alpha <= 0:
        return
    over = frame.copy()
    layer_fn(over)
    cv2.addWeighted(over, alpha, frame, 1 - alpha, 0, dst=frame)


def ring(frame, c, r, color=(255, 255, 255), alpha=0.9, width=1.6, dark=True, dashed=False):
    cx, cy = c
    def draw(img):
        sh = 4
        C = (int(cx * 16), int(cy * 16))
        R = int(r * 16)
        if dashed:
            n = max(12, int(2 * math.pi * r / 9))
            for k in range(n):
                if k % 2:
                    continue
                a0, a1 = 360 * k / n, 360 * (k + 1) / n
                if dark:
                    cv2.ellipse(img, C, (R, R), 0, a0, a1, (0, 0, 0), int(width + 2.2), cv2.LINE_AA, sh)
                cv2.ellipse(img, C, (R, R), 0, a0, a1, color, int(max(1, width)), cv2.LINE_AA, sh)
        else:
            if dark:
                cv2.circle(img, C, R, (0, 0, 0), int(width + 2.2), cv2.LINE_AA, sh)
            cv2.circle(img, C, R, color, int(max(1, round(width))), cv2.LINE_AA, sh)
    blend_layer(frame, draw, alpha)


def crosshair(frame, c, size=11, alpha=1.0):
    x, y = c
    def draw(img):
        sh = 4
        for (dx, dy) in [(1, 0), (0, 1)]:
            p1 = (int((x - dx * size) * 16), int((y - dy * size) * 16)); p2 = (int((x + dx * size) * 16), int((y + dy * size) * 16))
            cv2.line(img, p1, p2, (0, 0, 0), 4, cv2.LINE_AA, sh)
            cv2.line(img, p1, p2, (255, 255, 255), 2, cv2.LINE_AA, sh)
    blend_layer(frame, draw, alpha)


# ------------------------------------------------------------------ text panels (pre-rendered, supersampled)
@functools.lru_cache(maxsize=64)
def pill(text, size=26, weight="Medium", fg=(236, 238, 242), bg=PANEL, border=(44, 48, 58), pad=(18, 11), chip=None, radius=12):
    S = 2
    f = F(weight, size * S)
    fc = F("SemiBold", int(size * 0.82) * S) if chip else None
    tw = f.getbbox(text)[2]
    cw = (fc.getbbox(chip)[2] + 22 * S) if chip else 0
    asc, desc = f.getmetrics()
    h = int((size * 1.25 + pad[1] * 2) * S)
    w = int(tw + cw + pad[0] * 2 * S + (12 * S if chip else 0))
    im = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    d.rounded_rectangle([0, 0, w - 1, h - 1], radius=radius * S, fill=bg + (236,), outline=border + (255,), width=S)
    x = pad[0] * S
    if chip:
        ch = int(size * 1.05 * S)
        cy0 = (h - ch) // 2
        d.rounded_rectangle([x, cy0, x + cw, cy0 + ch], radius=7 * S, fill=(14, 52, 72, 255), outline=BRAND + (110,), width=S)
        d.text((x + 11 * S, h / 2), chip, font=fc, fill=BRAND + (255,), anchor="lm")
        x += cw + 12 * S
    d.text((x, h / 2), text, font=f, fill=fg + (255,), anchor="lm")
    return im.resize((w // S, h // S), Image.LANCZOS)


@functools.lru_cache(maxsize=16)
def headline(text, size, weight="Bold", color=(255, 255, 255)):
    S = 2
    f = F(weight, size * S)
    bb = f.getbbox(text)
    im = Image.new("RGBA", (bb[2] + 8 * S, int(size * 1.35 * S)), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    d.text((0, int(size * 0.08 * S)), text, font=f, fill=color + (255,))
    return im.resize((im.size[0] // S, im.size[1] // S), Image.LANCZOS)


def fade_in_out(t, t0, t1, fi=0.18, fo=0.18):
    if t < t0 or t > t1:
        return 0.0
    return min(ease((t - t0) / fi) if fi > 0 else 1, ease((t1 - t) / fo) if fo > 0 else 1)


def show(frame, sprite, x, y, t, t0, t1, rise=10, anchor="tl", fi=0.18, fo=0.18):
    a = fade_in_out(t, t0, t1, fi, fo)
    if a <= 0:
        return
    w, h = sprite.size
    dy = (1 - ease((t - t0) / max(fi, 1e-3))) * rise
    if anchor == "bl":
        y -= h
    if anchor == "c":
        x -= w / 2; y -= h / 2
    if anchor == "tc":
        x -= w / 2
    paste_rgba(frame, sprite, x, y + dy, a)


def explain(fr, t, t0, t1, text, sub=False, accent=False):
    if sub:
        sp = pill(text, 25, "SemiBold" if accent else "Medium", fg=(255, 255, 255) if accent else (205, 209, 217),
                  bg=(10, 30, 42) if accent else PANEL, border=(20, 70, 95) if accent else (44, 48, 58))
        y = H - 118
    else:
        sp = pill(text, 30, "SemiBold", fg=(255, 255, 255))
        y = H - 178
    show(fr, sp, W / 2, y - sp.size[1], t, t0, t1, anchor="tc")


def caption(frame, t, t0, t1, chip, text):
    show(frame, pill(text, 27, "Medium", chip=chip), 64, H - 58, t, t0, t1, anchor="bl")


def callout(frame, t, t0, t1, at_css, label, cam, dx=60, dy=-50):
    a = fade_in_out(t, t0, t1, 0.2, 0.2)
    if a <= 0:
        return
    x, y = to_out(*at_css, cam)
    def draw(img):
        cv2.circle(img, (int(x * 16), int(y * 16)), int(7 * 16), BRAND, 3, cv2.LINE_AA, 4)
        cv2.line(img, (int((x + 6) * 16), int((y - 5) * 16)), (int((x + dx) * 16), int((y + dy) * 16)), BRAND, 2, cv2.LINE_AA, 4)
    blend_layer(frame, draw, a)
    sp = pill(label, 22, "SemiBold", fg=(255, 255, 255), pad=(12, 7), radius=10)
    paste_rgba(frame, sp, x + dx + (0 if dx > 0 else -sp.size[0]), y + dy - sp.size[1] / 2, a)


def box_hl(frame, rect_css, cam, alpha, pad=4):
    if alpha <= 0 or not rect_css:
        return
    x, y, w, h = rect_css
    p1 = to_out(x - pad, y - pad, cam); p2 = to_out(x + w + pad, y + h + pad, cam)
    def draw(img):
        cv2.rectangle(img, (int(p1[0] * 16), int(p1[1] * 16)), (int(p2[0] * 16), int(p2[1] * 16)), BRAND, 3, cv2.LINE_AA, 4)
    blend_layer(frame, draw, alpha)


# ------------------------------------------------------------------ rasters (for the before/after + end card)
RAST = {k: np.asarray(Image.open(f"{CAP}/raster/{k}.png").convert("RGBA")) for k in ["00_original", "03_clone"]}
EXPORT = np.asarray(Image.open(f"{CAP}/export/Untitled_Design.png").convert("RGB"))
ORIG = RAST["00_original"][..., :3]
LOGO = Image.open(f"{ROOT}/assets/logo.png").convert("RGBA")
MARK = Image.open(f"{ROOT}/assets/logo-mark.png").convert("RGBA")
SAMPLED = tuple(int(v) for v in ORIG[300, 980])  # the pixel the Magic Eraser click sampled

# clone stroke (image px) for the trail annotation
CLONE_PX = next(n["clone_px"] for n in D["notes"] if "clone_px" in n)
CLONE_R = 11  # Size 22 → radius 11 image px


def trail_points(t):
    """Clone dabs reached by time t (image px), mirrored from the stroke segments."""
    segs = [s for s in SEG if 123 <= s["img"] <= 146]
    pts = []
    for s in segs:
        if t >= s["t0"]:
            pts.append(s)
    n = len(pts)
    return CLONE_PX[:max(1, int(len(CLONE_PX) * n / max(1, len(segs))))]


# ------------------------------------------------------------------ frame
def ui_frame(t):
    s = seg_at(t)
    cam = camera(t)
    fr = warp(shot_img(s["img"]), *cam)
    z = cam[2]
    c = cursor_at(t)
    co = to_out(*c, cam)
    in_canvas = CB[0] <= c[0] <= CB[0] + CB[2] and CB[1] <= c[1] <= CB[1] + CB[3]

    # --- brush footprint ring (annotation: the app shows a plain crosshair)
    if 8.02 <= t < B(16) and in_canvas:
        ring(fr, co, 16 * z, alpha=0.85 if 8.26 <= t < 9.68 else 0.5)
    if (13.35 <= t < 15.05) and in_canvas:
        down = 13.60 <= t < 14.70
        # trail of where the stamp has painted (commits on release, the app shows nothing live)
        if down or t < B(24) + 0.35:
            ta = 0.42 if down else 0.42 * (1 - ease((t - 14.70) / 0.35))
            pts = trail_points(t)
            def draw(img):
                P = np.array([[to_out(*p2c(px, py), cam)] for px, py in pts]) * 16
                cv2.polylines(img, [P.astype(np.int32)], False, BRAND, int(CLONE_R * 0.5 * z * 2), cv2.LINE_AA, 4)
            if t >= 13.60:
                blend_layer(fr, draw, ta)
        ring(fr, co, CLONE_R * 0.5 * z, alpha=0.9 if down else 0.55)
        # sampled area follows the brush at the fixed (0, -40 px) offset
        if t >= 13.60:
            so = to_out(c[0], c[1] - 20, cam)
            ring(fr, so, CLONE_R * 0.5 * z, color=BRAND, alpha=0.9 if down else 0.5, dashed=True)

    # --- ripples
    for (tc, x, y) in CLICKS:
        if tc <= t < tc + 0.42:
            u = (t - tc) / 0.42
            o = to_out(x, y, cam)
            ring(fr, o, (6 + 26 * ease_out(u)) * min(1.6, max(1.0, z / 1.4)), color=BRAND, alpha=0.75 * (1 - u), width=2.2, dark=False)

    # --- Alt keycap during the source click
    if 12.80 <= t < 13.30:
        sp = pill("Alt", 22, "SemiBold", fg=(255, 255, 255), pad=(10, 6), radius=8)
        show(fr, sp, co[0] + 26, co[1] + 22, t, 12.80, 13.30, rise=4, fi=0.1, fo=0.15)

    # --- cursor (crosshair over the canvas for pixel tools, arrow elsewhere)
    cross_tool = (3.35 <= t < B(10)) or (6.95 <= t < B(16)) or (10.38 <= t < B(26)) or (B(27) + 0.43 <= t < B(27) + 0.60)
    if in_canvas and cross_tool:
        crosshair(fr, co, size=10 * min(1.8, max(1.0, z / 1.4)))
    else:
        size = int(24 * min(1.7, max(1.0, (z / 1.4) ** 0.6)))
        spr, hot = arrow_sprite(size)
        paste_rgba(fr, spr, co[0] - hot[0], co[1] - hot[1])
    return fr, cam


def overlays(fr, t, cam):
    # S1 hook
    if t < B(4):
        show(fr, pill("Clippster · Image Editor", 22, "SemiBold", fg=BRAND, bg=(10, 30, 42), border=(20, 70, 95), pad=(12, 7), radius=10), 72, 72, t, 0.10, B(4) - 0.03, fo=0.12)
        show(fr, headline("Clean up a product shot", 64), 72, 120, t, 0.18, B(4) - 0.03, fo=0.12)
        callout(fr, t, 0.70, B(4) - 0.03, p2c(980, 220), "backdrop", cam, dx=70, dy=-46)
        callout(fr, t, 0.90, B(4) - 0.03, p2c(470, 636), "shadow", cam, dx=-70, dy=40)
        callout(fr, t, 1.10, B(4) - 0.03, p2c(626, 401), "lint", cam, dx=74, dy=40)
    # S2 Magic Eraser
    caption(fr, t, 3.40, B(10) - 0.04, "Magic Eraser", "Tolerance 56 · Contiguous")
    box_hl(fr, SH[12].get("slider"), cam, fade_in_out(t, 3.50, 4.10, 0.08, 0.12))
    if B(7) <= t < B(10) - 0.04:
        a = fade_in_out(t, B(7) + 0.04, B(10) - 0.04, 0.2, 0.15)
        x, y = to_out(*cur(14), cam)
        def sw(img):
            cv2.circle(img, (int((x + 46) * 16), int((y - 46) * 16)), 16 * 16, SAMPLED, -1, cv2.LINE_AA, 4)
            cv2.circle(img, (int((x + 46) * 16), int((y - 46) * 16)), 16 * 16, (255, 255, 255), 3, cv2.LINE_AA, 4)
        blend_layer(fr, sw, a)
        sp = pill(f"sampled rgb({SAMPLED[0]},{SAMPLED[1]},{SAMPLED[2]})", 20, "Medium", pad=(10, 6), radius=8)
        paste_rgba(fr, sp, x + 70, y - 46 - sp.size[1] / 2, a)
    explain(fr, t, B(7) + 0.12, B(10) - 0.04, "Similar, connected pixels: gone")
    explain(fr, t, 4.62, B(10) - 0.04, "Shadow is outside tolerance", sub=True)
    # S3 Background Eraser
    caption(fr, t, 6.95, B(16) - 0.04, "Background Eraser", "Size 64 · Hardness 100% · Tolerance 96 · Once · Discontiguous")
    hl = [((7.08, 7.33), SH[25].get("slider")), ((7.33, 7.45), SH[29].get("slider")),
          ((7.45, 7.68), SH[36].get("slider")), ((7.68, 7.86), SH[38].get("select")), ((7.86, 8.05), SH[39].get("select"))]
    for (a0, a1), r in hl:
        box_hl(fr, r, cam, fade_in_out(t, a0, a1, 0.05, 0.08))
    explain(fr, t, 8.20, B(16) - 0.04, "Samples the shadow once")
    explain(fr, t, 8.40, B(16) - 0.04, "Black base: outside tolerance", sub=True)
    # S4 Lasso → Clone Stamp
    caption(fr, t, 10.38, 11.65, "Lasso", "Freehand selection")
    caption(fr, t, 11.65, B(26) - 0.04, "Clone Stamp", "Size 22 · Hardness 70% · applies on release")
    explain(fr, t, 10.55, 12.42, "Lasso keeps the stamp inside")
    explain(fr, t, 12.55, 15.35, "Alt-click a clean source, paint over the lint")
    explain(fr, t, 14.66, B(26) - 0.03, "Lint gone. Edge intact.", sub=True, accent=True)
    # S5 compose
    caption(fr, t, B(26) + 0.08, B(31) - 0.04, "Compose", "Show the backdrop layer · Type: Montserrat Black 120")
    a = fade_in_out(t, B(26) + 0.05, B(31) - 0.04, 0.12, 0.12)
    if a > 0:
        sp = pill("Sped up", 20, "SemiBold", fg=(255, 210, 120), bg=(40, 30, 10), border=(90, 70, 20), pad=(10, 6), radius=8)
        paste_rgba(fr, sp, 64, H - 58 - 44 - 12 - sp.size[1], a)
    # S6 export
    caption(fr, t, B(31) + 0.30, B(34) - 0.04, "Export", "PNG · Save and export")
    box_hl(fr, [742, 498, 142, 24], cam, fade_in_out(t, B(31) + 0.65, B(32) + 0.25, 0.1, 0.1))
    box_hl(fr, SH[174].get("button"), cam, fade_in_out(t, B(32) + 0.25, B(32) + 0.60, 0.1, 0.1))


def checker(h, w, cell=12):
    y, x = np.mgrid[0:h, 0:w]
    c = (((x // cell) + (y // cell)) % 2) * 55 + 200
    return np.dstack([c, c, c]).astype(np.uint8)


@functools.lru_cache(maxsize=4)
def ba_assets():
    sw, sh = 1472, 828
    before = cv2.resize(ORIG, (sw, sh), interpolation=cv2.INTER_AREA)
    after = cv2.resize(EXPORT, (sw, sh), interpolation=cv2.INTER_AREA)
    return before, after, sw, sh


def ba_frame(t):
    fr = np.zeros((H, W, 3), np.uint8); fr[:] = CANVAS_BG
    before, after, sw, sh = ba_assets()
    x0, y0 = (W - sw) // 2, 150
    t0 = B(34)
    pos = 1 - ease((t - (t0 + 0.55)) / 0.80)         # divider: 1 → 0 (before → after)
    split = int(sw * pos)
    img = after.copy()
    img[:, :split] = before[:, :split]
    # gentle fade-in of the card
    a = ease((t - t0) / 0.15)
    fr[y0:y0 + sh, x0:x0 + sw] = (img * a + fr[y0:y0 + sh, x0:x0 + sw] * (1 - a)).astype(np.uint8)
    if 0 < split < sw:
        cv2.line(fr, (x0 + split, y0), (x0 + split, y0 + sh), (255, 255, 255), 3, cv2.LINE_AA)
        cv2.circle(fr, (x0 + split, y0 + sh // 2), 18, (255, 255, 255), -1, cv2.LINE_AA)
        cv2.circle(fr, (x0 + split, y0 + sh // 2), 18, BRAND, 3, cv2.LINE_AA)
    show(fr, pill("Before", 26, "SemiBold", pad=(14, 8), radius=10), x0 + 18, y0 + 18, t, t0 + 0.04, t0 + 0.90, fi=0.10)
    lab = pill("After · exported PNG", 26, "SemiBold", fg=(255, 255, 255), pad=(14, 8), radius=10)
    show(fr, lab, x0 + sw - 18 - lab.size[0], y0 + 18, t, t0 + 0.70, B(37) - 0.02, fi=0.15, fo=0.08)
    show(fr, headline("Three tools. One export.", 40, "SemiBold"), x0, 72, t, t0 + 0.04, B(37) - 0.02, fi=0.12, fo=0.08)
    return fr


def _end_bg():
    y, x = np.mgrid[0:H, 0:W].astype(np.float32)
    d = np.sqrt(((x - W / 2) / 900) ** 2 + ((y - 470) / 520) ** 2)
    g = np.clip(1 - d, 0, 1) ** 2
    img = np.array(CANVAS_BG, np.float32)[None, None, :] + g[..., None] * np.array([30, 92, 125], np.float32) * 0.55
    img += np.random.default_rng(5).normal(0, 0.8, img.shape[:2])[..., None]  # dither against banding
    return np.clip(img, 0, 255).astype(np.uint8)


END_BG = _end_bg()


def end_frame(t):
    t0 = B(37)
    # backdrop: app canvas colour with a soft brand glow
    fr = END_BG.copy()
    a = ease((t - t0) / 0.18)
    lw = 560
    logo = LOGO.resize((lw, int(LOGO.size[1] * lw / LOGO.size[0])), Image.LANCZOS)
    paste_rgba(fr, logo, (W - lw) / 2, 330 + (1 - a) * 12, a)
    sub = headline("Image Editor", 54, "SemiBold", color=(232, 236, 242))
    show(fr, sub, W / 2, 520, t, t0, DUR + 1, anchor="tc", fo=0, fi=0.08)
    tools = pill("Magic Eraser  ·  Background Eraser  ·  Clone Stamp", 28, "Medium", fg=(205, 210, 220), bg=(14, 16, 22), border=(48, 54, 66), pad=(20, 12), radius=14)
    show(fr, tools, W / 2, 620, t, t0, DUR + 1, anchor="tc", fo=0, fi=0.08)
    return fr


def render(t):
    if t < UI_END:
        fr, cam = ui_frame(t)
        overlays(fr, t, cam)
        return fr
    if t < B(37):
        return ba_frame(t)
    return end_frame(t)


if __name__ == "__main__":
    if sys.argv[1] == "still":
        t = float(sys.argv[2])
        Image.fromarray(render(t)).save(sys.argv[3])
    elif sys.argv[1] == "frames":
        start = int(sys.argv[2]) if len(sys.argv) > 2 else 0
        end = int(sys.argv[3]) if len(sys.argv) > 3 else int(DUR * FPS)
        out = sys.stdout.buffer
        poster_t = float(os.environ.get("POSTER_T", "-1"))
        for n in range(start, end):
            t = poster_t if (n == 0 and poster_t >= 0) else n / FPS   # frame 0 = poster (replaced, not added)
            out.write(np.ascontiguousarray(render(t)).tobytes())
