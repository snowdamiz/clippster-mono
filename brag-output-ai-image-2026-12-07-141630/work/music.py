"""Original soundtrack for the brag film: 120 BPM, A minor-ish (Fmaj7 - Am7 - Cmaj7 - G6), 25 s.
Every event is placed on the 1/8-note grid counted from frame 0 (beat = 0.5 s)."""
import numpy as np, wave

SR = 48000
DUR = 25.0
BPM = 120
BEAT = 60 / BPM
N = int(SR * DUR)
mix = np.zeros((N, 2))

def midi(n): return 440 * 2 ** ((n - 69) / 12)

def add(sig, t0, gain=1.0, pan=0.0):
    i = int(round(t0 * SR))
    if i >= N: return
    sig = sig[: N - i]
    l = np.cos((pan + 1) * np.pi / 4); r = np.sin((pan + 1) * np.pi / 4)
    mix[i:i + len(sig), 0] += sig * gain * l * 1.414
    mix[i:i + len(sig), 1] += sig * gain * r * 1.414

def env_adsr(n, a, d, s, r, sus_len):
    A = int(a * SR); D = int(d * SR); S = int(sus_len * SR); R = int(r * SR)
    e = np.concatenate([np.linspace(0, 1, A, False), np.linspace(1, s, D, False), np.full(S, s), np.linspace(s, 0, R)])
    return e[:n] if len(e) >= n else np.pad(e, (0, n - len(e)))

def pad(notes, dur, gain=0.12):
    n = int((dur + 0.8) * SR); t = np.arange(n) / SR
    sig = np.zeros(n)
    for k, m in enumerate(notes):
        f = midi(m)
        for det in (-0.07, 0.0, 0.07):
            ph = np.random.rand() * 6.28
            sig += np.sin(2 * np.pi * f * (1 + det / 100) * t + ph) * 0.5 + 0.18 * np.sin(2 * np.pi * 2 * f * t + ph)
    # gentle low-pass via moving average
    k = 24; sig = np.convolve(sig, np.ones(k) / k, mode='same')
    return sig * env_adsr(n, 0.35, 0.3, 0.8, 0.8, dur - 0.65) * gain / len(notes)

def kick():
    n = int(0.35 * SR); t = np.arange(n) / SR
    f = 48 + 90 * np.exp(-t * 28)
    ph = 2 * np.pi * np.cumsum(f) / SR
    return np.sin(ph) * np.exp(-t * 9)

def hat(open_=False):
    n = int((0.12 if open_ else 0.05) * SR)
    x = np.random.randn(n); x = x - np.convolve(x, np.ones(6) / 6, 'same')
    return x * np.exp(-np.arange(n) / SR * (25 if open_ else 70)) * 0.5

def snap():
    n = int(0.18 * SR); t = np.arange(n) / SR
    x = np.random.randn(n); x = np.convolve(x, np.ones(3) / 3, 'same')
    return (x * 0.6 + np.sin(2 * np.pi * 190 * t) * 0.5) * np.exp(-t * 22)

def bass(m, dur):
    n = int(dur * SR); t = np.arange(n) / SR; f = midi(m)
    s = np.sin(2 * np.pi * f * t) + 0.25 * np.sin(2 * np.pi * 2 * f * t)
    return s * env_adsr(n, 0.01, 0.1, 0.7, 0.08, dur - 0.2)

def pluck(m, dur=0.4):
    n = int(dur * SR); t = np.arange(n) / SR; f = midi(m)
    s = np.sin(2 * np.pi * f * t) + 0.3 * np.sin(2 * np.pi * 3 * f * t) * np.exp(-t * 20)
    return s * np.exp(-t * 7)

def shimmer(root, dur=1.2):
    n = int(dur * SR); t = np.arange(n) / SR; s = np.zeros(n)
    for k, m in enumerate([root + 24, root + 31, root + 36, root + 43]):
        d = int(k * 0.0625 * SR)  # 1/32 steps (on grid)
        tt = t[: n - d]
        s[d:] += np.sin(2 * np.pi * midi(m) * tt) * np.exp(-tt * 3.2) * 0.25
    return s

def whoosh(dur=0.5):
    n = int(dur * SR); x = np.random.randn(n)
    x = np.convolve(x, np.ones(40) / 40, 'same')
    e = np.sin(np.linspace(0, np.pi, n)) ** 2
    return x * e * 2.2

np.random.seed(7)
chords = [  # 2 bars of 4 beats = 4 s per chord? use 1 bar (2 s) each
    ([53, 57, 60, 64], 41),  # Fmaj7
    ([57, 60, 64, 67], 45),  # Am7
    ([48, 52, 55, 59], 36),  # Cmaj7
    ([55, 59, 62, 64], 43),  # G6
]
BAR = 4 * BEAT
nbars = int(DUR / BAR) + 1
for b in range(nbars):
    t0 = b * BAR
    notes, root = chords[b % 4]
    if t0 >= 24.0: break
    add(pad(notes, BAR), t0, 0.9 if t0 < 23.5 else 0.7, 0)
    if 2.0 <= t0 < 23.5:
        for step in range(8):
            ts = t0 + step * BEAT / 2
            if ts >= 23.5: break
            m = root + [12, 19, 24, 19, 16, 19, 24, 28][step]
            add(pluck(m + 12), ts, 0.05, -0.35 if step % 2 else 0.35)
        add(bass(root - 12 + 12, BEAT * 1.5), t0, 0.22)
        add(bass(root - 12 + 12, BEAT * 0.9), t0 + 2 * BEAT, 0.2)
        add(bass(root - 12 + 19, BEAT * 0.9), t0 + 3 * BEAT, 0.16)

# drums from 2.0 s to 23.5 s
t = 2.0
while t < 23.5 - 1e-6:
    beat_i = int(round((t - 2.0) / BEAT))
    add(kick(), t, 0.55)
    if beat_i % 2 == 1: add(snap(), t, 0.14, 0.1)
    add(hat(), t + BEAT / 2, 0.06, 0.4)
    if beat_i % 4 == 3: add(hat(True), t + BEAT / 2, 0.05, -0.3)
    t += BEAT

# effects on the grid
for tc in [4.0, 8.5, 11.5, 14.5, 21.0]:
    add(whoosh(0.5), tc - 0.25, 0.05, 0)
add(shimmer(57), 0.0, 0.18)
add(shimmer(57), 11.5, 0.22)   # first image reveal
add(shimmer(60), 19.5, 0.22)   # revised image reveal
add(shimmer(53), 22.5, 0.12)   # saved
add(shimmer(57, 1.8), 24.0, 0.2)  # end card

# final ring-out and fade
fade = np.ones(N); fs = int(24.0 * SR); fade[fs:] = np.linspace(1, 0, N - fs) ** 1.5
mix *= fade[:, None]
fi = int(0.02 * SR); mix[:fi] *= np.linspace(0, 1, fi)[:, None]
# soft-clip master
mix = np.tanh(mix * 1.6) / np.tanh(1.6)
peak = np.max(np.abs(mix)); mix = mix / peak * 0.89
with wave.open('/home/claude/brag/work/music.wav', 'wb') as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR)
    w.writeframes((mix * 32767).astype(np.int16).tobytes())
print('ok', peak)
