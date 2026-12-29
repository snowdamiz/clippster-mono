"""Original soundtrack, synthesised from scratch: 120 BPM, A minor (Am F C G), 29.5 s.
Drums, bass, pad, arp, whooshes and UI ticks share one beat grid counted from frame 0.
UI ticks land on the film's click times, which are all on the 1/16-note grid (0.125 s).
Usage: music.py OUT.wav"""
import os, sys, wave
import numpy as np
from scipy.signal import lfilter

sys.path.insert(0, os.path.dirname(__file__))
import compose

SR = 44100; DUR = compose.DUR; BEAT = 0.5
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


def lp(x, fc):
    a = np.exp(-2 * np.pi * fc / SR)
    return lfilter([1 - a], [1, -a], x)


def midi(m): return 440 * 2 ** ((m - 69) / 12)


PROG = [(57, [57, 60, 64]), (53, [53, 57, 60]), (48, [55, 60, 64]), (55, [55, 59, 62])]
END_DRUMS = 26.5

# pad
pad = np.zeros(N)
for bar in range(int(DUR / 2) + 1):
    _, tri = PROG[bar % 4]
    n = int(2.0 * SR); tt = np.arange(n) / SR
    ch = sum(np.sin(2 * np.pi * midi(m + 12) * 2 ** (d / 12) * tt) * 0.5 + 0.15 * np.sin(4 * np.pi * midi(m + 12) * tt)
             for m in tri for d in (-0.08, 0.08))
    e = np.minimum(1, tt / 0.3) * np.minimum(1, (2.0 - tt) / 0.3 + 0.2)
    i = bar * 2 * SR; seg = (ch * e)[: max(0, N - i)]
    pad[i:i + len(seg)] += seg
pad = lp(pad, 2400) * 0.05 * np.clip(t / 1.5, 0, 1)
out += np.stack([pad, np.roll(pad, 330)], 1)

# kick on every beat 2.5 -> END_DRUMS (lighter under the recording time-lapse is not needed: keep steady)
kn = int(0.4 * SR); kt = np.arange(kn) / SR
fr = 45 + 85 * np.exp(-kt * 30)
kick = np.sin(2 * np.pi * np.cumsum(fr) / SR) * np.exp(-kt * 9) + 0.25 * np.sin(2 * np.pi * np.cumsum(fr * 2) / SR) * np.exp(-kt * 40)
b = 2.5
while b < END_DRUMS:
    add(kick, b, 0.5); b += BEAT

# clap on 2 and 4 from 6.5
cn = int(0.18 * SR); ct = np.arange(cn) / SR
clap = lfilter([1, -1], [1, -0.6], rng.standard_normal(cn)) * (np.exp(-ct * 30) + 0.4 * np.exp(-((ct - 0.012) * 300) ** 2))
b = 6.5
while b < END_DRUMS:
    add(clap, b, 0.05, 0.1); b += 1.0

# hats on off-beats from 4.0
hn = int(0.05 * SR)
hat = np.diff(np.concatenate([[0], rng.standard_normal(hn) * np.exp(-np.arange(hn) / (0.01 * SR))]))
b = 4.0 + BEAT / 2; k = 0
while b < END_DRUMS:
    add(hat, b, 0.035 if k % 2 else 0.025, 0.3 if k % 2 else -0.3); b += BEAT; k += 1

# bass eighths from 2.5
for bar in range(1, int(DUR / 2)):
    root, _ = PROG[bar % 4]; f = midi(root - 12)
    for e8 in range(4):
        st = bar * 2.0 + e8 * 0.5
        if st < 2.5 or st >= END_DRUMS: continue
        n = int(0.42 * SR); tt = np.arange(n) / SR
        sig = (0.6 * np.sin(2 * np.pi * f * tt) + 0.22 * (2 * ((f * tt) % 1) - 1)) * env(n, 0.005, 0.17)
        add(lp(sig, 900), st, 0.2)

# arp 16ths from 12.0 (template + record)
s = 12.0; k = 0
while s < END_DRUMS:
    _, tri = PROG[int(s // 2) % 4]
    m = tri[[0, 1, 2, 1][k % 4]] + 24
    n = int(0.2 * SR); tt = np.arange(n) / SR; f = midi(m)
    sig = (np.sin(2 * np.pi * f * tt) + 0.25 * np.sin(6 * np.pi * f * tt) * np.exp(-tt * 30)) * env(n, 0.002, 0.07)
    add(sig, s, 0.03, 0.25 * np.sin(k)); s += 0.125; k += 1


def whoosh(d):
    n = int(d * SR); x = lp(rng.standard_normal(n), 1800)
    return x * np.sin(np.linspace(0, np.pi, n)) ** 2


for tw in (2.0, 3.75, 6.75, 9.5, 12.25, 23.0, 25.25, 26.5):
    add(whoosh(0.5), tw - 0.25, 0.10)

# UI ticks (pitched to A), soft, at every real click in the film
tn = int(0.05 * SR); tt = np.arange(tn) / SR
tick = (np.sin(2 * np.pi * midi(81) * tt) * 0.6 + lp(rng.standard_normal(tn), 4000) * 0.2) * np.exp(-tt * 140)
for c in compose.CLICKS:
    add(tick, c[0], 0.06)
# record start / stop accents
for tc, m in ((16.0, 69), (20.75, 64)):
    n = int(0.6 * SR); tt = np.arange(n) / SR
    add(np.sin(2 * np.pi * midi(m + 12) * tt) * np.exp(-tt * 6), tc, 0.05)

# final chord ring-out
n = int(3.0 * SR); tt = np.arange(n) / SR
ring = sum(np.sin(2 * np.pi * midi(m + 12) * tt) for m in (57, 60, 64, 69)) * np.exp(-tt * 1.0)
add(ring, 26.5, 0.05)

out = np.tanh(out * 1.3) / 1.3
fade = np.ones(N); fade[: int(0.03 * SR)] = np.linspace(0, 1, int(0.03 * SR))
fo = int(1.0 * SR); fade[-fo:] = np.linspace(1, 0, fo) ** 1.5
out *= fade[:, None]
out /= np.max(np.abs(out)) / 0.89
with wave.open(sys.argv[1], 'wb') as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((out * 32767).astype('<i2').tobytes())
print('wrote', sys.argv[1], 'clicks', [c[0] for c in compose.CLICKS])
