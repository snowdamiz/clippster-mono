import sumi from './sumi.webp';
import { bgFor, tau } from './kits';
const art = new Image();
art.src = sumi;
const images = new Map();
function asset(src) {
  if (!src || !/^data:image\/(png|jpeg|webp);base64,/.test(src)) return null;
  if (!images.has(src)) {
    if (images.size >= 128) images.delete(images.keys().next().value);
    let im = new Image();
    im.src = src;
    images.set(src, im);
  }
  return images.get(src);
}
export async function prepareScenes(scenes) {
  const sources = new Set(
    scenes.flatMap((s) => [s.bg?.src, ...s.layers.map((l) => l.src)]).filter(Boolean)
  );
  await Promise.all([art.decode(), ...[...sources].map((src) => asset(src)?.decode())]);
}
const ctx = document.createElement('canvas').getContext('2d');
const font = (l, k) =>
  (l.italic ? 'italic ' : '') +
  '900 ' +
  l.size +
  'px "' +
  (l.font || 'Arial Black') +
  '",Impact,sans-serif';
const attrs = ['x', 'y', 'angle', 'opacity', 'z'];
function pose(l, t) {
  let o = { angle: 0, opacity: 100, ...l },
    frames = l.keys;
  if (frames?.length && t >= 0) {
    let a = frames.filter((f) => f.time <= t).pop() || frames[0],
      b = frames.find((f) => f.time > t) || a;
    let u = Math.max(0, (t - a.time) / (b.time - a.time || 1));
    u = l.ease === 'Hold' ? 0 : l.ease === 'Linear' ? u : u * u * (3 - 2 * u);
    for (let key of attrs) o[key] = a[key] + (b[key] - a[key]) * u;
  }
  if (l.fx === 'Float' && t >= 0) o.y += 9 * Math.sin((t * tau) / 10);
  return o;
}
function dims(l, k, user) {
  ctx.font = font(l, k);
  return l.frame
    ? [l.frame + 20, l.h + (l.noPlate ? 20 : 66)]
    : l.kind
      ? [l.width, l.height]
      : [
          Math.min(1570, ctx.measureText(l.txt.replace('@channel', user)).width) + 24,
          l.size * 1.15,
        ];
}
const rot = (x, y, a) => [x * Math.cos(a) - y * Math.sin(a), y * Math.cos(a) + x * Math.sin(a)];
function ornament(g, k, c, t, R, amount) {
  let u = t * tau,
    pi = Math.PI,
    s = Math.sin,
    co = Math.cos;
  const line = (pts, color, w = 2) => {
    g.beginPath();
    for (let [x, y] of pts) g.lineTo(x, y);
    g.lineWidth = w;
    g.strokeStyle = color;
    g.stroke();
  };
  const arc = (x, y, r, a, b, color, w = 2) => {
    g.beginPath();
    g.arc(x, y, r, a, b);
    g.strokeStyle = color;
    g.lineWidth = w;
    g.stroke();
  };
  const disk = (x, y, r, color) => {
    g.fillStyle = color;
    g.beginPath();
    g.arc(x, y, r, 0, tau);
    g.fill();
  };
  const mix = (x, y, a, b, colors) => {
    let f = g.createLinearGradient(x, y, a, b);
    colors.forEach((color, i) => f.addColorStop(i / (colors.length - 1), color));
    return f;
  };
  const halo = (x, y, r, col) => {
    let f = g.createRadialGradient(x, y, 0, x, y, r);
    f.addColorStop(0, col);
    f.addColorStop(1, col.slice(0, 7) + '00');
    disk(x, y, r, f);
  };
  g.save();
  g.globalAlpha *= amount / 100;
  if (k === 9 || k === 10) {
    g.fillStyle = c + '43';
    for (let x = 0; x < 1920; x += 34) for (let y = 0; y < 1080; y += 34) g.fillRect(x, y, 2, 2);
  }
  if (k === 11)
    for (let i = 0; i < 1920; i += 20)
      line(
        [
          [i, 1080],
          [i, i % 100 ? 1068 : 1049],
        ],
        '#24201e',
        2
      );
  if (k === 12) {
    g.save();
    g.translate(402, 558);
    disk(0, 0, 208, '#151115');
    for (let r = 88; r < 204; r += 4) arc(0, 0, r, 0, tau, '#ffffff15', 1.6);
    for (let i = 0; i < 2; i++) arc(0, 0, 148, u + i * pi, u + 0.6 + i * pi, '#ffffff12', 104);
    disk(0, 0, 80, c);
    disk(0, 0, 13, '#25132a');
    g.restore();
  }
  if (k === 13)
    for (let i = 0; i < 30; i++)
      line(
        [
          [1300 + i * 30, 1080],
          [1460 + i * 30, 868],
        ],
        '#ffffff24',
        12
      );
  if (k === 14) {
    for (let i = 0; i < 135; i++) {
      let h = (15 + 107 * Math.abs(s(i * 0.12 + u) * co(i * 0.28 - u * 3))) * s((pi * i) / 135);
      line(
        [
          [87 + i * 13, 794 - h],
          [87 + i * 13, 794 + h],
        ],
        c,
        6
      );
    }
  }
  if (k === 15) for (let i = 0; i < 10; i++) arc(1921, 0, 112 + i * 20, 1.6, pi, c + '65', 2);
  if (k === 16) {
    for (let m of [0, 1]) {
      g.save();
      if (m) {
        g.translate(1920, 1080);
        g.rotate(pi);
      }
      for (let j = 0; j < 5; j++) {
        g.save();
        g.translate(0, j * 12);
        g.rotate(j * 0.24);
        for (let i = 0; i < 41; i++) {
          let x = i * 10,
            y = 23 * s(i * 0.11);
          for (let d of [-1, 1])
            line(
              [
                [x, y],
                [x + 38 + R() * 13, y + d * (15 + R() * 33)],
              ],
              ['#274632', '#4a6749', '#173f33'][i % 3],
              4
            );
        }
        g.restore();
      }
      for (let i = 0; i < 27; i++) disk(R() * 227, R() * 140, 4 + R() * 7, c);
      g.restore();
    }
    for (let i = 0; i < 310; i++)
      disk(R() * 1920, (R() * 1080 + t * 1080) % 1080, 1 + R() * 4, '#ffffffbb');
  }
  if (k === 17) {
    halo(1514, 105, 365, '#ff863344');
    disk(1514, 82, 57, '#ffbb6e');
    for (let j = 0; j < 12; j++) {
      let x = 1020 + R() * 870,
        y = R() * 126;
      g.save();
      g.translate(x, y);
      g.rotate(R() - 0.5);
      g.scale(0.3 + R(), 0.5 + 0.25 * s(u * 4 + j));
      g.fillStyle = '#0c0916';
      g.beginPath();
      g.moveTo(0, 0);
      g.quadraticCurveTo(-18, -25, -53, -19);
      g.quadraticCurveTo(-42, -12, -40, 0);
      g.lineTo(-18, 1);
      g.lineTo(0, 15);
      g.lineTo(18, 1);
      g.lineTo(40, 0);
      g.quadraticCurveTo(42, -12, 53, -19);
      g.quadraticCurveTo(18, -25, 0, 0);
      g.fill();
      g.restore();
    }
    for (let i = 0; i < 60; i++) {
      let x = R() * 1920,
        y = R() * 1080;
      halo(x, y, 24, c + '23');
      disk(x, y, 2, c);
    }
  }
  if (k === 18 || k === 22) {
    for (let [x, y, r] of k === 22
      ? [
          [956, 988, 166],
          [0, 0, 280],
          [1920, 0, 280],
        ]
      : [
          [1540, 445, 410],
          [0, 1080, 360],
        ]) {
      for (let i = 0; i < 6; i++) {
        let z = u * (i % 2 ? 1 : -1) + i * 1.8;
        arc(x, y, r * (1 - i * 0.045), z, z + 5.4, c + (i === 1 ? 'cc' : '66'), i === 1 ? 3 : 1.5);
      }
      for (let i = 0; i < 120; i++) {
        let z = u + (i * pi) / 60,
          d = r * (i % 5 ? 0.93 : 0.85);
        line(
          [
            [x + r * co(z), y + r * s(z)],
            [x + d * co(z), y + d * s(z)],
          ],
          c + 'aa',
          i % 5 ? 1 : 3
        );
      }
      let xx = x + r * co(-u),
        yy = y + r * s(-u);
      halo(xx, yy, 60, c + 'aa');
      disk(xx, yy, 7, '#fff7dd');
    }
    for (let j = 0; j < 170; j++) {
      let x = 1920 * R(),
        y = 1080 * R(),
        h = 1 + R() * 3 * (1 + s(u * 2 + j));
      disk(x, y, h * 0.5, c);
      if (j % 7 === 0) {
        line(
          [
            [x - h * 2, y],
            [x + h * 2, y],
          ],
          c,
          1
        );
        line(
          [
            [x, y - h * 2],
            [x, y + h * 2],
          ],
          c,
          1
        );
      }
    }
  }
  if (k === 19 || k === 24) {
    if (k === 24) {
      halo(1560, 100, 480, '#ffadbd80');
      for (let m of [0, 1]) {
        g.save();
        if (m) {
          g.translate(1920, 1080);
          g.rotate(pi);
        }
        for (let j = 0; j < 4; j++) {
          let pts = [];
          for (let i = 0; i < 9; i++) pts.push([i * 63, 78 + j * 17 + R() * 65 - i * 16]);
          line(pts, '#49212c', 9 - j * 2);
          for (let [x, y] of pts) {
            for (let q = 0; q < 5; q++) {
              g.save();
              g.translate(x + R() * 28, y + R() * 28);
              g.rotate((q * tau) / 5);
              g.fillStyle = ['#ee7990', '#cc3d67', '#f997b4', '#f6bcc6'][j];
              g.beginPath();
              g.ellipse(0, 12, 10, 18, 0, 0, tau);
              g.fill();
              g.restore();
            }
            disk(x + 12, y + 16, 4, '#fcecc8');
          }
        }
        g.restore();
      }
    }
    for (let i = 0; i < (k === 24 ? 156 : 92); i++) {
      let depth = 0.25 + R(),
        x = R() * 1920 + 85 * s(u + i),
        y = ((R() + t * ((i % 2) + 1)) % 1) * 1200 - 60;
      g.save();
      g.translate(x, y);
      g.rotate(u * (1 + (i % 3)) + i);
      g.scale(depth * (0.2 + 0.8 * Math.abs(co(2 * u + i))), depth);
      g.fillStyle =
        k === 24 ? [c, '#e47193', '#ed9eb1'][i % 3] : [c, '#c49949', '#8a4223', '#b8642d'][i % 4];
      g.beginPath();
      let d = k === 24 ? 14 : 32;
      g.moveTo(-d, 0);
      g.bezierCurveTo(0, -d, d, -d * 0.35, d, 0);
      g.bezierCurveTo(0, d, 0, d * 0.5, -d, 0);
      g.fill();
      g.restore();
    }
  }
  if (k === 20) {
    halo(1570 + 245 * co(u), 156, 1020, '#6248cf91');
    halo(180 + 282 * s(u), 885, 901, c + '67');
    for (let j = 0; j < 7; j++) {
      let path = new Path2D(),
        m = j % 2 ? 0 : 1080;
      for (let i = 0; i <= 100; i++) {
        let x = i * 19.2,
          y =
            m +
            (m ? -1 : 1) *
              (60 + 71 * s(i * 0.069 + u + j * 0.83) + 39 * co(i * 0.13 - u * 2 + j) + j * 9);
        path.lineTo(x, y);
      }
      let z = co(u + j) * 400;
      g.strokeStyle = mix(0, 0, 1920, 0, [
        '#7061d480',
        c + 'bb',
        '#fffaffb0',
        '#9778ff98',
        c + '88',
      ]);
      g.lineWidth = j % 3 ? 2 : 6;
      g.stroke(path);
      path.lineTo(1920, m);
      path.lineTo(0, m);
      path.closePath();
      g.fillStyle = mix(z, 0, z + 1900, 0, ['#7479ff33', c + '21', '#ccaeff44', c + '14']);
      g.fill(path);
    }
  }
  if (k === 21) {
    for (let j = 0; j < 2; j++) {
      g.save();
      if (j) {
        g.translate(1920, 1080);
        g.rotate(pi);
      }
      g.transform(1, 0, -0.68, 1, 0, 0);
      for (let i = 0; i < 58; i++) {
        let x = ((R() * 2800 + t * 2800 * ((i % 3) + 1)) % 2800) - 550,
          y = R() * 144;
        g.fillStyle = i % 3 ? c + '52' : '#dde2f388';
        g.fillRect(x, y, 40 + R() * 420, R() * 4);
      }
      let phase = (2 * t + j * 0.5) % 1,
        p = phase < 0.5 ? 4 * phase ** 3 : 1 - (-2 * phase + 2) ** 3 / 2;
      for (let i = 0; i < 9; i++) {
        g.fillStyle = i % 2 ? c : '#e9eaf1';
        g.fillRect(-520 + p * 2630 + i * 37, 0, 22, 126);
      }
      g.restore();
    }
  }
  if (k === 23) {
    for (let j = 0; j < 72; j++) {
      let ps = [];
      for (let i = 0; i <= 80; i++) {
        let x = i * 24,
          y =
            j * 18 +
            85 * s(i * 0.095 + u + j * 0.067) +
            66 * co(i * 0.145 - u + j * 0.044) +
            36 * s(j * 0.17 + u * 2);
        ps.push([x, y]);
      }
      line(ps, j % 6 ? c + '45' : c + 'a0', j % 6 ? 1.2 : 2.7);
    }
  }
  g.restore();
}
function draw(el, s, k, c, t, user, safe = false) {
  let g = el.getContext('2d'),
    w = el.width;
  g.setTransform(w / 1920, 0, 0, w / 1920, 0, 0);
  g.clearRect(0, 0, 1920, 1080);
  let seed = 4531,
    R = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  function poly(a, f, stroke, l = 2) {
    g.beginPath();
    for (let i = 0; i < a.length; i += 2) g.lineTo(a[i], a[i + 1]);
    g.closePath();
    if (f) {
      g.fillStyle = f;
      g.fill();
    }
    if (stroke) {
      g.lineWidth = l;
      g.strokeStyle = stroke;
      g.stroke();
    }
  }
  function dot(x, y, r, f) {
    g.fillStyle = f;
    g.beginPath();
    g.arc(x, y, r, 0, tau);
    g.fill();
  }
  const bg = bgFor(s, k),
    seconds = t * 10;
  t = (t * bg.speed) % 1;
  if (bg.mode !== 'Transparent') {
    g.save();
    for (let raw of s.layers)
      if (raw.frame && !raw.hide && !raw.bar) {
        let l = pose(raw, seconds);
        g.beginPath();
        g.rect(0, 0, 1920, 1080);
        g.save();
        g.translate(l.x, l.y);
        g.rotate((l.angle * Math.PI) / 180);
        g.scale(l.z / 100, l.z / 100);
        g.roundRect(
          -l.frame / 2,
          -l.h / 2,
          l.frame,
          l.h,
          l.style === 'Round' ? Math.min(35, l.h / 2, l.frame / 2) : 0
        );
        g.restore();
        g.clip('evenodd');
      }
    g.globalAlpha = bg.alpha / 100;
    g.fillStyle = bg.base;
    if (bg.mode === 'Gradient') {
      let f = g.createLinearGradient(0, 0, 1920, 1080);
      f.addColorStop(0, bg.base);
      f.addColorStop(1, bg.second);
      g.fillStyle = f;
    }
    g.fillRect(0, 0, 1920, 1080);
    if (bg.mode === 'Image' && bg.src) {
      let im = asset(bg.src);
      if (im?.naturalWidth) {
        let scale =
            ((bg.fit === 'Cover' ? Math.max : Math.min)(1920 / im.width, 1080 / im.height) *
              bg.zoom) /
            100,
          iw = scale * im.width,
          ih = scale * im.height;
        g.drawImage(im, ((1920 - iw) * bg.x) / 100, ((1080 - ih) * bg.y) / 100, iw, ih);
      }
    }
    if (bg.mode === 'Kit' && (bg.pattern ?? true)) {
      g.save();
      g.globalAlpha *= bg.amount / 100;
      if ((bg.pattern ?? true) && k === 0 && art.naturalWidth) {
        g.globalAlpha *= 0.39;
        g.drawImage(art, 0, 0, 1920, 1080);
        g.globalAlpha = bg.alpha / 100;
      }
      if (k === 1 || k === 5) {
        g.fillStyle = '#ffffff06';
        for (let n = -1100; n < 2000; n += k === 1 ? 160 : 26)
          poly([n, 0, n + 13, 0, n + 880, 1080, n + 867, 1080], '#ffffff07');
      }
      if (k === 6) {
        for (let i = 0; i < 550; i++) dot(R() * 1920, R() * 1080, R() * 2.5, '#f5d88d77');
      }
      if (k === 8) {
        g.fillStyle = '#ffffff13';
        for (let j = 0; j < 65; j++) {
          let h = 8 + 64 * Math.abs(Math.sin(j * 0.3) * Math.cos(j * 0.15 + t * tau));
          g.fillRect(920 + j * 8, 92 - h / 2, 4, h);
        }
      }
    }
    if (bg.mode === 'Kit' && (bg.pattern ?? true)) g.restore();
    if (bg.pattern ?? bg.mode === 'Kit') ornament(g, k, c, t, R, bg.amount);
    g.restore();
  }
  for (let raw of [...s.layers].reverse()) {
    let l = pose(raw, seconds);
    if (l.hide) continue;
    g.save();
    g.translate(l.x, l.y);
    g.rotate((l.angle * Math.PI) / 180);
    g.scale(l.z / 100, l.z / 100);
    g.globalAlpha = (l.opacity / 100) * (l.fx === 'Pulse' ? 0.88 + 0.12 * Math.cos(t * tau) : 1);
    let color = l.ink || c,
      edge = l.edge || '#090c20',
      th = l.stroke ?? 5;
    g.shadowColor = color;
    g.shadowBlur = ((l.glow || 0) * el.width) / 1920;
    if (l.kind) {
      let w = l.width,
        h = l.height;
      if (l.kind === 'Image') {
        let im = asset(l.src);
        if (im?.naturalWidth) g.drawImage(im, -w / 2, -h / 2, w, h);
      } else {
        g.beginPath();
        if (l.kind === 'Ellipse') g.ellipse(0, 0, w / 2, h / 2, 0, 0, tau);
        else if (l.points) {
          for (let [x, y] of l.points) g.lineTo(x * w, y * h);
          g.closePath();
        } else g.roundRect(-w / 2, -h / 2, w, h, l.radius || 0);
        g.fillStyle = color;
        g.fill();
        if (th) {
          g.strokeStyle = edge;
          g.lineWidth = th;
          g.stroke();
        }
      }
      g.restore();
      continue;
    }
    if (l.frame) {
      let x = l.frame / 2,
        y = l.h / 2,
        txt = l.txt.replace('@channel', user),
        dark = l.edge || '#11141a',
        white = '#fff',
        acc = color,
        sz = l.size,
        signature = l.style === 'Signature',
        bar = l.bar;
      const rect = (xx, yy, w, h, f, r = 0) => {
        g.beginPath();
        g.roundRect(xx, yy, w, h, r);
        g.fillStyle = l.fill && (bar ? w >= x * 1.9 : h >= 42 && w >= 150) ? l.fill : f;
        g.fill();
      };
      const line = (x1, y1, x2, y2, f, w = 3) => {
        g.beginPath();
        g.moveTo(x1, y1);
        g.lineTo(x2, y2);
        g.strokeStyle = f;
        g.lineWidth = w;
        g.stroke();
      };
      const outline = (col, w = th, off = 0, r = 0) => {
        g.beginPath();
        g.roundRect(-x - off, -y - off, 2 * x + 2 * off, 2 * y + 2 * off, r);
        g.strokeStyle = l.border || col;
        g.lineWidth = l.borderSize ?? w;
        if ((l.borderSize ?? w) > 0) g.stroke();
      };
      const label = (
        v,
        xx,
        yy,
        f,
        size,
        font = 'Segoe UI',
        weight = '700',
        align = 'center',
        mw = 2 * x - 30
      ) => {
        if (l.noPlate || l.textHidden) return;
        g.fillStyle = l.textColor || f;
        g.textAlign = align;
        g.textBaseline = 'middle';
        g.font = weight + ' ' + size + 'px "' + font + '"';
        g.fillText(v, xx, yy, mw);
      };
      let role = l.role || l.name,
        face = l.fontOverride,
        hide = l.noPlate,
        host = role === 'Channel',
        chat = role === 'Chat',
        game = role === 'Gameplay';
      if (bar && l.fill) rect(-x, -y, x * 2, y * 2, l.fill);
      if (bar && (l.border || l.borderSize != null))
        outline(l.border || acc, l.borderSize ?? th, (l.borderSize ?? th) / 2);
      if (l.surface) rect(-x, -y, x * 2, y * 2, l.surface, l.style === 'Round' ? 30 : 0);
      if (!signature) {
        if (bar) rect(-x, -y, x * 2, y * 2, l.fill || dark);
        outline(acc, th, 0, l.style === 'Round' ? 35 : 0);
        if (l.style === 'Notched')
          for (let r of [0, Math.PI]) {
            g.save();
            g.rotate(r);
            poly(
              [
                -x - 8,
                -y - 8,
                -x + 110,
                -y - 8,
                -x + 81,
                -y + 12,
                -x + 11,
                -y + 12,
                -x + 11,
                -y + 44,
                -x - 8,
                -y + 60,
              ],
              acc
            );
            g.restore();
          }
        if (!hide) {
          if (!bar) rect(-180, y - 32, 360, 64, dark, 4);
          label(
            txt,
            0,
            bar ? 0 : y,
            white,
            sz,
            face || 'Segoe UI',
            '800',
            'center',
            bar ? 2 * x - 24 : 340
          );
        }
      } else if (k >= 9) {
        let paper = [10, 11, 15, 16, 19, 24].includes(k),
          headline = host || role === 'Year',
          ink = paper ? '#252124' : white,
          monotype = [9, 11, 14, 21, 23].includes(k),
          serif = [12, 15, 16, 17, 18, 19, 22, 24].includes(k);
        if (bar) {
          let fill = l.fill || ([9, 13, 20, 21, 23].includes(k) ? (host ? acc : dark) : null);
          if (fill) {
            rect(-x, -y, 2 * x, 2 * y, fill, k === 20 ? y : 0);
            ink = host ? ([13, 21].includes(k) ? '#141419' : '#061e26') : white;
          }
          if (k === 10 || k === 11 || k === 15) {
            line(-x, y, x, y, acc, role === 'Lesson' ? 9 : 3);
            if (k === 10 && role === 'Lesson') {
              rect(-x, -y, 2 * x, 2 * y, acc);
              ink = white;
            }
          }
          if (k === 16 || k === 19 || k === 24) {
            if (!host) line(-x, y, x, y, acc, 2);
            ink = host ? acc : ink;
          }
          if (k === 17 || k === 18 || k === 22) ink = acc;
          if (k === 14 && host) {
            for (let i = 0; i < 3; i++) line(-x + 40, y - 5 + i * 9, x - 40, y - 5 + i * 9, acc, 3);
          }
          let left = [9, 10, 11, 12, 13, 15, 21, 23].includes(k),
            size =
              role === 'Year'
                ? 177
                : headline
                  ? Math.min(y * 1.42, sz * 2.65)
                  : Math.min(sz * 1.07, y * 1.19);
          label(
            txt,
            left ? -x + 19 : 0,
            0,
            ink,
            size * (sz / 39),
            face ||
              (serif ? 'Georgia' : monotype ? 'Consolas' : k === 13 ? 'Arial Black' : 'Segoe UI'),
            serif && host ? 'italic 400' : k === 21 ? 'italic 900' : '700',
            left ? 'left' : 'center',
            2 * x - 38
          );
        } else {
          let col = l.border || ([10, 11, 15].includes(k) ? '#252731' : acc);
          if (k === 11 || k === 13) {
            line(-x + 9, y + 11, x + 11, y + 11, acc, 14);
            line(x + 11, -y + 8, x + 11, y + 11, acc, 14);
          }
          outline(col, [9, 10, 11, 15, 16, 19, 24].includes(k) ? 3 : th);
          if (k === 12 || k === 18 || k === 22) outline(acc, 2, 12);
          if (k === 10 || k === 15 || k === 21) {
            rect(-x - 7, -y - 4, 15, 2 * y + 8, acc);
          }
          if (k === 9 || k === 23) {
            for (let m of [-1, 1])
              for (let n of [-1, 1]) {
                line(m * x - 14, n * y, m * x + 14, n * y, acc, 3);
                line(m * x, n * y - 14, m * x, n * y + 14, acc, 3);
              }
          }
          if (k === 16 || k === 19 || k === 24) {
            for (let m of [-1, 1]) {
              dot(m * x, -y, 12, acc);
              dot(m * x, y, 12, acc);
            }
          }
          if (k >= 20 && l.borderSize !== 0) {
            let perimeter = 4 * (x + y);
            g.save();
            g.setLineDash([perimeter * 0.116, perimeter * 0.384]);
            g.lineDashOffset = -(t * (k === 21 ? 3 : 1)) * perimeter;
            g.strokeStyle = k === 24 ? '#fff0b4' : white;
            g.lineWidth = 4;
            g.strokeRect(-x, -y, 2 * x, 2 * y);
            g.restore();
          }
          if (!hide) {
            let ww = Math.min(x - 8, Math.max(110, txt.length * 14 + 47)),
              yy = k === 14 || k === 17 ? y + 39 : y;
            rect(
              -ww,
              yy - 34,
              ww * 2,
              68,
              l.fill || (paper ? acc : dark),
              [14, 16, 20, 24].includes(k) ? 34 : 0
            );
            label(
              txt,
              0,
              yy,
              l.fill || paper ? white : acc,
              sz * 0.86,
              face || (serif ? 'Georgia' : monotype ? 'Consolas' : 'Segoe UI'),
              '700',
              'center',
              ww * 2 - 22
            );
          }
        }
      } else if (k === 0) {
        let ink = l.border || l.edge || '#191615';
        if (bar) {
          if (host) {
            dot(-x + 40, 0, 42, acc);
            label('侍', -x + 40, 1, white, 48, 'Yu Mincho');
            label(txt, -x + 106, 0, ink, sz * 1.55, face || 'Georgia', 'bold', 'left', 2 * x - 108);
          } else {
            poly([-x, -y + 5, x, -y, x - 26, y - 9, x - 6, y, -x + 17, y], ink);
            rect(-x + 3, -y, 14, 2 * y, acc);
            label(txt, 0, 0, white, sz * 0.82, face || 'Georgia');
          }
        } else {
          outline(ink, th + 5);
          for (let m of [-1, 1]) {
            for (let j = 0; j < 12; j++)
              line(
                -x - R() * 25,
                m * y + R() * 20 - 10,
                x + R() * 32,
                m * y + R() * 13 - 6,
                ink,
                1 + R() * 3
              );
            for (let j = 0; j < 16; j++)
              dot(m * x + R() * 54 - 27, -y + R() * 54 - 27, R() * 5, ink);
          }
          if (!hide && !game) {
            rect(-119, y - 32, 238, 64, acc);
            label(txt, 0, y, white, sz * 0.86, face || 'Georgia');
          }
        }
      } else if (k === 1) {
        let score = role === 'Score',
          away = role === 'Away team',
          r = role === 'Round';
        if (bar) {
          rect(-x, -y, 2 * x, 2 * y, score ? white : away ? '#6144d6' : r ? dark : acc);
          if (r) {
            for (let j = 0; j < 7; j++)
              poly(
                [
                  x - 170 + j * 22,
                  y,
                  x - 158 + j * 22,
                  y,
                  x - 124 + j * 22,
                  -y,
                  x - 136 + j * 22,
                  -y,
                ],
                acc
              );
          }
          label(
            txt,
            r ? -x + 42 : 0,
            0,
            away || r ? white : dark,
            sz * (r ? 1 : 1.3),
            face || 'Arial Black',
            'italic 900',
            r ? 'left' : 'center',
            r ? 2 * x - 220 : 2 * x - 40
          );
        } else {
          outline(l.edge || '#586071', th);
          rect(-x, -y, 10, 2 * y, acc);
          if (!hide) {
            rect(-x, y - 40, 2 * x, 53, dark);
            rect(-x, y - 40, 12, 53, acc);
            label(
              txt,
              -x + 30,
              y - 14,
              white,
              sz * 0.86,
              face || 'Arial Black',
              'italic 900',
              'left'
            );
          }
        }
      } else if (k === 2) {
        let grey = l.edge || '#c4c4c4';
        if (bar) rect(-x, -y, 2 * x, 2 * y, grey);
        else {
          outline(grey, th + 11);
          rect(-x, -y - 54, 2 * x, 56, grey);
          rect(-x + 3, -y - 50, 2 * x - 6, 42, '#241a80');
        }
        line(-x, bar ? -y : -y - 54, x, bar ? -y : -y - 54, white, 5);
        line(-x, -y, -x, y, white, 4);
        line(-x, y, x, y, '#18182a', 7);
        line(x, -y, x, y, '#18182a', 7);
        if (!bar && l.border) outline(l.border, l.borderSize ?? th);
        if (!hide) {
          label(
            (bar ? '▶  ' : '▣  ') + txt,
            -x + 18,
            bar ? 0 : -y - 28,
            bar ? dark : white,
            sz * 0.83,
            face || 'Consolas',
            'bold',
            'left',
            2 * x - 120
          );
          if (!bar) {
            for (let j = 0; j < 2; j++) {
              rect(x - 44 - j * 42, -y - 46, 34, 34, grey);
              label(j ? '–' : '×', x - 27 - j * 42, -y - 28, dark, 31);
            }
          }
        }
      } else if (k === 3) {
        if (bar) {
          rect(-x, -y, x * 2, y * 2, host ? '#11211eed' : '#13221f');
          rect(-x, -y, 10, 2 * y, acc);
          label(
            txt,
            -x + 34,
            0,
            white,
            sz * (host ? 1.15 : 0.84),
            face || 'Consolas',
            '500',
            'left',
            2 * x - 45
          );
        } else {
          outline('#ffffff55', 2);
          for (let m of [-1, 1])
            for (let n of [-1, 1]) {
              line(x * m, y * n, (x - 66) * m, y * n, acc, th);
              line(x * m, y * n, x * m, (y - 66) * n, acc, th);
            }
          if (!hide) {
            dot(-x + 46, -y + 52, 10 + 2 * Math.sin(t * tau), '#ff523d');
            label(
              'REC    /    ' + txt,
              -x + 74,
              -y + 53,
              white,
              30,
              face || 'Consolas',
              'bold',
              'left',
              2 * x - 108
            );
          }
        }
      } else if (k === 4) {
        let ink = l.edge || '#27211e';
        if (bar) {
          label(
            txt,
            -x,
            0,
            host ? ink : acc,
            sz * (host ? 2.3 : 1.13),
            face || 'Georgia',
            host ? 'italic 400' : '400',
            'left',
            2 * x
          );
          if (host) line(-x, y + 12, x, y + 12, ink, 3);
        } else {
          outline(ink, th * 0.52);
          if (!hide) {
            line(-x, y + 76, x, y + 76, acc, 3);
            label(txt, -x, y + 39, ink, sz, face || 'Georgia', '400', 'left');
            label(
              role === 'Guest' ? 'II' : 'I',
              x,
              y + 39,
              acc,
              sz,
              'Georgia',
              'italic 400',
              'right'
            );
          }
        }
      } else if (k === 5) {
        if (bar) {
          rect(-x, -y, x * 2, y * 2, role === 'Position' || host ? acc : '#2e3238');
          rect(-x, -y, 9, y * 2, white);
          label(
            txt,
            -x + 26,
            0,
            white,
            sz * (y > 45 ? 1.4 : 0.96),
            face || 'Arial',
            'italic 900',
            'left',
            2 * x - 42
          );
        } else {
          outline('#5f646a', th);
          for (let j = 0; j < 12; j++) rect(-x + j * 19, -y - 14, 15, 10, j < 7 ? acc : '#aaa');
          if (!hide) {
            rect(-x, y - 32, Math.min(x * 2, 335), 59, dark);
            label(
              txt,
              -x + 12,
              y - 1,
              white,
              sz * 0.79,
              face || 'Consolas',
              'bold',
              'left',
              Math.min(x * 2 - 20, 300)
            );
          }
        }
      } else if (k === 6) {
        if (bar) {
          for (let m of [-1, 1]) {
            line(m * x, -y, m * x * 0.5, -y, acc, 2);
            line(m * x, y, m * x * 0.5, y, acc, 2);
            label('✦', m * (x - 20), 0, acc, 37);
          }
          label(
            txt,
            0,
            0,
            acc,
            sz * (host ? 1.52 : 0.91),
            face || 'Georgia',
            '400',
            'center',
            2 * x - 100
          );
        } else {
          outline(acc, th * 0.65);
          outline(acc, 2, 14);
          for (let m of [-1, 1])
            for (let n of [-1, 1]) {
              g.save();
              g.translate(x * m, y * n);
              g.scale(-m, -n);
              for (let j = 0; j < 3; j++) {
                g.beginPath();
                g.ellipse(33 + j * 16, 12 + j * 11, 70, 16, -0.6, 0, tau);
                g.strokeStyle = acc;
                g.lineWidth = 2;
                g.stroke();
              }
              dot(0, 0, 23, '#081c1d');
              label('✦', 0, 0, acc, 48);
              g.restore();
            }
          if (!hide) {
            rect(-183, y - 34, 366, 68, '#081c1d');
            label(txt, 0, y, acc, sz, face || 'Georgia', '400', 'center', 336);
          }
        }
      } else if (k === 7) {
        if (bar) {
          rect(-x, -y, x * 2, y * 2, role === 'Live' ? '#dc2031' : host ? white : acc);
          label(
            txt,
            -x + 36,
            0,
            host ? dark : white,
            sz * (host ? 1.8 : role === 'Live' ? 1.45 : 1),
            face || 'Arial',
            '900',
            'left',
            2 * x - 65
          );
        } else {
          outline(white, th);
          if (!hide) {
            rect(-x, y - 65, Math.min(x * 2, 440), 65, acc);
            label(
              txt,
              -x + 24,
              y - 33,
              white,
              sz * 0.85,
              face || 'Arial',
              'bold',
              'left',
              Math.min(x * 2 - 32, 390)
            );
          }
        }
      } else {
        if (bar) {
          if (role === 'Show') {
            rect(-x, -y, 2 * x, 2 * y, acc, y);
            dot(-x + 51, 0, 14, white);
          }
          label(
            txt,
            host ? -x : 0,
            0,
            white,
            sz * (host ? 2.25 : 1.03),
            face || 'Segoe UI',
            '800',
            host ? 'left' : 'center'
          );
        } else {
          outline(role === 'Guest' ? '#bfadff' : acc, th + 5);
          if (!hide) {
            rect(
              -x + 23,
              y - 49,
              Math.min(x * 2 - 40, 405),
              82,
              role === 'Guest' ? '#bfadff' : acc,
              41
            );
            label(
              txt,
              -x + 62,
              y - 8,
              dark,
              sz,
              face || 'Segoe UI',
              'bold',
              'left',
              Math.min(x * 2 - 89, 328)
            );
          }
        }
      }

      g.restore();
      continue;
    }
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.font = font(l, k);
    let txt = l.txt.replace('@channel', user),
      width = 1570;
    g.lineWidth = l.stroke ?? l.size * 0.073;
    g.strokeStyle = edge;
    g.shadowColor = '#010414';
    g.shadowBlur = ((l.glow ?? 16) * el.width) / 1920;
    if (l.stroke !== 0) g.strokeText(txt, 0, 5, width);
    g.shadowBlur = 0;
    g.fillStyle = l.ink || c;
    g.fillText(txt, 0, 0, width);
    g.restore();
  }
  if (safe) {
    g.save();
    g.setLineDash([14, 12]);
    g.strokeStyle = 'white';
    g.lineWidth = 2;
    g.strokeRect(96, 54, 1728, 972);
    g.restore();
  }
}

export { attrs, pose, dims, rot, draw };
