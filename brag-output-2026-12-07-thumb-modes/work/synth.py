"""Original soundtrack + UI sound design for the film, synthesized on one 120 BPM grid.
B minor (Bm–G–D–A); resolves to D major on the end card. Output: 48 kHz stereo WAV."""
import json, sys
import numpy as np
from scipy.signal import butter, sosfilt
from scipy.io import wavfile

SR = 48000
DUR = 30.0
N = int(SR * DUR)
F = json.load(open(sys.argv[1]))
OUT = sys.argv[2]
rng = np.random.default_rng(7)
BEAT = 0.5

L = np.zeros(N); R = np.zeros(N)

def midi(m): return 440.0 * 2 ** ((m - 69) / 12)

def add(sig, t, gain=1.0, pan=0.0):
    i = int(round(t * SR))
    if i >= N: return
    sig = sig[: N - i]
    l = gain * np.sqrt(0.5 * (1 - pan)); r = gain * np.sqrt(0.5 * (1 + pan))
    L[i:i + len(sig)] += sig * l; R[i:i + len(sig)] += sig * r

def env(n, a=0.005, d=0.2, s=0.0, sus=0.0, rel=0.05):
    t = np.arange(n) / SR
    e = np.where(t < a, t / max(a, 1e-6), 1.0)
    dec = s + (1 - s) * np.exp(-(t - a) / max(d, 1e-6))
    e = np.where(t >= a, dec, e)
    if sus > 0:
        e = np.where(t > a + sus, e * np.exp(-(t - a - sus) / rel), e)
    return e

def lp(x, f, order=2):
    return sosfilt(butter(order, f / (SR / 2), "low", output="sos"), x)
def hp(x, f, order=2):
    return sosfilt(butter(order, f / (SR / 2), "high", output="sos"), x)
def bp(x, lo, hi, order=2):
    return sosfilt(butter(order, [lo / (SR / 2), hi / (SR / 2)], "band", output="sos"), x)

def saw(f, n, detune=0.0):
    t = np.arange(n) / SR
    out = np.zeros(n)
    for d in (-detune, 0, detune):
        ph = (t * f * (1 + d)) % 1.0
        out += 2 * ph - 1
    return out / 3

# chords (MIDI) — Bm, G, D, A
CH = {"Bm": [47, 54, 59, 62, 66], "G": [43, 50, 55, 59, 62], "D": [50, 57, 62, 66, 69], "A": [45, 52, 57, 61, 64]}
PROG = ["Bm", "G", "D", "A"]
def chord_at(t):
    if t >= 26.75: return "D"
    return PROG[int(t // 2) % 4]

# ---------------------------------------------------------------- pad
for bar in range(15):
    t0 = bar * 2.0
    name = chord_at(t0 + 0.01)
    length = 2.0 if t0 + 2.0 <= 26.75 else 26.75 - t0
    if length <= 0: continue
    n = int((length + 0.6) * SR)
    sig = np.zeros(n)
    for m in CH[name][1:]:
        sig += saw(midi(m), n, detune=0.004)
    sig = lp(sig, 1300 + 400 * (bar % 2))
    e = env(n, a=0.25, d=10, s=1.0, sus=length, rel=0.35)
    add(sig * e, t0, gain=0.065 if t0 < 2 else 0.085, pan=0.0)
# end-card chord: D major, long ring
n = int(3.25 * SR)
sig = np.zeros(n)
for m in [50, 57, 62, 66, 69, 74]:
    sig += saw(midi(m), n, detune=0.005)
sig = lp(sig, 1600) * env(n, a=0.08, d=10, s=1.0, sus=2.2, rel=0.5)
add(sig, 26.75, gain=0.085)
# bell on the end hit
for m, g in [(74, 0.06), (78, 0.04), (81, 0.03)]:
    nn = int(2.5 * SR); tt = np.arange(nn) / SR
    b = (np.sin(2 * np.pi * midi(m) * tt) + 0.3 * np.sin(2 * np.pi * midi(m) * 2.01 * tt)) * np.exp(-tt / 0.9)
    add(b, 26.75, gain=g, pan=0.15)

# ---------------------------------------------------------------- drums
def kick():
    n = int(0.35 * SR); t = np.arange(n) / SR
    f = 45 + 85 * np.exp(-t / 0.035)
    ph = 2 * np.pi * np.cumsum(f) / SR
    return np.sin(ph) * np.exp(-t / 0.12)
def clap():
    n = int(0.25 * SR)
    x = bp(rng.standard_normal(n), 900, 4200) * np.exp(-np.arange(n) / SR / 0.06)
    return x
def hat():
    n = int(0.06 * SR)
    return hp(rng.standard_normal(n), 7000) * np.exp(-np.arange(n) / SR / 0.012)

KICK, CLAP = kick(), clap()
for b in range(int(26.75 / BEAT)):
    t = b * BEAT
    if t >= 2.0 and b % 2 == 0:
        add(KICK, t, gain=0.28)
    if t >= 4.75 and b % 2 == 1:
        add(CLAP, t, gain=0.075, pan=0.05)
    if t >= 4.75:
        add(hat(), t + 0.25, gain=0.035, pan=-0.25)
add(KICK, 26.75, gain=0.5)

# ---------------------------------------------------------------- bass (8th pulse)
for k in range(int(26.75 / 0.25)):
    t = k * 0.25
    if t < 4.75: continue
    root = CH[chord_at(t + 0.01)][0] - 12
    n = int(0.22 * SR); tt = np.arange(n) / SR
    s = np.sin(2 * np.pi * midi(root) * tt) + 0.25 * lp(saw(midi(root), n), 600)
    add(s * env(n, a=0.004, d=0.12), t, gain=0.16 if k % 2 == 0 else 0.11)
nn = int(3.0 * SR); tt = np.arange(nn) / SR
add(np.sin(2 * np.pi * midi(38) * tt) * env(nn, a=0.01, d=1.2), 26.75, gain=0.22)

# ---------------------------------------------------------------- pluck arp (16ths) in the Editable half
def pluck(m, n):
    tt = np.arange(n) / SR
    return lp(saw(midi(m), n), 2600) * np.exp(-tt / 0.09)
for k in range(int(14.75 / 0.125), int(26.75 / 0.125)):
    t = k * 0.125
    tones = CH[chord_at(t + 0.01)][2:] + [CH[chord_at(t + 0.01)][2] + 12]
    m = tones[k % len(tones)] + 12
    add(pluck(m, int(0.18 * SR)), t, gain=0.028, pan=0.3 if k % 2 else -0.3)

# ---------------------------------------------------------------- generation shimmer (rising arp + swell)
for (a, b) in [(8.5, 9.5), (16.25, 16.75)]:
    steps = int((b - a) / 0.0625)
    for k in range(steps):
        t = a + k * 0.0625
        tones = CH[chord_at(t + 0.01)][1:]
        m = tones[k % len(tones)] + 24
        nn = int(0.12 * SR); tt = np.arange(nn) / SR
        add(np.sin(2 * np.pi * midi(m) * tt) * np.exp(-tt / 0.05), t, gain=0.012 + 0.02 * k / steps, pan=0.2)
    nn = int((b - a) * SR)
    sw = bp(rng.standard_normal(nn), 2500, 9000) * np.linspace(0, 1, nn) ** 2
    add(sw, a, gain=0.03)

# ---------------------------------------------------------------- transitions: one-beat swell into the cut
for (t_cut, g) in [(12.25, 0.07), (18.75, 0.045), (26.75, 0.08)]:
    nn = int(BEAT * SR)
    x = rng.standard_normal(nn)
    x = bp(x, 400, 6000) * (np.linspace(0, 1, nn) ** 2.2)
    add(x, t_cut - BEAT, gain=g)

# ---------------------------------------------------------------- UI clicks (tuned blips, F#6) + typing bed
for c in F["clicks"]:
    nn = int(0.08 * SR); tt = np.arange(nn) / SR
    blip = np.sin(2 * np.pi * midi(90) * tt) * np.exp(-tt / 0.018) + 0.6 * np.sin(2 * np.pi * 180 * tt) * np.exp(-tt / 0.012)
    add(blip, c["t"], gain=0.07, pan=0.1)
    if c.get("hold"):
        add(blip * 0.6, c["t"] + c["hold"], gain=0.05, pan=0.1)

typing = [(5.45, 5.95), (6.55, 7.6), (14.0, 14.3), (14.8, 15.55), (20.3, 20.95), (23.05, 23.55)]
for (a, b) in typing:
    k0, k1 = int(np.ceil(a / 0.125)), int(b / 0.125)
    for k in range(k0, k1 + 1):
        nn = int(0.03 * SR)
        tick = hp(rng.standard_normal(nn), 3500) * np.exp(-np.arange(nn) / SR / 0.006)
        add(tick, k * 0.125, gain=0.022, pan=-0.1 if k % 2 else 0.1)

# ---------------------------------------------------------------- master: fade, soft clip
mix = np.stack([L, R], axis=1)
fade_in = np.minimum(1, np.arange(N) / (0.08 * SR))
fade_out = np.minimum(1, (N - np.arange(N)) / (0.6 * SR))
mix *= (fade_in * fade_out)[:, None]
mix = np.tanh(mix * 1.6) / 1.6
mix /= max(1e-9, np.abs(mix).max()) / 0.8
wavfile.write(OUT, SR, (mix * 32767).astype(np.int16))
print("wrote", OUT, mix.shape)
