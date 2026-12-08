"""Fictional 16:9 'finished video' for the demo: Lantern Street, Ep. 4.

An illustrated night-market vlog shot with a static camera. The host (Juno)
stands right of centre, so the vertical and square crops have to be moved
onto her. Nothing here is real footage. Output: PNG frames -> master.mp4 and
master.webm (the harness's open-source Chromium can't decode H.264).
"""
import math, os, random, subprocess, sys
from PIL import Image, ImageDraw, ImageFilter, ImageFont

W, H, FPS, SECONDS = 1920, 1080, 30, 12.0
OUT = sys.argv[1]
FR = os.path.join(OUT, 'master_frames')
os.makedirs(FR, exist_ok=True)
rng = random.Random(4)
HOST_X, HOST_FEET = 1267, 1000  # host centre line and feet


def font(size, bold=True):
    for p in ['/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf' if bold else '/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf']:
        if os.path.exists(p):
            return ImageFont.truetype(p, size)
    return ImageFont.load_default()


def lerp(a, b, t):
    return a + (b - a) * t


def ease(t):
    t = max(0.0, min(1.0, t))
    return t * t * (3 - 2 * t)


# ── static background ──────────────────────────────────────────────────────
def background():
    im = Image.new('RGB', (W, H))
    d = ImageDraw.Draw(im)
    for y in range(H):
        t = y / H
        c = (int(lerp(12, 34, t)), int(lerp(14, 22, t)), int(lerp(40, 58, t)))
        d.line([(0, y), (W, y)], fill=c)
    # distant buildings
    x = 0
    while x < W:
        bw = rng.randint(120, 260); bh = rng.randint(260, 520)
        d.rectangle([x, 640 - bh, x + bw, 700], fill=(22, 24, 52))
        for wy in range(640 - bh + 30, 660, 46):
            for wx in range(x + 18, x + bw - 20, 38):
                if rng.random() < 0.35:
                    d.rectangle([wx, wy, wx + 14, wy + 20], fill=(255, 196, 120) if rng.random() < .7 else (120, 190, 255))
        x += bw + rng.randint(6, 30)
    # street
    d.rectangle([0, 700, W, H], fill=(18, 16, 30))
    for i in range(14):
        y = 720 + i * 26
        d.line([(0, y), (W, y + 8)], fill=(24, 22, 40), width=2)
    # stalls on the left (context the vertical crop leaves out)
    stalls = [(40, 'DUMPLINGS', (46, 196, 182)), (390, 'NOODLES', (255, 120, 90)), (740, 'TEA', (250, 200, 80))]
    for sx, name, col in stalls:
        d.rectangle([sx, 470, sx + 300, 760], fill=(42, 30, 40))
        for k in range(6):
            c = col if k % 2 == 0 else (245, 236, 220)
            d.polygon([(sx - 20 + k * 57, 420), (sx + 37 + k * 57, 420), (sx + 37 + k * 57, 480), (sx - 20 + k * 57, 480)], fill=c)
        d.rectangle([sx + 20, 600, sx + 280, 640], fill=(70, 50, 60))
        d.text((sx + 150, 530), name, font=font(34), fill=(255, 230, 190), anchor='mm')
    # sign on the right, behind the host's shoulder
    d.rounded_rectangle([1520, 300, 1860, 400], 16, fill=(40, 18, 46), outline=(255, 120, 160), width=4)
    d.text((1690, 350), 'LANTERN ST.', font=font(40), fill=(255, 170, 200), anchor='mm')
    d.rectangle([1600, 400, 1620, 720], fill=(40, 30, 50))
    d.rectangle([1770, 400, 1790, 720], fill=(40, 30, 50))
    return im


BG = background()
LANTERNS = [(x, 150 + 40 * math.sin(x / 210.0), rng.random() * 6) for x in range(80, W, 160)]
BOKEH = [(rng.randint(0, W), rng.randint(60, 640), rng.randint(6, 22), rng.random() * 6) for _ in range(70)]
CROWD = [(rng.randint(-200, 980), rng.randint(0, 1), rng.uniform(18, 40), rng.choice([(60, 52, 90), (52, 46, 80), (70, 60, 100)])) for _ in range(9)]


def glow_layer(t):
    g = Image.new('RGB', (W, H), (0, 0, 0))
    d = ImageDraw.Draw(g)
    for bx, by, r, ph in BOKEH:
        a = 0.5 + 0.5 * math.sin(t * 1.7 + ph)
        c = (int(255 * a * .5), int(170 * a * .5), int(90 * a * .5))
        d.ellipse([bx - r, by - r, bx + r, by + r], fill=c)
    for lx, ly, ph in LANTERNS:
        sway = 10 * math.sin(t * 1.4 + ph)
        d.ellipse([lx + sway - 60, ly - 60, lx + sway + 60, ly + 60], fill=(120, 50, 10))
    return g.filter(ImageFilter.GaussianBlur(26))


def draw_lanterns(d, t):
    pts = []
    for lx, ly, ph in LANTERNS:
        sway = 10 * math.sin(t * 1.4 + ph)
        pts.append((lx + sway, ly - 34))
    d.line([(0, 110)] + pts + [(W, 110)], fill=(30, 26, 40), width=3)
    for (lx, ly, ph), (px, py) in zip(LANTERNS, pts):
        cx = px
        d.line([(cx, py), (cx, ly - 26)], fill=(30, 26, 40), width=2)
        d.ellipse([cx - 26, ly - 26, cx + 26, ly + 30], fill=(255, 92, 70))
        d.ellipse([cx - 14, ly - 18, cx + 10, ly + 18], fill=(255, 150, 90))
        d.rectangle([cx - 12, ly - 30, cx + 12, ly - 24], fill=(60, 30, 30))
        d.rectangle([cx - 12, ly + 28, cx + 12, ly + 34], fill=(60, 30, 30))


def draw_crowd(d, t):
    for x0, lane, spd, col in CROWD:
        x = (x0 + spd * t) % 1180 - 160
        y = 760 + lane * 40
        bob = 4 * math.sin(t * 6 + x0)
        d.ellipse([x - 26, y - 230 + bob, x + 26, y - 178 + bob], fill=col)
        d.rounded_rectangle([x - 44, y - 176 + bob, x + 44, y], 30, fill=col)


def draw_host(im, t):
    d = ImageDraw.Draw(im)
    cx = HOST_X + 6 * math.sin(t * 1.1)
    bob = 5 * math.sin(t * 2.2)
    raise_t = ease((t - 5.4) / 1.4) * (1 - ease((t - 9.6) / 1.2))  # skewer up 5.4-6.8s, down after 9.6s
    happy = 6.6 < t < 9.2
    feet = HOST_FEET
    # shadow
    d.ellipse([cx - 170, feet - 24, cx + 170, feet + 24], fill=(10, 8, 20))
    # legs
    d.rounded_rectangle([cx - 82, feet - 250, cx - 18, feet], 26, fill=(36, 40, 70))
    d.rounded_rectangle([cx + 18, feet - 250, cx + 82, feet], 26, fill=(36, 40, 70))
    # hoodie body
    top = feet - 560 + bob
    d.rounded_rectangle([cx - 150, top, cx + 150, feet - 220], 70, fill=(255, 107, 107))
    d.rounded_rectangle([cx - 40, top + 40, cx + 40, top + 200], 20, fill=(235, 88, 92))
    d.text((cx, top + 230), 'J', font=font(70), fill=(255, 236, 220), anchor='mm')
    # left arm (down)
    d.line([(cx - 130, top + 70), (cx - 190, top + 260), (cx - 170, top + 380)], fill=(255, 107, 107), width=60, joint='curve')
    d.ellipse([cx - 200, top + 360, cx - 140, top + 420], fill=(240, 196, 160))
    # right arm: raises the skewer
    sh = (cx + 130, top + 70)
    hand = (lerp(cx + 210, cx + 175, raise_t), lerp(top + 330, top - 70, raise_t))
    elbow = (lerp(cx + 230, cx + 250, raise_t), lerp(top + 220, top + 60, raise_t))
    d.line([sh, elbow, hand], fill=(255, 107, 107), width=60, joint='curve')
    # skewer with dumplings
    sx, sy = hand
    d.line([(sx, sy + 10), (sx + 10, sy - 230)], fill=(210, 170, 120), width=8)
    for k, yy in enumerate([sy - 70, sy - 135, sy - 200]):
        xx = sx + 3 + (sy - yy) * 0.04
        d.ellipse([xx - 38, yy - 30, xx + 38, yy + 30], fill=(250, 238, 214))
        d.arc([xx - 30, yy - 22, xx + 30, yy + 22], 200, 340, fill=(220, 196, 160), width=4)
    d.ellipse([sx - 30, sy - 26, sx + 30, sy + 30], fill=(240, 196, 160))
    # head
    hy = top - 150
    d.ellipse([cx - 110, hy - 10, cx + 110, hy + 220], fill=(240, 196, 160))
    d.chord([cx - 122, hy - 26, cx + 122, hy + 190], 180, 360, fill=(40, 28, 48))
    d.rectangle([cx - 122, hy + 70, cx - 92, hy + 190], fill=(40, 28, 48))
    d.rectangle([cx + 92, hy + 70, cx + 122, hy + 190], fill=(40, 28, 48))
    blink = (t % 3.1) < 0.12
    ey = hy + 120
    for ex in (cx - 42, cx + 42):
        if happy:
            d.arc([ex - 20, ey - 14, ex + 20, ey + 16], 200, 340, fill=(30, 20, 30), width=6)
        elif blink:
            d.line([(ex - 16, ey), (ex + 16, ey)], fill=(30, 20, 30), width=5)
        else:
            d.ellipse([ex - 11, ey - 15, ex + 11, ey + 15], fill=(30, 20, 30))
    d.ellipse([cx - 82, ey + 30, cx - 52, ey + 50], fill=(255, 150, 140))
    d.ellipse([cx + 52, ey + 30, cx + 82, ey + 50], fill=(255, 150, 140))
    if happy:
        d.chord([cx - 34, ey + 30, cx + 34, ey + 86], 0, 180, fill=(140, 40, 60))
    else:
        d.arc([cx - 26, ey + 34, cx + 26, ey + 70], 20, 160, fill=(120, 40, 60), width=6)
    return (sx, sy - 230)


def steam(img, t, tip):
    layer = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(layer)
    tx, ty = tip
    burst = ease((t - 6.6) / 0.5) * (1 - ease((t - 8.6) / 0.8))
    for k in range(10):
        age = ((t * 0.6 + k / 10) % 1.0)
        x = tx + 26 * math.sin(age * 6 + k) + (k - 5) * 6
        y = ty + 80 - age * (200 + 120 * burst)
        r = 14 + age * (30 + 30 * burst)
        a = int(110 * (1 - age) * (0.5 + burst))
        d.ellipse([x - r, y - r, x + r, y + r], fill=(255, 255, 255, a))
    if burst > 0.01:
        for k in range(8):
            ang = k / 8 * math.tau + 0.3
            rr = 90 + 70 * burst
            x = tx + math.cos(ang) * rr; y = ty + 20 + math.sin(ang) * rr * 0.8
            s = 10 * burst
            d.polygon([(x, y - s * 2), (x + s * .6, y), (x, y + s * 2), (x - s * .6, y)], fill=(255, 214, 120, int(230 * burst)))
    layer = layer.filter(ImageFilter.GaussianBlur(3))
    img.paste(layer, (0, 0), layer)


N = int(SECONDS * FPS)
for i in range(N):
    t = i / FPS
    im = BG.copy()
    im = Image.fromarray(__import__('numpy').minimum(255, __import__('numpy').asarray(im, dtype='int16') + __import__('numpy').asarray(glow_layer(t), dtype='int16')).astype('uint8'))
    d = ImageDraw.Draw(im)
    draw_lanterns(d, t)
    draw_crowd(d, t)
    tip = draw_host(im, t)
    steam(im, t, tip)
    im.save(os.path.join(FR, f'{i:04d}.png'), compress_level=1)
    if i % 60 == 0:
        print('frame', i, flush=True)

subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-framerate', str(FPS), '-i', os.path.join(FR, '%04d.png'),
                '-c:v', 'libx264', '-preset', 'medium', '-crf', '14', '-pix_fmt', 'yuv420p', '-movflags', '+faststart',
                os.path.join(OUT, 'lantern-street-ep4.mp4')], check=True)
subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', os.path.join(OUT, 'lantern-street-ep4.mp4'),
                '-c:v', 'libvpx-vp9', '-b:v', '0', '-crf', '30', '-row-mt', '1', '-deadline', 'realtime', '-cpu-used', '8',
                os.path.join(OUT, 'lantern-street-ep4.webm')], check=True)
print('done')
