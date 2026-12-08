"""Render the 9:16 and 1:1 fixture variants from the configs the REAL dialog
sent to build_editor_export_variants (states/ipc.json), using the same pixel
math as video_processor.rs::build_multi_region_clip:
  crop_x = floor(x*src_w), crop_w = make_even(floor(w*src_w)), same for y/h,
  crop -> scale=out_w:out_h:flags=lanczos -> overlay on a black canvas at
  (floor(ox*out_w), floor(oy*out_h)); out_w = 1080, out_h = make_even(1080*h/w).
These are fixture renders made here, not output of the Tauri command.
"""
import json, math, subprocess, sys

ipc_path, master, outdir = sys.argv[1:4]
SRC_W, SRC_H = 1920, 1080


def even(n):
    return n if n % 2 == 0 else n + 1


call = next(c for c in json.load(open(ipc_path)) if c['cmd'] == 'build_editor_export_variants')
args = call['args']
report = {}
for ratio in args['aspectRatios']:
    cfg = args['manualFramingConfigs'][ratio]
    (rw, rh) = [float(v) for v in ratio.split(':')]
    out_w = 1080
    out_h = even(int(out_w * rh / rw))
    filters, inputs = [f'color=c=black:s={out_w}x{out_h}:d={args["duration"]}:r={args["frameRate"]}[base]'], []
    cur = 'base'
    n = len(cfg['regions'])
    split = f'[0:v]split={n}' + ''.join(f'[s{i}]' for i in range(n)) if n > 1 else None
    if split:
        filters.append(split)
    for i, r in enumerate(cfg['regions']):
        s, o = r['source'], r['output']
        cx, cy = int(s['x'] * SRC_W), int(s['y'] * SRC_H)
        cw, ch = even(int(s['width'] * SRC_W)), even(int(s['height'] * SRC_H))
        cw, ch = min(cw, SRC_W), min(ch, SRC_H)
        cx, cy = min(cx, SRC_W - cw), min(cy, SRC_H - ch)
        ox, oy = int(o['x'] * out_w), int(o['y'] * out_h)
        ow, oh = even(int(o['width'] * out_w)), even(int(o['height'] * out_h))
        src_label = f's{i}' if split else '0:v'
        filters.append(f'[{src_label}]crop={cw}:{ch}:{cx}:{cy},scale={ow}:{oh}:flags=lanczos[r{i}]')
        filters.append(f'[{cur}][r{i}]overlay={ox}:{oy}:shortest=1[o{i}]')
        cur = f'o{i}'
        stretch = (ow / cw) / (oh / ch)
        report[ratio] = {'crop_px': [cx, cy, cw, ch], 'output_px': [ox, oy, ow, oh], 'canvas': [out_w, out_h],
                         'horizontal_vs_vertical_scale': round(stretch, 5)}
    out = f'{outdir}/lantern-street-ep-4_{ratio.replace(":", "x")}.mp4'
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', master, '-filter_complex', ';'.join(filters),
                    '-map', f'[{cur}]', '-r', str(args['frameRate']), '-c:v', 'libx264', '-crf', '14', '-preset', 'medium',
                    '-pix_fmt', 'yuv420p', '-movflags', '+faststart', out], check=True)
    report[ratio]['file'] = out
    report[ratio]['filter'] = ';'.join(filters)
json.dump(report, open(f'{outdir}/variants-report.json', 'w'), indent=1)
print(json.dumps(report, indent=1))
