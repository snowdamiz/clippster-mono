# Soundtrack for the Clippster scheduling film: 120 BPM, A minor, 25 s.
# Everything sits on one 16th-note grid counted from frame 0.
import numpy as np, wave

SR = 48000
BPM = 120
BEAT = 60 / BPM          # 0.5 s
S16 = BEAT / 4
DUR = 25.0
N = int(SR * DUR)
L = np.zeros(N); R = np.zeros(N)
rng = np.random.default_rng(7)

def q16(t):  # quantize to the 16th grid
    return round(t / S16) * S16

def add(sig, t, gain=1.0, pan=0.0):
    i = int(round(t * SR))
    if i >= N: return
    sig = sig[: N - i]
    L[i:i + len(sig)] += sig * gain * np.sqrt(0.5 * (1 - pan))
    R[i:i + len(sig)] += sig * gain * np.sqrt(0.5 * (1 + pan))

def env(n, a=0.005, d=0.2, s=0.0, rel=0.05, hold=None):
    t = np.arange(n) / SR
    e = np.minimum(1, t / max(a, 1e-4))
    dec = np.exp(-(t - a).clip(0) / max(d, 1e-4))
    e = e * (s + (1 - s) * dec)
    if hold is not None:
        r = np.clip((t - hold) / rel, 0, 1)
        e *= (1 - r)
    return e

def midi(m): return 440 * 2 ** ((m - 69) / 12)

def lowpass(x, cutoff):
    a = np.exp(-2 * np.pi * cutoff / SR)
    y = np.zeros_like(x); prev = 0.0
    for i in range(len(x)):
        prev = (1 - a) * x[i] + a * prev; y[i] = prev
    return y

# --- chords: Am | F | C | G, one per bar (2 s) ---
PROG = [[57, 60, 64], [53, 57, 60], [48, 55, 60], [55, 59, 62]]
ROOT = [45, 41, 48, 43]

def bar_of(t): return int(t // (4 * BEAT)) % 4

# pad (soft detuned saws through a lowpass), whole piece, swells in
def saw(f, n):
    t = np.arange(n) / SR
    return 2 * ((t * f) % 1) - 1
for b in range(int(DUR / 2) + 1):
    t0 = b * 2.0
    n = int(SR * 2.1)
    sig = np.zeros(n)
    for m in PROG[b % 4]:
        for det in (-0.08, 0.08):
            sig += saw(midi(m + 12) * (1 + det / 100), n)
    sig = lowpass(sig, 1400 if t0 >= 3 else 900) * env(n, a=0.25, d=9, s=0.85, rel=0.15, hold=1.95)
    g = 0.035 if t0 < 22 else 0.04
    add(sig, t0, g, pan=-0.1)

# kick on beats from 3.0, half-time feel inside the dialog, stops at 22.0 then one last hit
def kick():
    n = int(SR * 0.35); t = np.arange(n) / SR
    f = 45 + 70 * np.exp(-t / 0.04)
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t / 0.12)
K = kick()
for i in range(int(DUR / BEAT)):
    t = i * BEAT
    if 3.0 <= t < 22.0:
        add(K, t, 0.55)
add(K, 22.0, 0.6)

# hats: offbeat 8ths, quiet
def hat():
    n = int(SR * 0.05)
    x = rng.standard_normal(n)
    x = x - lowpass(x, 6000)
    return x * np.exp(-np.arange(n) / SR / 0.012)
for i in range(int(DUR / (BEAT / 2))):
    t = i * BEAT / 2
    if 3.0 <= t < 22.0 and i % 2 == 1:
        add(hat(), t, 0.05, pan=0.3)

# bass: 8th pulses on the root
def bass(f, n):
    t = np.arange(n) / SR
    x = np.sin(2 * np.pi * f * t) + 0.3 * np.sin(4 * np.pi * f * t)
    return x * env(n, a=0.004, d=0.18, s=0.4, rel=0.03, hold=0.2)
for i in range(int(DUR / (BEAT / 2))):
    t = i * BEAT / 2
    if 3.0 <= t < 22.0:
        add(bass(midi(ROOT[bar_of(t)] - 12), int(SR * 0.24)), t, 0.16)

# pluck arpeggio from the dialog onwards (16ths, chord tones up an octave)
def pluck(f, n):
    t = np.arange(n) / SR
    x = np.sin(2 * np.pi * f * t) + 0.25 * np.sin(6 * np.pi * f * t)
    return x * np.exp(-t / 0.09)
pattern = [0, 1, 2, 1, 2, 0, 1, 2]
for i in range(int(DUR / S16)):
    t = i * S16
    if 5.0 <= t < 22.0 and i % 2 == 0:
        notes = PROG[bar_of(t)]
        m = notes[pattern[(i // 2) % 8]] + 24
        add(pluck(midi(m), int(SR * 0.3)), t, 0.045, pan=0.25 if (i // 2) % 2 else -0.25)

# UI clicks (tuned soft ticks), quantized to the grid
CLICKS = [3.45, 6.1, 6.55, 7.0, 7.95, 8.4, 8.85, 9.3, 12.6, 13.15, 13.6, 14.05, 14.9, 17.8, 20.2, 22.1]
def tick():
    n = int(SR * 0.06); t = np.arange(n) / SR
    return np.sin(2 * np.pi * midi(81) * t) * np.exp(-t / 0.012)
for c in CLICKS:
    add(tick(), q16(c), 0.07)

# typing: very soft ticks on 16ths while the caption types (9.4–10.9)
for i in range(int(9.5 / S16), int(10.9 / S16)):
    add(tick(), i * S16, 0.025, pan=0.1)

# whooshes into the dialog / out of it / into week view
def whoosh(dur):
    n = int(SR * dur)
    x = rng.standard_normal(n)
    x = lowpass(x, 2500) - lowpass(x, 300)
    t = np.arange(n) / SR
    return x * np.sin(np.pi * t / dur) ** 2
add(whoosh(0.5), 4.75, 0.06)
add(whoosh(0.45), 15.25, 0.05)
add(whoosh(0.5), 21.75, 0.05)

# the app's own toast chime (880 Hz + 1174.66 Hz), on the grid
def chime():
    n = int(SR * 0.4); t = np.arange(n) / SR
    a = 0.15 * np.sin(2 * np.pi * 880 * t) * np.exp(-t / 0.05)
    b = np.zeros(n); k = int(0.08 * SR)
    b[k:] = 0.12 * np.sin(2 * np.pi * 1174.66 * t[: n - k]) * np.exp(-t[: n - k] / 0.06)
    return a + b
add(chime(), 15.75, 0.5)
add(chime(), 16.875, 0.4)

# final ringing chord at 22.0, fading
n = int(SR * 3.0)
fin = sum(pluck(midi(m + 12), n) * 0 + np.sin(2 * np.pi * midi(m + 12) * np.arange(n) / SR) for m in [57, 60, 64, 69])
fin = fin * env(n, a=0.01, d=1.2, s=0.0)
add(fin, 22.0, 0.05)

# master: gentle fade-in, fade-out on the last second, normalize to -1 dBFS peak
t = np.arange(N) / SR
fade = np.minimum(1, t / 0.4) * np.clip((DUR - t) / 1.0, 0, 1)
L *= fade; R *= fade
peak = max(np.abs(L).max(), np.abs(R).max())
L, R = L / peak * 0.89, R / peak * 0.89
data = (np.stack([L, R], 1) * 32767).astype(np.int16)
with wave.open('/home/claude/film/music.wav', 'wb') as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes(data.tobytes())
print('ok', peak)
