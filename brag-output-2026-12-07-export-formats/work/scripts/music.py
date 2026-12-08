"""Original soundtrack, synthesized from scratch: 120 BPM, D major-ish lift,
25 s. Drums, bass, pad, pluck and UI ticks share one beat grid from frame 0.
Usage: music.py out.wav clicks.json"""
import json, sys, wave
import numpy as np

SR = 44100; DUR = 25.0; BPM = 120; BEAT = 60 / BPM
N = int(SR * DUR); t = np.arange(N) / SR
out = np.zeros((N, 2))
rng = np.random.default_rng(11)


def add(sig, start, gain=1.0, pan=0.0):
    i = int(round(start * SR))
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


def midi(m): return 440 * 2 ** ((m - 69) / 12)


# D - Bm - G - A, one bar (2 s) each
PROG = [(50, [62, 66, 69]), (47, [59, 62, 66]), (43, [59, 62, 67]), (45, [61, 64, 69])]

# pad, whole piece
for bar in range(int(DUR / 2) + 1):
    root, tri = PROG[bar % 4]
    n = int(2.0 * SR); tt = np.arange(n) / SR
    chord = np.zeros(n)
    for m in tri:
        for det in (-0.07, 0.07):
            f = midi(m) * 2 ** (det / 12)
            chord += np.sin(2 * np.pi * f * tt) * 0.5 + 0.15 * np.sin(4 * np.pi * f * tt)
    e = np.minimum(1, tt / 0.3) * np.minimum(1, (2.0 - tt) / 0.3 + 0.2)
    sig = chord * e * 0.045 * min(1.0, (bar * 2.0 + 0.5) / 2.0)
    add(sig, bar * 2.0, 1.0, -0.15)
    add(np.roll(sig, 280), bar * 2.0, 1.0, 0.15)

# kick: soft from 3.0 s (Export), full from 7.5 (framing), breath at 18.0-18.5, full in the final
kn = int(0.4 * SR); kt = np.arange(kn) / SR
freq = 46 + 80 * np.exp(-kt * 32)
kick = np.sin(2 * np.pi * np.cumsum(freq) / SR) * np.exp(-kt * 9)
b = 3.0
while b < 24.0:
    g = 0.32 if b < 7.5 else 0.5
    if 18.0 <= b < 18.5: g = 0.0
    add(kick, b, g)
    b += BEAT

# hats off-beat from 7.5
hn = int(0.05 * SR)
hat = np.diff(np.concatenate([[0], rng.standard_normal(hn) * np.exp(-np.arange(hn) / (0.010 * SR))]))
b = 7.5 + BEAT / 2; k = 0
while b < 24.0:
    if not (18.0 <= b < 18.5):
        add(hat, b, 0.035 if k % 2 else 0.025, pan=0.3 if k % 2 else -0.3)
    b += BEAT; k += 1

# bass eighths from 3.0
for bar in range(1, 13):
    root, _ = PROG[bar % 4]
    f = midi(root - 12)
    for e8 in range(4):
        st = bar * 2.0 + e8 * 0.5
        if st < 3.0 or st >= 24.0 or 18.0 <= st < 18.5: continue
        n = int(0.42 * SR); tt = np.arange(n) / SR
        saw = 2 * ((f * tt) % 1) - 1
        sig = (0.6 * np.sin(2 * np.pi * f * tt) + 0.22 * saw) * env(n, 0.005, 0.17)
        add(sig, st, 0.15)

# pluck arp (16ths) in the final comparison
step = BEAT / 4; s = 18.5; k = 0
while s < 24.0:
    _, tri = PROG[int(s // 2) % 4]
    m = tri[[0, 1, 2, 1][k % 4]] + 12
    n = int(0.22 * SR); tt = np.arange(n) / SR
    f = midi(m)
    sig = (np.sin(2 * np.pi * f * tt) + 0.3 * np.sin(6 * np.pi * f * tt) * np.exp(-tt * 30)) * env(n, 0.002, 0.07)
    add(sig, s, 0.03, pan=0.25 * np.sin(k))
    s += step; k += 1


def whoosh(dur):
    n = int(dur * SR); x = rng.standard_normal(n)
    x = np.convolve(x, np.ones(48) / 48, mode='same')
    return x * np.sin(np.linspace(0, np.pi, n)) ** 2


for tw in (2.5, 7.0, 18.0):
    add(whoosh(0.5), tw, 0.06)

# UI ticks at every on-screen click, tuned to the key (A5)
tn = int(0.05 * SR); tt = np.arange(tn) / SR
tick = (np.sin(2 * np.pi * midi(81) * tt) * 0.6 + rng.standard_normal(tn) * 0.12) * np.exp(-tt * 150)
for c in json.load(open(sys.argv[2])):
    add(tick, c, 0.045)

# ring-out on the last downbeat
n = int(2.0 * SR); tt = np.arange(n) / SR
ring = sum(np.sin(2 * np.pi * midi(m) * tt) for m in (62, 66, 69, 74)) * np.exp(-tt * 1.4)
add(ring, 24.0, 0.04)

out = np.tanh(out * 1.3) / 1.3
fade = np.ones(N); fade[: int(0.03 * SR)] = np.linspace(0, 1, int(0.03 * SR))
fo = int(0.8 * SR); fade[-fo:] = np.linspace(1, 0, fo) ** 1.5
out *= fade[:, None]
out /= np.max(np.abs(out)) / 0.85
with wave.open(sys.argv[1], 'wb') as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR)
    w.writeframes((out * 32767).astype('<i2').tobytes())
print('wrote', sys.argv[1])
