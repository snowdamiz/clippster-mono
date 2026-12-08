"""Generate the FIXTURE stream clip used throughout the film.

Everything here is invented for the demo: the channel ("nova_plays"), the game
(an abstract top-down arena), the streamer (an illustrated avatar) and the
transcript. Nothing comes from a real stream or a real Clippster run.

Outputs (in work/media):
  source_16x9.mp4  - stands in for the auto-clip file that extract_livestream_clip
                     would write (24 s, 1280x720, the stream's own framing)
  build_9x16.mp4   - stands in for the 9:16 build: facecam region on top, gameplay
                     region below, subtitles burned in using Clippster's default
                     SubtitleSettings (Montserrat 800, white, 4px black outline,
                     karaoke highlight #FFFF00). Rendered here with PIL+ffmpeg,
                     NOT by the app's build_clip_from_segments command.
  *_thumb.jpg, avatar.png
"""
import math, os, subprocess, sys
from PIL import Image, ImageDraw, ImageFont, ImageFilter

OUT = sys.argv[1]
FONTS = sys.argv[2]  # client/public/fonts
FPS = 30
DUR = 24.0
N = int(DUR * FPS)
W, H = 1280, 720

MONT_XB = os.path.join(FONTS, 'Montserrat-ExtraBold.ttf')
MONT_B = os.path.join(FONTS, 'Montserrat-Bold.ttf')
MONO = '/usr/share/fonts/truetype/dejavu/DejaVuSansMono-Bold.ttf'

# Facecam + gameplay regions in the 16:9 source (normalized) -- these same
# numbers are shown in the Manual framing editor scene.
FACECAM = (0.025, 0.04, 0.27, 0.27)   # x, y, w, h  (16:9 box)
GAMEPLAY = (0.30, 0.0, 0.5625 * 0.82, 0.82)  # used for the lower panel

KILLS = [7.0, 10.6, 14.3]
ENEMIES = [(860, 220), (980, 470), (640, 560)]
PLAYER = (560, 330)

# Fictional transcript (word, start, end)
WORDS = [
    ("okay", 0.3, 0.6), ("two", 0.7, 0.95), ("HP,", 0.95, 1.4), ("three", 1.6, 1.9), ("of", 1.9, 2.05), ("them", 2.05, 2.5),
    ("chat", 3.0, 3.3), ("says", 3.3, 3.6), ("I'm", 3.6, 3.8), ("done", 3.8, 4.4),
    ("watch", 5.0, 5.4), ("this", 5.4, 6.0),
    ("ONE", 7.0, 7.7), ("okay", 8.3, 8.6), ("okay", 8.6, 9.0), ("okay", 9.0, 9.4),
    ("TWO", 10.6, 11.4), ("he's", 12.2, 12.4), ("behind", 12.4, 12.8), ("the", 12.8, 12.9), ("wall", 12.9, 13.4),
    ("THREE", 14.3, 15.0), ("NO", 15.4, 15.8), ("WAY", 15.8, 16.5),
    ("TWO", 17.4, 17.8), ("HP", 17.8, 18.3), ("ONE", 18.6, 18.9), ("V", 18.9, 19.1), ("THREE", 19.1, 19.7),
    ("chat", 20.5, 20.8), ("clip", 20.8, 21.1), ("that", 21.1, 21.6),
    ("LET'S", 22.2, 22.6), ("GOOO", 22.6, 23.6),
]

def phrases(words, maxw=3):
    out, cur = [], []
    for w in words:
        if cur and (len(cur) >= maxw or w[1] - cur[-1][2] > 0.45):
            out.append(cur); cur = []
        cur.append(w)
    if cur: out.append(cur)
    return out

PHRASES = phrases(WORDS)

def ease(x):
    x = max(0, min(1, x)); return x * x * (3 - 2 * x)

def draw_avatar(img, box, t, hype):
    """Original illustrated streamer: round head, headset, hoodie."""
    x, y, w, h = box
    d = ImageDraw.Draw(img)
    # room background
    d.rectangle([x, y, x + w, y + h], fill=(28, 22, 48))
    for i in range(6):  # LED strip glow
        c = (120 + 20 * i, 60, 200 - 15 * i)
        d.rectangle([x, y + int(h * 0.12) + i, x + w, y + int(h * 0.12) + i + 1], fill=c)
    d.rectangle([x + int(w * 0.72), y + int(h * 0.3), x + int(w * 0.95), y + int(h * 0.75)], fill=(40, 34, 70))  # shelf
    cx = x + w * 0.45 + math.sin(t * 1.7) * w * 0.01 + hype * math.sin(t * 22) * w * 0.012
    cy = y + h * 0.52 - hype * h * 0.03
    r = h * 0.26
    # hoodie
    d.ellipse([cx - r * 1.9, cy + r * 0.75, cx + r * 1.9, cy + r * 3.6], fill=(56, 189, 248))
    d.polygon([(cx - r * 0.5, cy + r * 0.9), (cx, cy + r * 1.6), (cx + r * 0.5, cy + r * 0.9)], fill=(14, 116, 160))
    # head
    d.ellipse([cx - r, cy - r, cx + r, cy + r], fill=(246, 200, 160))
    d.pieslice([cx - r * 1.05, cy - r * 1.15, cx + r * 1.05, cy + r * 0.5], 180, 360, fill=(40, 30, 30))  # hair
    # headset
    d.arc([cx - r * 1.12, cy - r * 1.2, cx + r * 1.12, cy + r * 0.9], 190, 350, fill=(20, 20, 24), width=max(3, int(r * 0.14)))
    d.rounded_rectangle([cx - r * 1.22, cy - r * 0.25, cx - r * 0.92, cy + r * 0.35], radius=4, fill=(20, 20, 24))
    d.rounded_rectangle([cx + r * 0.92, cy - r * 0.25, cx + r * 1.22, cy + r * 0.35], radius=4, fill=(20, 20, 24))
    d.line([cx - r * 1.05, cy + r * 0.25, cx - r * 0.35, cy + r * 0.7], fill=(20, 20, 24), width=3)
    # eyes
    ew = r * (0.13 + 0.07 * hype)
    for sx in (-0.38, 0.38):
        ex = cx + sx * r
        d.ellipse([ex - ew, cy - r * 0.12 - ew, ex + ew, cy - r * 0.12 + ew], fill=(255, 255, 255))
        d.ellipse([ex - ew * 0.5, cy - r * 0.12 - ew * 0.5, ex + ew * 0.5, cy - r * 0.12 + ew * 0.5], fill=(20, 20, 30))
    # mouth: opens on words + hype
    talk = 0
    for (_, s, e) in WORDS:
        if s <= t <= e:
            talk = 0.4 + 0.6 * abs(math.sin((t - s) * 14))
    mo = r * (0.06 + 0.22 * max(talk * 0.7, hype))
    d.ellipse([cx - r * 0.28, cy + r * 0.38 - mo * 0.3, cx + r * 0.28, cy + r * 0.38 + mo], fill=(110, 30, 40))

def hype_at(t):
    h = 0
    for k in KILLS:
        if t >= k: h = max(h, math.exp(-(t - k) * 1.6))
    if t >= 15.4: h = max(h, 0.85 * math.exp(-(t - 15.4) * 0.5))
    if t >= 22.2: h = max(h, 1.0)
    return min(1, h)

def frame_source(t):
    img = Image.new('RGB', (W, H), (16, 20, 28))
    d = ImageDraw.Draw(img)
    # arena floor grid
    for gx in range(0, W, 64):
        d.line([gx, 0, gx, H], fill=(24, 30, 42))
    for gy in range(0, H, 64):
        d.line([0, gy, W, gy], fill=(24, 30, 42))
    # walls / cover
    for (a, b, c, e) in [(700, 120, 740, 330), (760, 400, 900, 430), (420, 470, 560, 500), (980, 300, 1010, 380), (300, 180, 330, 300)]:
        d.rectangle([a, b, c, e], fill=(52, 62, 82), outline=(80, 92, 118))
    # zone ring
    d.ellipse([200, -120, 1180, 860], outline=(167, 139, 250), width=3)
    px, py = PLAYER
    px += math.sin(t * 0.9) * 30
    py += math.cos(t * 0.7) * 20
    alive = []
    for i, (ex, ey) in enumerate(ENEMIES):
        k = KILLS[i]
        exx = ex + math.sin(t * 1.3 + i) * 25
        eyy = ey + math.cos(t * 1.1 + i * 2) * 18
        if t < k:
            alive.append((exx, eyy))
            # incoming fire towards player
            if int(t * 6 + i) % 5 == 0 and t < 15:
                d.line([exx, eyy, px + 8, py + 4], fill=(248, 113, 113), width=2)
            d.polygon([(exx, eyy - 16), (exx + 14, eyy), (exx, eyy + 16), (exx - 14, eyy)], fill=(239, 68, 68))
        elif t < k + 0.6:
            f = (t - k) / 0.6
            d.line([px, py, exx, eyy], fill=(254, 240, 138), width=4)
            rr = 10 + 40 * f
            d.ellipse([exx - rr, eyy - rr, exx + rr, eyy + rr], outline=(254, 240, 138), width=4)
    ang = t * 0.8
    d.polygon([(px + 18 * math.cos(ang), py + 18 * math.sin(ang)),
               (px + 14 * math.cos(ang + 2.4), py + 14 * math.sin(ang + 2.4)),
               (px + 14 * math.cos(ang - 2.4), py + 14 * math.sin(ang - 2.4))], fill=(56, 189, 248))
    d.ellipse([px - 26, py - 26, px + 26, py + 26], outline=(56, 189, 248), width=2)
    f_hud = ImageFont.truetype(MONT_XB, 30)
    f_small = ImageFont.truetype(MONT_B, 18)
    # HUD: HP
    d.rounded_rectangle([700, H - 70, 900, H - 30], radius=8, fill=(10, 12, 16))
    d.rounded_rectangle([708, H - 62, 734, H - 38], radius=4, fill=(239, 68, 68))
    d.text((750, H - 68), "HP 2", font=f_hud, fill=(248, 113, 113))
    left = len(alive)
    d.text((690, 18), f"1 v {left}", font=f_hud, fill=(238, 240, 244))
    d.text((800, 26), "ALIVE", font=f_small, fill=(149, 157, 171))
    # kill feed
    fy = 70
    for i, k in enumerate(KILLS):
        if t >= k and t < k + 7:
            d.rounded_rectangle([760, fy, 1050, fy + 30], radius=6, fill=(10, 12, 16))
            d.text((770, fy + 5), f"nova_plays  x  rival_{i + 1}", font=f_small, fill=(238, 240, 244))
            fy += 36
    if t >= 18.6:
        a = ease((t - 18.6) / 0.5)
        f_big = ImageFont.truetype(MONT_XB, int(64 + 8 * a))
        txt = "VICTORY"
        tw = d.textlength(txt, font=f_big)
        d.text((W / 2 - tw / 2, H * 0.40), txt, font=f_big, fill=(int(254 * a), int(240 * a), int(138 * a)))
    # facecam (part of the stream's own layout)
    fx, fy_, fw, fh = [int(v) for v in (FACECAM[0] * W, FACECAM[1] * H, FACECAM[2] * W, FACECAM[3] * H)]
    face = Image.new('RGB', (fw, fh))
    draw_avatar(face, (0, 0, fw, fh), t, hype_at(t))
    img.paste(face, (fx, fy_))
    d.rectangle([fx - 2, fy_ - 2, fx + fw + 1, fy_ + fh + 1], outline=(56, 189, 248), width=3)
    return img

def render_caption(img, t, y_center, size):
    d = ImageDraw.Draw(img)
    cur = None
    for ph in PHRASES:
        if ph[0][1] - 0.05 <= t <= ph[-1][2] + 0.25:
            cur = ph
    if not cur:
        return
    font = ImageFont.truetype(MONT_XB, size)
    words = [w[0] for w in cur]
    space = size * 0.35
    widths = [d.textlength(w, font=font) for w in words]
    total = sum(widths) + space * (len(words) - 1)
    x = img.width / 2 - total / 2
    for (w, s, e), txt, ww in zip(cur, words, widths):
        active = s <= t <= e + 0.05
        col = (255, 255, 0) if active else (255, 255, 255)
        d.text((x, y_center - size * 0.6), txt, font=font, fill=col, stroke_width=max(6, size // 8), stroke_fill=(0, 0, 0))
        x += ww + space

def frame_vertical(src, t):
    V = Image.new('RGB', (1080, 1920), (0, 0, 0))
    # top: facecam region -> 1080x608
    fx, fy, fw, fh = FACECAM
    top = src.crop((int(fx * W), int(fy * H), int((fx + fw) * W), int((fy + fh) * H))).resize((1080, 608), Image.LANCZOS)
    V.paste(top, (0, 0))
    # bottom: gameplay region (portrait crop) -> 1080x1312
    gh = H; gw = gh * 1080 / 1312; gy0 = 0
    gx0 = 470
    bot = src.crop((int(gx0), int(gy0), int(gx0 + gw), int(gy0 + gh))).resize((1080, 1312), Image.LANCZOS)
    V.paste(bot, (0, 608))
    d = ImageDraw.Draw(V)
    d.rectangle([0, 604, 1080, 612], fill=(0, 0, 0))
    render_caption(V, t, int(1920 * 0.58), 64)
    return V

def main():
    os.makedirs(OUT, exist_ok=True)
    src_cmd = ['ffmpeg', '-y', '-loglevel', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{W}x{H}', '-r', str(FPS), '-i', '-',
               '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '18', '-pix_fmt', 'yuv420p', os.path.join(OUT, 'source_16x9.mp4')]
    v_cmd = ['ffmpeg', '-y', '-loglevel', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', '1080x1920', '-r', str(FPS), '-i', '-',
             '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '18', '-pix_fmt', 'yuv420p', os.path.join(OUT, 'build_9x16.mp4')]
    ps = subprocess.Popen(src_cmd, stdin=subprocess.PIPE)
    pv = subprocess.Popen(v_cmd, stdin=subprocess.PIPE)
    for i in range(N):
        t = i / FPS
        s = frame_source(t)
        ps.stdin.write(s.tobytes())
        v = frame_vertical(s, t)
        pv.stdin.write(v.tobytes())
        if i == int(14.5 * FPS):
            s.save(os.path.join(OUT, 'source_thumb.jpg'), quality=90)
            v.save(os.path.join(OUT, 'build_thumb.jpg'), quality=90)
        if i == 0:
            s.save(os.path.join(OUT, 'source_first.jpg'), quality=90)
    ps.stdin.close(); pv.stdin.close(); ps.wait(); pv.wait()
    # channel avatar
    av = Image.new('RGB', (256, 256))
    draw_avatar(av, (0, 0, 256, 256), 0.0, 0.2)
    mask = Image.new('L', (256, 256), 0); ImageDraw.Draw(mask).ellipse([0, 0, 255, 255], fill=255)
    out = Image.new('RGBA', (256, 256)); out.paste(av, (0, 0), mask)
    out.save(os.path.join(OUT, 'avatar.png'))

if __name__ == '__main__':
    main()
