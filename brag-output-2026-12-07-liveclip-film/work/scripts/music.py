"""Original soundtrack, synthesized from scratch: 120 BPM, A minor, 35 s.
Drums, bass, pad, arp and UI ticks share one beat grid counted from frame 0."""
import numpy as np, json, sys, wave, os
SR = 44100; DUR = 35.0; BPM = 120; BEAT = 60 / BPM
N = int(SR * DUR); t = np.arange(N) / SR
out = np.zeros((N, 2))
rng = np.random.default_rng(7)

def add(sig, start, gain=1.0, pan=0.0):
    i = int(start * SR)
    if i >= N: return
    sig = sig[: N - i]
    l = np.cos((pan + 1) * np.pi / 4); r = np.sin((pan + 1) * np.pi / 4)
    out[i:i + len(sig), 0] += sig * gain * l
    out[i:i + len(sig), 1] += sig * gain * r

def env(n, a, d):
    e = np.ones(n); ai = int(a * SR)
    if ai: e[:ai] = np.linspace(0, 1, ai)
    e[ai:] *= np.exp(-np.arange(n - ai) / (d * SR))
    return e

def lp(x, cutoff):
    a = np.exp(-2 * np.pi * cutoff / SR); y = np.zeros_like(x); s = 0.0
    for k in range(len(x)):
        s = (1 - a) * x[k] + a * s; y[k] = s
    return y

def lp_fast(x, cutoff, passes=2):
    # one-pole via cumulative filter using scipy-free trick: process in numpy with lfilter-like recurrence
    from math import exp
    a = exp(-2 * np.pi * cutoff / SR)
    y = x.copy()
    for _ in range(passes):
        z = np.empty_like(y); s = 0.0
        # vectorized recurrence is not trivial; chunk-loop in python is fine for short signals
        for k in range(len(y)):
            s = (1 - a) * y[k] + a * s; z[k] = s
        y = z
    return y

def midi(m): return 440 * 2 ** ((m - 69) / 12)

# chord progression per bar (2 s): Am F C G  (roots + triads)
PROG = [(57, [57, 60, 64]), (53, [53, 57, 60]), (48, [55, 60, 64]), (55, [55, 59, 62])]

# ── pad (whole piece, swells in) ──
pad = np.zeros(N)
for bar in range(int(DUR / 2) + 1):
    root, tri = PROG[bar % 4]
    s0 = bar * 2.0; n = int(2.0 * SR)
    tt = np.arange(n) / SR
    chord = np.zeros(n)
    for m in tri:
        for det in (-0.08, 0.08):
            f = midi(m + 12) * 2 ** (det / 12)
            chord += np.sin(2 * np.pi * f * tt) * 0.5 + 0.18 * np.sin(4 * np.pi * f * tt)
    e = np.minimum(1, tt / 0.35) * np.minimum(1, (2.0 - tt) / 0.35 + 0.15)
    i = int(s0 * SR); seg = (chord * e)[: N - i]
    pad[i:i + len(seg)] += seg
pad *= 0.05 * np.clip(t / 2.0, 0, 1)
add_pad = np.stack([pad, np.roll(pad, 300)], 1)
out += add_pad

# ── kick (from 2.0 s), 4 on the floor, drops out under the compression card & end ──
kn = int(0.4 * SR); kt = np.arange(kn) / SR
freq = 45 + 85 * np.exp(-kt * 30)
kick = np.sin(2 * np.pi * np.cumsum(freq) / SR) * np.exp(-kt * 9)
kick += 0.3 * np.sin(2 * np.pi * np.cumsum(freq * 2) / SR) * np.exp(-kt * 40)
b = 2.0
while b < 33.0:
    g = 0.55 if not (7.0 <= b < 9.0) else 0.25
    add(kick, b, g)
    b += BEAT

# ── hats: 8ths off-beat from 4.0 s ──
hn = int(0.06 * SR)
hat_raw = rng.standard_normal(hn) * np.exp(-np.arange(hn) / (0.012 * SR))
hat = np.diff(np.concatenate([[0], hat_raw]))  # crude high-pass
b = 4.0 + BEAT / 2
k = 0
while b < 32.5:
    add(hat, b, 0.045 if k % 2 else 0.03, pan=0.3 if k % 2 else -0.3)
    b += BEAT; k += 1

# ── bass: root eighths from 2.0 s ──
for bar in range(1, int(33 / 2)):
    root, _ = PROG[bar % 4]
    f = midi(root - 12)
    for e8 in range(4):
        st = bar * 2.0 + e8 * 0.5
        if st < 2.0 or st >= 33.0: continue
        n = int(0.42 * SR); tt = np.arange(n) / SR
        saw = 2 * ((f * tt) % 1) - 1
        sig = (0.6 * np.sin(2 * np.pi * f * tt) + 0.25 * saw) * env(n, 0.005, 0.18)
        add(sig, st, 0.16)

# ── arp: 16th plucks from 9.0 s ──
step = BEAT / 4; s = 9.0; k = 0
while s < 31.5:
    bar = int(s // 2); _, tri = PROG[bar % 4]
    m = tri[[0, 1, 2, 1][k % 4]] + 24
    n = int(0.22 * SR); tt = np.arange(n) / SR
    f = midi(m)
    sig = (np.sin(2 * np.pi * f * tt) + 0.3 * np.sin(6 * np.pi * f * tt) * np.exp(-tt * 30)) * env(n, 0.002, 0.07)
    add(sig, s, 0.035, pan=0.25 * np.sin(k))
    s += step; k += 1

# ── whooshes into big moves (filtered noise swell, in the same space) ──
def whoosh(dur):
    n = int(dur * SR); x = rng.standard_normal(n)
    x = np.convolve(x, np.ones(40) / 40, mode='same')
    e = np.sin(np.linspace(0, np.pi, n)) ** 2
    return x * e
for tw in (1.6, 6.6, 10.6, 23.6, 31.1):
    add(whoosh(0.5), tw, 0.07)

# ── UI ticks at each real click ──
tn = int(0.05 * SR); tt = np.arange(tn) / SR
tick = (np.sin(2 * np.pi * midi(81) * tt) * 0.6 + rng.standard_normal(tn) * 0.15) * np.exp(-tt * 140)
for c in json.load(open(sys.argv[2])):
    add(tick, c, 0.05)

# ── final chord ring-out ──
n = int(3.0 * SR); tt = np.arange(n) / SR
ring = sum(np.sin(2 * np.pi * midi(m + 12) * tt) for m in (57, 60, 64, 69)) * np.exp(-tt * 1.1)
add(ring, 33.0, 0.05)

# master: gentle saturation, fades, normalize
out = np.tanh(out * 1.4) / 1.4
fade = np.ones(N); fade[: int(0.05 * SR)] = np.linspace(0, 1, int(0.05 * SR))
fo = int(1.2 * SR); fade[-fo:] = np.linspace(1, 0, fo) ** 1.5
out *= fade[:, None]
out /= np.max(np.abs(out)) / 0.89
pcm = (out * 32767).astype('<i2')
with wave.open(sys.argv[1], 'wb') as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes(pcm.tobytes())
print('wrote', sys.argv[1])
