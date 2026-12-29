"""Fictional source media for the Studio recording film (all invented, no real people).

  media/voice.wav        - mic fixture: formant-synthesised speech-like babble (fed to
                           Chrome via --use-file-for-fake-audio-capture)
  media/presenter.mjpeg  - camera fixture: illustrated presenter, mouth driven by voice.wav
                           (fed via --use-file-for-fake-video-capture)
  media/slides.webm      - screen-share fixture: 3-slide deck + quiet pad audio
  media/creator-frame.png- the creator's overlay template (transparent PNG, 1920x1080)
  media/voice_env.json   - per-frame voice level (used for the film's level callout)
Usage: gen_media.py WORKDIR
"""
import json, math, os, subprocess, sys
import numpy as np
from scipy.signal import lfilter
from PIL import Image, ImageDraw, ImageFilter, ImageFont

WORK = sys.argv[1]
MED = os.path.join(WORK, 'media')
os.makedirs(MED, exist_ok=True)
SR = 48000
LOOP = 24.0
rng = np.random.default_rng(7)

# ───────────────────────── voice ─────────────────────────
PHRASES = [(0.6, 3.8), (4.4, 8.6), (9.3, 12.8), (13.5, 17.9), (18.6, 22.4)]
VOWELS = {'a': (730, 1090, 2440), 'e': (530, 1840, 2480), 'i': (390, 1990, 2550),
          'o': (570, 840, 2410), 'u': (440, 1020, 2240), 'ae': (660, 1720, 2410)}


def bp(f, bw):
    r = math.exp(-math.pi * bw / SR)
    th = 2 * math.pi * f / SR
    return [1 - r], [1, -2 * r * math.cos(th), r * r]


n = int(LOOP * SR)
voice = np.zeros(n)
t = np.arange(n) / SR
for (a, b) in PHRASES:
    s = a
    while s < b - 0.12:
        dur = rng.uniform(0.14, 0.27)
        i0, i1 = int(s * SR), int(min(b, s + dur) * SR)
        tt = t[i0:i1] - s
        # pitch: declination across phrase + per-syllable wiggle
        prog = (s - a) / (b - a)
        f0 = 205 - 45 * prog + 12 * math.sin(s * 7.1) + 8 * np.sin(2 * np.pi * 3 * tt)
        ph = np.cumsum(f0 / SR)
        src = (ph % 1.0) * 2 - 1  # sawtooth glottal-ish
        src = lfilter([1], [1, -0.96], src) * 0.08
        fm = VOWELS[rng.choice(list(VOWELS))]
        seg = np.zeros_like(src)
        for k, (f, g) in enumerate(zip(fm, (1.0, 0.55, 0.25))):
            bb, aa = bp(f * rng.uniform(0.95, 1.05), 80 + 40 * k)
            seg += g * lfilter(bb, aa, src)
        L = len(seg)
        env = np.minimum(1, tt / 0.025) * np.minimum(1, (L / SR - tt) / 0.06)
        env *= 0.75 + 0.25 * math.sin(s * 3.3)
        seg *= env
        # consonant burst at onset
        if rng.random() < 0.6:
            nb = int(0.035 * SR)
            noise = rng.standard_normal(nb)
            bb, aa = bp(rng.uniform(2500, 5500), 2000)
            burst = lfilter(bb, aa, noise) * np.linspace(1, 0, nb) * 0.25
            seg[:nb] += burst[:min(nb, L)]
        voice[i0:i0 + L] += seg
        s += dur + rng.uniform(0.0, 0.05)
# small room
ir = np.zeros(int(0.25 * SR)); ir[0] = 1
for d, g in ((0.017, .25), (0.031, .18), (0.053, .12), (0.089, .07), (0.13, .04)):
    ir[int(d * SR)] += g
voice = np.convolve(voice, ir)[:n]
voice = lfilter(*bp(1, 1), voice) * 0 + voice  # keep
voice /= np.max(np.abs(voice)) + 1e-9
voice *= 10 ** (-3 / 20)
import wave
with wave.open(os.path.join(MED, 'voice.wav'), 'wb') as w:
    w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR)
    w.writeframes((voice * 32767).astype('<i2').tobytes())

# per-frame envelope (30 fps)
FPS = 30
nf = int(LOOP * FPS)
env = np.array([np.sqrt(np.mean(voice[int(i / FPS * SR):int((i + 1) / FPS * SR)] ** 2)) for i in range(nf)])
env = env / (env.max() + 1e-9)
sm = np.copy(env)
for i in range(1, nf):
    sm[i] = max(env[i], sm[i - 1] * 0.72)
json.dump({'fps': FPS, 'loop': LOOP, 'env': [round(float(x), 4) for x in sm]},
          open(os.path.join(MED, 'voice_env.json'), 'w'))

# ───────────────────────── presenter (camera) ─────────────────────────
CW, CH = 1280, 720


def bg_plate():
    im = Image.new('RGB', (CW, CH))
    px = np.zeros((CH, CW, 3), np.float32)
    y = np.linspace(0, 1, CH)[:, None]
    x = np.linspace(0, 1, CW)[None, :]
    top = np.array([62, 58, 72]); bot = np.array([34, 33, 44])
    px[:] = (top * (1 - y[..., None]) + bot * y[..., None])
    glow = np.exp(-(((x - 0.18) / 0.22) ** 2 + ((y - 0.25) / 0.3) ** 2))[..., None]
    px += glow * np.array([120, 84, 46]) * 0.55
    im = Image.fromarray(np.clip(px, 0, 255).astype(np.uint8))
    d = ImageDraw.Draw(im)
    # shelf + objects (right side), soft focus
    d.rectangle([860, 250, 1280, 262], fill=(92, 70, 56))
    for i, (bx, h, c) in enumerate([(890, 70, (176, 96, 78)), (918, 86, (88, 122, 140)), (944, 62, (214, 182, 120)),
                                    (968, 78, (120, 92, 150))]):
        d.rectangle([bx, 250 - h, bx + 22, 250], fill=c)
    d.ellipse([1060, 170, 1140, 250], fill=(70, 120, 84))
    d.ellipse([1090, 140, 1170, 230], fill=(84, 140, 96))
    d.rectangle([1085, 215, 1145, 250], fill=(196, 120, 86))
    # frame on wall (left)
    d.rectangle([110, 120, 290, 250], fill=(48, 46, 58), outline=(140, 116, 90), width=6)
    d.polygon([(130, 230), (190, 160), (240, 215), (270, 190), (270, 230)], fill=(96, 120, 150))
    # neon-ish light strip
    d.rounded_rectangle([880, 330, 1200, 342], 6, fill=(255, 150, 120))
    im = im.filter(ImageFilter.GaussianBlur(7))
    glowstrip = Image.new('RGB', (CW, CH)); gd = ImageDraw.Draw(glowstrip)
    gd.rounded_rectangle([860, 315, 1220, 357], 20, fill=(120, 60, 50))
    im = Image.blend(im, Image.composite(glowstrip, im, glowstrip.convert('L').point(lambda v: 255 if v else 0)).filter(ImageFilter.GaussianBlur(25)), 0.35)
    return im


BG = bg_plate()
SKIN = (205, 150, 116); SKIN_D = (178, 124, 94)
HAIR = (44, 30, 26); TOP = (46, 128, 134); TOP_D = (36, 104, 110)


def presenter_frame(i):
    tsec = i / FPS
    im = BG.copy()
    d = ImageDraw.Draw(im)
    talk = sm[i % nf]
    bob = 5 * math.sin(tsec * 1.25) + 3 * talk * math.sin(tsec * 9)
    sway = 6 * math.sin(tsec * 0.55)
    cx, cy = 640 + sway, 318 + bob
    # mic arm (back part)
    d.line([(150, 720), (300, 560), (420, 520)], fill=(30, 30, 36), width=14)
    # torso
    d.rounded_rectangle([330 + sway * 0.4, 500, 950 + sway * 0.4, 800], 120, fill=TOP)
    d.polygon([(560 + sway * .4, 500), (720 + sway * .4, 500), (640 + sway * .4, 560)], fill=TOP_D)
    # neck
    d.rounded_rectangle([600 + sway * .7, 400 + bob * .5, 680 + sway * .7, 520], 20, fill=SKIN_D)
    # hair back
    d.ellipse([cx - 140, cy - 165, cx + 140, cy + 150], fill=HAIR)
    d.rounded_rectangle([cx - 140, cy - 40, cx + 140, cy + 170], 60, fill=HAIR)
    # ears
    d.ellipse([cx - 128, cy - 5, cx - 98, cy + 45], fill=SKIN_D)
    d.ellipse([cx + 98, cy - 5, cx + 128, cy + 45], fill=SKIN_D)
    # face
    d.ellipse([cx - 112, cy - 135, cx + 112, cy + 140], fill=SKIN)
    # fringe
    d.chord([cx - 122, cy - 160, cx + 122, cy + 10], 180, 360, fill=HAIR)
    d.polygon([(cx - 115, cy - 70), (cx - 30, cy - 95), (cx - 110, cy - 10)], fill=HAIR)
    # brows
    lift = 3 * talk
    d.line([(cx - 70, cy - 32 - lift), (cx - 30, cy - 38 - lift)], fill=HAIR, width=7)
    d.line([(cx + 30, cy - 38 - lift), (cx + 70, cy - 32 - lift)], fill=HAIR, width=7)
    # eyes (blink every ~3.7s)
    blink = (tsec % 3.7) < 0.12
    look = 4 * math.sin(tsec * 0.8)
    for ex in (cx - 50, cx + 50):
        if blink:
            d.line([(ex - 13, cy - 8), (ex + 13, cy - 8)], fill=(40, 28, 26), width=4)
        else:
            d.ellipse([ex - 12 + look, cy - 20, ex + 12 + look, cy + 6], fill=(40, 28, 26))
            d.ellipse([ex - 4 + look, cy - 15, ex + 2 + look, cy - 9], fill=(235, 230, 225))
    # nose
    d.arc([cx - 10, cy + 5, cx + 12, cy + 40], 300, 80, fill=SKIN_D, width=4)
    # cheeks
    for ex in (cx - 72, cx + 72):
        d.ellipse([ex - 20, cy + 30, ex + 20, cy + 50], fill=(214, 136, 116))
    # mouth
    op = 4 + 30 * talk
    mw = 30 - 6 * talk
    if op < 8:
        d.arc([cx - 30, cy + 50, cx + 30, cy + 86], 20, 160, fill=(120, 50, 48), width=5)
    else:
        d.rounded_rectangle([cx - mw, cy + 66 - op * .3, cx + mw, cy + 66 + op * .7], int(min(mw, op) / 2), fill=(110, 40, 44))
        d.rectangle([cx - mw + 6, cy + 66 - op * .3, cx + mw - 6, cy + 66 - op * .3 + 5], fill=(240, 236, 230))
    # mic head (foreground)
    d.rounded_rectangle([395, 470, 470, 600], 34, fill=(24, 24, 28))
    d.rounded_rectangle([403, 480, 462, 560], 26, fill=(58, 58, 66))
    return im


p = subprocess.Popen(['ffmpeg', '-y', '-loglevel', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{CW}x{CH}',
                      '-r', str(FPS), '-i', '-', '-c:v', 'mjpeg', '-pix_fmt', 'yuvj420p', '-q:v', '3', '-f', 'mjpeg',
                      os.path.join(MED, 'presenter.mjpeg')], stdin=subprocess.PIPE)
for i in range(nf):
    p.stdin.write(presenter_frame(i).tobytes())
p.stdin.close(); p.wait()
presenter_frame(int(5.2 * FPS)).save(os.path.join(MED, 'presenter_still.png'))

# ───────────────────────── slides (screen share) ─────────────────────────
W, H = 1920, 1080
FD = '/usr/share/fonts/truetype/dm-sans/' if os.path.isdir('/usr/share/fonts/truetype/dm-sans/') else None


def ffont(size, bold=False):
    f = ImageFont.truetype('/usr/share/fonts/truetype/google-fonts/ofl/dmsans/DMSans[opsz,wght].ttf', size)
    try:
        f.set_variation_by_axes([min(40, max(9, size / 3)), 700 if bold else 420])
    except Exception:
        pass
    return f


CREAM = (246, 240, 228); INK = (28, 34, 52); ACC = (232, 106, 72); SOFT = (120, 128, 146)


def slide(k):
    im = Image.new('RGB', (W, H), CREAM)
    d = ImageDraw.Draw(im)
    d.rectangle([0, 0, W, 14], fill=ACC)
    d.text((W - 120, 70), 'STREAM PLANNING 101  ·  EP. 3', font=ffont(30, True), fill=SOFT, anchor='ra')
    d.text((W - 120, H - 70), f'{k + 1} / 3', font=ffont(30), fill=SOFT, anchor='rd')
    if k == 0:
        d.text((120, 300), 'Build a weekly', font=ffont(150, True), fill=INK)
        d.text((120, 470), 'stream schedule', font=ffont(150, True), fill=ACC)
        d.text((124, 690), 'that you will actually keep.', font=ffont(54), fill=INK)
    elif k == 1:
        d.text((120, 300), '1. Pick two anchor days', font=ffont(96, True), fill=INK)
        days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
        for j, dn in enumerate(days):
            x = 120 + j * 170
            on = dn in ('Tue', 'Thu')
            d.rounded_rectangle([x, 470, x + 150, 690], 22, fill=ACC if on else (232, 225, 210))
            d.text((x + 75, 520), dn, font=ffont(40, True), fill=(255, 255, 255) if on else SOFT, anchor='mm')
            if on:
                d.text((x + 75, 620), '7 PM', font=ffont(36, True), fill=(255, 255, 255), anchor='mm')
        d.text((124, 760), 'Same days, same time. Your audience learns it.', font=ffont(46), fill=INK)
    else:
        d.text((120, 300), '2. Batch your prep', font=ffont(96, True), fill=INK)
        items = [('Outline 3 episodes on Sunday', True), ('Record intros in one sitting', True), ('Schedule clips before going live', False)]
        for j, (txt, done) in enumerate(items):
            y = 480 + j * 115
            d.rounded_rectangle([124, y, 184, y + 60], 12, outline=INK, width=5, fill=ACC if done else None)
            if done:
                d.line([(138, y + 30), (152, y + 45), (172, y + 16)], fill=(255, 255, 255), width=7)
            d.text((220, y + 30), txt, font=ffont(52), fill=INK, anchor='lm')
    return im


SL = [slide(k) for k in range(3)]
for k, s in enumerate(SL):
    s.save(os.path.join(MED, f'slide{k + 1}.png'))
SDUR = 18.0  # 6s per slide
p = subprocess.Popen(['ffmpeg', '-y', '-loglevel', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{W}x{H}',
                      '-r', '30', '-i', '-', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '16', '-pix_fmt', 'yuv420p',
                      os.path.join(MED, 'slides_v.mp4')], stdin=subprocess.PIPE)
for i in range(int(SDUR * 30)):
    ts = i / 30
    k = int(ts // 6) % 3
    lt = ts - (ts // 6) * 6
    if lt < 0.35 and i > 0:  # quick push transition from previous slide
        e = lt / 0.35
        e = 1 - (1 - e) ** 3
        prev = SL[(k - 1) % 3]
        fr = Image.new('RGB', (W, H))
        off = int(W * e)
        fr.paste(prev, (-off, 0)); fr.paste(SL[k], (W - off, 0))
    else:
        fr = SL[k]
    p.stdin.write(fr.tobytes())
p.stdin.close(); p.wait()
# quiet pad for the shared screen's audio
ns = int(SDUR * SR); tt = np.arange(ns) / SR
pad = np.zeros(ns)
for f in (220.0, 277.18, 329.63, 415.30):
    pad += np.sin(2 * np.pi * f * tt + 0.3 * np.sin(2 * np.pi * 0.2 * tt))
pad *= 0.06 * (0.8 + 0.2 * np.sin(2 * np.pi * tt / 6))
with wave.open(os.path.join(MED, 'pad.wav'), 'wb') as w:
    w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR)
    w.writeframes((pad * 32767).astype('<i2').tobytes())
subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', os.path.join(MED, 'slides_v.mp4'), '-i', os.path.join(MED, 'pad.wav'),
                '-c:v', 'libvpx-vp9', '-b:v', '3M', '-deadline', 'realtime', '-cpu-used', '8', '-c:a', 'libopus', '-shortest',
                os.path.join(MED, 'slides.webm')], check=True)

# ───────────────────────── creator overlay template ─────────────────────────
PIP = (0.02, 0.02, 0.22, 0.22)  # DEFAULT_CAMERA_PIP in client/src/types/studio.ts
ov = Image.new('RGBA', (W, H), (0, 0, 0, 0))
d = ImageDraw.Draw(ov)
x, y, w, h = PIP[0] * W, PIP[1] * H, PIP[2] * W, PIP[3] * H
d.rounded_rectangle([x - 8, y - 8, x + w + 8, y + h + 8], 14, outline=ACC + (255,), width=8)
# nameplate bottom-left
d.rounded_rectangle([60, H - 176, 640, H - 56], 18, fill=(28, 34, 52, 235))
d.rounded_rectangle([60, H - 176, 76, H - 56], 6, fill=ACC + (255,))
d.text((104, H - 158), 'Demo Creator', font=ffont(42, True), fill=(255, 255, 255, 255))
d.text((104, H - 104), 'Stream Planning 101  ·  Ep. 3', font=ffont(30), fill=(214, 210, 200, 255))
ov.save(os.path.join(MED, 'creator-frame.png'))
json.dump({'pip': PIP}, open(os.path.join(MED, 'frame_meta.json'), 'w'))
print('media ok')
