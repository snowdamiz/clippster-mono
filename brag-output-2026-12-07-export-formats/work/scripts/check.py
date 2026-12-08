"""Checks: crop accuracy, subject coverage, frame-locked playback, encoding.
Usage: check.py media_dir film_frames_dir film.mp4 out.json"""
import json, math, os, subprocess, sys
import numpy as np
from PIL import Image

MEDIA, FRAMES, FILM, OUT = sys.argv[1:5]
rep = json.load(open(os.path.join(MEDIA, 'variants-report.json')))
res = {}


def decode(path, idx, size):
    w, h = size
    raw = subprocess.run(['ffmpeg', '-loglevel', 'error', '-i', path, '-vf', f'select=eq(n\\,{idx})', '-vframes', '1',
                          '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], capture_output=True, check=True).stdout
    return np.frombuffer(raw, np.uint8).reshape(h, w, 3).astype(np.float64)


def psnr(a, b):
    mse = np.mean((a - b) ** 2)
    return 99.0 if mse == 0 else 10 * math.log10(255 ** 2 / mse)


# 1. each variant equals crop+scale of the master at the captured settings
res['crop_accuracy'] = {}
for ratio, r in rep.items():
    cx, cy, cw, ch = r['crop_px']; ow, oh = r['canvas']
    vals = []
    for idx in (0, 120, 210, 240, 330):
        m = Image.open(os.path.join(MEDIA, 'master_frames', f'{idx:04d}.png')).convert('RGB')
        ref = np.asarray(m.crop((cx, cy, cx + cw, cy + ch)).resize((ow, oh), Image.LANCZOS), dtype=np.float64)
        got = decode(os.path.join(MEDIA, os.path.basename(r['file'])), idx, (ow, oh))
        # and versus a crop shifted by 8 source px, to show the test can tell crops apart
        off = np.asarray(m.crop((cx + 8, cy, cx + 8 + cw, cy + ch)).resize((ow, oh), Image.LANCZOS), dtype=np.float64)
        vals.append({'frame': idx, 'psnr_vs_expected_crop_db': round(psnr(got, ref), 2), 'psnr_vs_crop_shifted_8px_db': round(psnr(got, off), 2)})
    res['crop_accuracy'][ratio] = {'crop_px': r['crop_px'], 'output_px': r['output_px'],
                                   'aspect_scale_ratio_h_over_v': r['horizontal_vs_vertical_scale'], 'frames': vals}

# 2. the subject (Juno: hoodie, head, raised skewer) stays inside every crop, all 360 frames
hoodie = np.array([255, 107, 107]); skin = np.array([240, 196, 160])
x0s, x1s = [], []
for idx in range(0, 360, 3):
    a = np.asarray(Image.open(os.path.join(MEDIA, 'master_frames', f'{idx:04d}.png')).convert('RGB'), dtype=np.int16)
    m = (np.abs(a - hoodie).sum(2) < 12) | (np.abs(a - skin).sum(2) < 12)
    m[:, :980] = False  # ignore background crowd on the left (it never uses these colours, but be safe)
    xs = np.where(m.any(0))[0]
    x0s.append(int(xs.min())); x1s.append(int(xs.max()))
subj = [min(x0s), max(x1s)]
res['subject_columns_px_all_frames'] = subj
res['subject_inside_crop'] = {ratio: {'crop_columns': [r['crop_px'][0], r['crop_px'][0] + r['crop_px'][2]],
                                      'inside': r['crop_px'][0] <= subj[0] and subj[1] <= r['crop_px'][0] + r['crop_px'][2]}
                              for ratio, r in rep.items()}

# 3. synchronized playback: each panel in the final scene shows the frame of the shared source clock
sys.path.insert(0, os.path.dirname(__file__))
LAYOUT = {'16:9': (73, 297.5, 720, 405, '16x9'), '9:16': (873, 150, 394, 700, '9x16'), '1:1': (1347, 250, 500, 500, '1x1')}
sync = []
for n in (600, 615, 630, 660, 690, 720, 745):
    t = n / 30; st = 5.0 + (t - 19.0); expect = int(round(st * 30))
    film = np.asarray(Image.open(os.path.join(FRAMES, f'{n:04d}.png')).convert('RGB'), dtype=np.float64)
    row = {'film_frame': n, 'expected_source_frame': expect}
    for ratio, (x, y, w, h, key) in LAYOUT.items():
        X, Y = int(round(x)), int(round(y))
        pan = film[Y + 30:Y + h - 30, X + 30:X + w - 30]
        errs = {}
        for d in (-2, -1, 0, 1, 2):
            v = np.asarray(Image.open(os.path.join(MEDIA, 'vframes', key, f'{expect + d:04d}.png')).convert('RGB'), dtype=np.float64)[30:h - 30, 30:w - 30]
            errs[d] = float(np.mean((pan - v) ** 2))
        row[ratio] = min(errs, key=errs.get)
    row['all_on_expected'] = all(row[r] == 0 for r in LAYOUT)
    sync.append(row)
res['sync'] = sync

# 4. encoding
pr = json.loads(subprocess.run(['ffprobe', '-v', 'error', '-show_streams', '-show_format', '-count_frames', '-of', 'json', FILM],
                               capture_output=True, check=True).stdout)
v = [s for s in pr['streams'] if s['codec_type'] == 'video'][0]
a = [s for s in pr['streams'] if s['codec_type'] == 'audio']
res['encoding'] = {'codec': v['codec_name'], 'profile': v.get('profile'), 'pix_fmt': v['pix_fmt'], 'size': [v['width'], v['height']],
                   'fps': v['r_frame_rate'], 'frames': int(v['nb_read_frames']), 'expected_frames': 750,
                   'duration_s': float(pr['format']['duration']), 'audio': a[0]['codec_name'] + f" {a[0]['sample_rate']} Hz {a[0]['channels']}ch" if a else None,
                   'bytes': int(pr['format']['size'])}
json.dump(res, open(OUT, 'w'), indent=1)
print(json.dumps(res, indent=1))
